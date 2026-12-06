import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import fc from "fast-check";
import { Hono } from "hono";
import { testClient } from "hono/testing";
import { describe, expect, it } from "vitest";
import { account, user } from "../../../src/server/db/auth-schema";
import { cards, decks } from "../../../src/server/db/schema";
import { NOTICE_MS } from "../shared/notice";
import { adminApi } from "./app";
import type { AdminEnv } from "./users";

const db = drizzle(env.DB);
const app = new Hono<AdminEnv>()
  .use(async (c, next) => {
    c.set("db", db);
    c.set("appUrl", "https://soraca.example.workers.dev");
    await next();
  })
  .route("/", adminApi);
const api = testClient(app).api;

const email = () => `${crypto.randomUUID()}@example.com`;
const find = (address: string) =>
  db.select().from(user).where(eq(user.email, address)).get();

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const yearAgo = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 1);
  return d;
};

// GitHub でログインしたことのあるユーザー（ログイン方法がある）。デッキとカードも持たせる。
// 既定は同意済みで、今使ったところ
async function loggedInUser({
  consentedAt = new Date(),
  lastActiveAt = new Date(),
  deletionNotifiedAt = null,
}: {
  consentedAt?: Date | null;
  lastActiveAt?: Date;
  deletionNotifiedAt?: Date | null;
} = {}) {
  const id = crypto.randomUUID();
  await db.insert(user).values({
    id,
    name: "",
    email: email(),
    emailVerified: true,
    consentedAt,
    lastActiveAt,
    deletionNotifiedAt,
  });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    accountId: id,
    providerId: "github",
    userId: id,
    updatedAt: new Date(),
  });
  if (consentedAt) {
    const [deck] = await db
      .insert(decks)
      .values({ userId: id, name: "d" })
      .returning();
    await db.insert(cards).values([
      { deckId: deck.id, front: "a", back: "b" },
      { deckId: deck.id, front: "c", back: "d" },
    ]);
  }
  return id;
}

const remove = (id: string) => api.users[":id"].$delete({ param: { id } });
const notify = (id: string) => api.users[":id"].notice.$post({ param: { id } });
const cardsOf = (id: string) =>
  db
    .select({ card: cards.id })
    .from(cards)
    .innerJoin(decks, eq(decks.id, cards.deckId))
    .where(eq(decks.userId, id));

describe("招待", () => {
  it("確認済みのユーザーを小文字のメールアドレスで作る", async () => {
    const address = email();
    const res = await api.users.$post({
      json: { email: ` ${address.toUpperCase()} ` },
    });
    expect(res.status).toBe(201);
    expect(await find(address)).toMatchObject({
      name: "",
      emailVerified: true,
    });
  });

  it("登録済みのメールアドレスは 409、メールアドレスの形でなければ 400", async () => {
    const address = email();
    await api.users.$post({ json: { email: address } });
    expect((await api.users.$post({ json: { email: address } })).status).toBe(
      409,
    );
    expect((await api.users.$post({ json: { email: "x" } })).status).toBe(400);
  });
});

describe("一覧", () => {
  it("件数と最後に使った日時、知らせられるか・消せるかを返す。招待中の人の最後に使った日時は null", async () => {
    const id = await loggedInUser();
    const inactive = await loggedInUser({ lastActiveAt: daysAgo(400) });
    const address = email();
    await api.users.$post({ json: { email: address } });
    const list = await (await api.users.$get()).json();
    expect(list.find((u) => u.id === id)).toMatchObject({
      decks: 1,
      cards: 2,
      lastActiveAt: expect.any(Number),
      inactive: false,
      deletable: false,
    });
    expect(list.find((u) => u.id === inactive)).toMatchObject({
      inactive: true,
      deletable: false,
    });
    expect(list.find((u) => u.email === address)).toMatchObject({
      decks: 0,
      cards: 0,
      lastActiveAt: null,
      inactive: false,
      deletable: true,
    });
  });
});

describe("同意していないアカウントの削除", () => {
  it("一度もログインしていない招待は消せる", async () => {
    const address = email();
    const { id } = (await (
      await api.users.$post({ json: { email: address } })
    ).json()) as { id: string };
    expect((await remove(id)).status).toBe(204);
    expect(await find(address)).toBeUndefined();
    expect((await remove(id)).status).toBe(404);
  });

  it("ログインしたが同意していないアカウントは、すぐ消せる", async () => {
    const id = await loggedInUser({ consentedAt: null });
    expect((await remove(id)).status).toBe(204);
    expect(
      await db.select().from(account).where(eq(account.userId, id)),
    ).toEqual([]);
  });
});

