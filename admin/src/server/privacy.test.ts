// P1-2 管理画面の API と画面は、デッキ名やカードの中身を返さない（件数はよい）（docs/guarantees.md）。
// 利用者がデッキとカードを作るのと、管理画面の API を呼ぶのをでたらめな順に行い、どの応答にも
// デッキ名・カードの表裏が出ないことを確かめる。画面は API の応答しか出さないので、API で確かめる
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import fc from "fast-check";
import { Hono } from "hono";
import { expect, it } from "vitest";
import { account, user } from "../../../src/server/db/auth-schema";
import { cards, decks } from "../../../src/server/db/schema";
import { adminApi } from "./app";
import type { AdminEnv } from "./users";

const db = drizzle(env.DB);
const app = new Hono<AdminEnv>()
  .use(async (c, next) => {
    c.set("db", db);
    await next();
  })
  .route("/", adminApi);

// target は実行するときに、それまでにできたユーザーの ID から選ぶ（消えたもの・存在しないものも含む）
const text = fc.string({ maxLength: 8 });
const target = fc.nat();
const op = fc.oneof(
  fc.record({ kind: fc.constant("signUp") }),
  fc.record({
    kind: fc.constant("write"),
    target,
    deck: text,
    cards: fc.array(fc.record({ front: text, back: text }), { maxLength: 3 }),
  }),
  fc.record({ kind: fc.constant("list") }),
  fc.record({ kind: fc.constant("invite") }),
  fc.record({ kind: fc.constant("cancel"), target }),
);
type Op = typeof op extends fc.Arbitrary<infer T> ? T : never;

async function run(ops: Op[]) {
  const userIds = [crypto.randomUUID()];
  const secrets: string[] = [];
  // 利用者が書く文字列には印を付ける。応答に印が出たら漏れている
  const secret = (s: string) => {
    const marked = `<secret:${crypto.randomUUID()}>${s}`;
    secrets.push(marked);
    return marked;
  };
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(path, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    for (const s of secrets) expect(text).not.toContain(s);
  };

  for (const op of ops) {
    const pick = (n: number) => userIds[n % userIds.length];
    switch (op.kind) {
      // GitHub でログインして登録した人（ログイン方法がある）
      case "signUp": {
        const id = crypto.randomUUID();
        userIds.push(id);
        await db.insert(user).values({
          id,
          name: "",
          email: `${id}@example.com`,
          emailVerified: true,
        });
        await db.insert(account).values({
          id: crypto.randomUUID(),
          accountId: id,
          providerId: "github",
          userId: id,
          updatedAt: new Date(),
        });
        break;
      }
      // その人がデッキとカードを作る（消えた人・存在しない人なら何もしない）
      case "write": {
        const owner = await db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.id, pick(op.target)))
          .get();
        if (!owner) break;
        const [deck] = await db
          .insert(decks)
          .values({ userId: owner.id, name: secret(op.deck) })
          .returning();
        if (op.cards.length)
          await db.insert(cards).values(
            op.cards.map((c) => ({
              deckId: deck.id,
              front: secret(c.front),
              back: secret(c.back),
            })),
          );
        break;
      }
      case "list":
        await call("GET", "/api/users");
        break;
      case "invite": {
        const email = `${crypto.randomUUID()}@example.com`;
        await call("POST", "/api/users", { email });
        break;
      }
      case "cancel":
        await call("DELETE", `/api/users/${pick(op.target)}`);
        break;
    }
  }
  await call("GET", "/api/users");
  for (const id of userIds) await call("DELETE", `/api/users/${id}`);
}

it("P1-2 どの順に操作しても、管理画面の API の応答にデッキ名やカードの中身が出ない", async () => {
  await fc.assert(fc.asyncProperty(fc.array(op, { maxLength: 20 }), run), {
    numRuns: 50,
  });
}, 60_000);
