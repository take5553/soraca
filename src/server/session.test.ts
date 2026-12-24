// 誰のリクエストかの決め方（docs/guarantees.md の P1-6・P1-7）。Better Auth の本物のセッションで、
// ログインの部分も通して API を呼ぶ
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { api } from "./app";
import { session, user } from "./db/auth-schema";
import { cards, decks } from "./db/schema";
import { db, login, request, signedToken } from "./test-login";

// デッキ 1 つ・カード 1 枚を持つ、同意済みのユーザー
async function owner() {
  const me = await login(new Date());
  const deck = (await (
    await me.request("/api/decks", "POST", { name: "d" })
  ).json()) as { id: string };
  const card = (await (
    await me.request(`/api/decks/${deck.id}/cards`, "POST", {
      front: "a",
      back: "b",
    })
  ).json()) as { id: string };
  return { ...me, deck, card };
}

// ログインなしで使う口（src/server/app.ts でセッションの確認より前に置いたもの）
const PUBLIC = ["/api/auth/*", "/api/backup.schema.json"];

// ログインが要るすべての口。登録した口（Hono の routes）から集めるので、口を足しても漏れない。
// ALL はミドルウェア、同じ口が 2 回出るのは検証（zValidator）を挟んだもの。:id は実在する ID にする
function endpoints(deckId: string, cardId: string) {
  const list = api.routes
    .filter((r) => r.method !== "ALL" && !PUBLIC.includes(r.path))
    .map(({ method, path }) => [
      method,
      path.replace(":id", path.startsWith("/api/cards/") ? cardId : deckId),
    ]);
  return [...new Map(list.map((e) => [e.join(" "), e])).values()];
}

const snapshot = async () => ({
  users: await db.select().from(user),
  decks: await db.select().from(decks),
  cards: await db.select().from(cards),
});

describe("P1-6 有効なセッションがないリクエストには、データの API が 401 を返す", () => {
  // token を作る前の準備（期限切れにする・ユーザーを消す）は prepare で行う
  const cases: [
    string,
    (me: Awaited<ReturnType<typeof owner>>) => Promise<string | undefined>,
  ][] = [
    ["Cookie がない", async () => undefined],
    ["でたらめな値", async () => "garbage"],
    ["署名のないトークン", async (me) => me.session.token],
    ["署名が違う", async (me) => `${me.session.token}.AAAA`],
    ["存在しないトークンに正しく署名", async () => signedToken("no-such")],
    [
      "期限切れ",
      async (me) => {
        await db
          .update(session)
          .set({ expiresAt: new Date(Date.now() - 1000) })
          .where(eq(session.id, me.session.id));
        return me.token;
      },
    ],
    [
      "削除済みのユーザー",
      async (me) => {
        await db.delete(user).where(eq(user.id, me.id));
        return me.token;
      },
    ],
  ];

  for (const [name, prepare] of cases)
    it(name, async () => {
      const me = await owner();
      const token = await prepare(me);
      const before = await snapshot();
      expect(endpoints(me.deck.id, me.card.id)).toContainEqual([
        "GET",
        "/api/decks",
      ]);
      for (const [method, path] of endpoints(me.deck.id, me.card.id)) {
        const res = await request(path, { token, method });
        expect(res.status, `${method} ${path}`).toBe(401);
        expect(await res.text()).not.toMatch(me.deck.id);
      }
      expect(await snapshot()).toEqual(before);
    });
});

describe("P1-7 誰のリクエストかはセッションだけから決め、本文・ヘッダー・URL の値では決めない", () => {
  // 他人の ID を紛れ込ませるヘッダー（Bearer は他人の正しいセッショントークン）
  const smuggled = (other: Awaited<ReturnType<typeof owner>>) => ({
    "x-user-id": other.id,
    "x-session-token": other.token,
    authorization: `Bearer ${other.token}`,
  });

  it("他人の ID を入れても、ログイン中の本人として扱う", async () => {
    const me = await login(new Date());
    const other = await owner();
    const headers = smuggled(other);
    const q = `userId=${other.id}&user_id=${other.id}`;

    const list = await me.request(`/api/decks?${q}`, "GET", undefined, headers);
    expect(await list.json()).toEqual([]);

    const created = (await (
      await me.request(
        `/api/decks?${q}`,
        "POST",
        { name: "mine", userId: other.id, user_id: other.id },
        headers,
      )
    ).json()) as { id: string };
    const row = await db
      .select()
      .from(decks)
      .where(eq(decks.id, created.id))
      .get();
    expect(row?.userId).toBe(me.id);

    const backup = await me.request(
      `/api/backup?${q}`,
      "GET",
      undefined,
      headers,
    );
    const json = (await backup.json()) as { decks: { name: string }[] };
    expect(json.decks.map((d) => d.name)).toEqual(["mine"]);

    // 読み込みで置き換わるのは本人のデータだけ
    const put = await me.request(
      `/api/backup?${q}`,
      "PUT",
      { version: 3, decks: [], cards: [], userId: other.id },
      headers,
    );
    expect(put.status).toBe(200);
    expect(
      await db.select().from(decks).where(eq(decks.userId, me.id)),
    ).toEqual([]);
    expect(
      await db.select().from(decks).where(eq(decks.userId, other.id)),
    ).toHaveLength(1);

    // URL に他人のデッキ・カードの ID を入れても、他人のものとしては扱わない（P1-1 と同じ 404）
    expect(
      (
        await me.request(
          `/api/decks/${other.deck.id}`,
          "GET",
          undefined,
          headers,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await me.request(
          `/api/cards/${other.card.id}`,
          "PATCH",
          { status: "learned" },
          headers,
        )
      ).status,
    ).toBe(404);
  });

  it("セッションの Cookie がなければ、ヘッダー・URL に他人の正しいトークンや ID があっても 401", async () => {
    const other = await owner();
    for (const path of [
      "/api/decks",
      `/api/decks?userId=${other.id}&token=${encodeURIComponent(other.token)}`,
    ]) {
      const res = await request(path, { headers: smuggled(other) });
      expect(res.status).toBe(401);
    }
  });
});