describe("長く使われていないアカウントの削除", () => {
  it("P2-1 最後に使ってから 1 年たっていなければ、知らせられず消せない", async () => {
    const id = await loggedInUser({ lastActiveAt: daysAgo(300) });
    expect((await notify(id)).status).toBe(409);
    expect((await remove(id)).status).toBe(409);
    expect(await cardsOf(id)).toHaveLength(2);
  });

  it("P2-1 知らせていなければ、知らせてから 30 日たっていなければ消せない", async () => {
    const id = await loggedInUser({ lastActiveAt: daysAgo(400) });
    expect((await remove(id)).status).toBe(409);
    expect((await notify(id)).status).toBe(204);
    const notified = await db.select().from(user).where(eq(user.id, id)).get();
    expect(notified?.deletionNotifiedAt).toBeInstanceOf(Date);
    expect((await remove(id)).status).toBe(409);
    expect(await cardsOf(id)).toHaveLength(2);
  });

  it("P2-1 知らせた後に使ったら消せない", async () => {
    const id = await loggedInUser({
      lastActiveAt: daysAgo(10),
      deletionNotifiedAt: daysAgo(40),
    });
    expect((await remove(id)).status).toBe(409);
    expect(await cardsOf(id)).toHaveLength(2);
  });

  it("P4-1 P2-1 知らせてから 30 日たち、その後に使っていなければ、デッキ・カード・ログイン方法ごと消える", async () => {
    const id = await loggedInUser({
      lastActiveAt: daysAgo(400),
      deletionNotifiedAt: daysAgo(31),
    });
    const [deck] = await db.select().from(decks).where(eq(decks.userId, id));
    expect((await remove(id)).status).toBe(204);
    expect(await db.select().from(user).where(eq(user.id, id))).toEqual([]);
    expect(
      await db.select().from(account).where(eq(account.userId, id)),
    ).toEqual([]);
    expect(await db.select().from(decks).where(eq(decks.userId, id))).toEqual(
      [],
    );
    expect(
      await db.select().from(cards).where(eq(cards.deckId, deck.id)),
    ).toEqual([]);
  });

  it("P2-1 同意したアカウントが消せるのは、1 年以上使っておらず、知らせてから 30 日以上たち、その後に使っていないときだけ", async () => {
    // 最後に使った日時と知らせた日時をでたらめに選び、消せたかどうかが規則どおりかを確かめる
    const at = fc.integer({ min: 0, max: 800 }).map(daysAgo);
    await fc.assert(
      fc.asyncProperty(
        at,
        fc.option(at, { nil: null }),
        async (lastActiveAt, deletionNotifiedAt) => {
          const id = await loggedInUser({ lastActiveAt, deletionNotifiedAt });
          const expected =
            lastActiveAt <= yearAgo() &&
            deletionNotifiedAt !== null &&
            deletionNotifiedAt.getTime() <= Date.now() - NOTICE_MS &&
            lastActiveAt < deletionNotifiedAt;
          expect((await remove(id)).status).toBe(expected ? 204 : 409);
          expect(await cardsOf(id)).toHaveLength(expected ? 0 : 2);
        },
      ),
      { numRuns: 50 },
    );
  });

  it("知らせる相手がいなければ 404", async () => {
    expect((await notify(crypto.randomUUID())).status).toBe(404);
  });
});

it("P1-8 P2-2 管理画面の API は設定・一覧・招待・削除の通知の記録・アカウントの削除だけ（ログインさせる口や、デッキ・カードを消す口がない）", () => {
  // 口を足すときは、P1-8（他人としてログインさせない）と P2-2（デッキ・カードを 1 つずつ消さない）に触れないか確かめてから、ここを直す
  // 検証のミドルウェアも 1 つの経路として並ぶので、重ねて数えない
  const routes = new Set(adminApi.routes.map((r) => `${r.method} ${r.path}`));
  expect([...routes]).toEqual([
    "GET /api/config",
    "GET /api/users",
    "POST /api/users",
    "POST /api/users/:id/notice",
    "DELETE /api/users/:id",
  ]);
});
