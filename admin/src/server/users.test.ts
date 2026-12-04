import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { testClient } from "hono/testing";
import { describe, expect, it } from "vitest";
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
const api = testClient(app).api;

const email = () => `${crypto.randomUUID()}@example.com`;
const find = (address: string) =>
  db.select().from(user).where(eq(user.email, address)).get();

// GitHub でログインしたことのあるユーザー（ログイン方法がある）。デッキとカードも持たせる
async function loggedInUser() {
  const id = crypto.randomUUID();
  await db
    .insert(user)
    .values({ id, name: "", email: email(), emailVerified: true });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    accountId: id,
    providerId: "github",
    userId: id,
    updatedAt: new Date(),
  });
  const [deck] = await db
    .insert(decks)
    .values({ userId: id, name: "d" })
    .returning();
  await db.insert(cards).values([
    { deckId: deck.id, front: "a", back: "b" },
    { deckId: deck.id, front: "c", back: "d" },
  ]);
  return id;
}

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
  it("件数と最終ログインを返す。招待中の人の最終ログインは null", async () => {
    const id = await loggedInUser();
    const address = email();
    await api.users.$post({ json: { email: address } });
    const list = await (await api.users.$get()).json();
    expect(list.find((u) => u.id === id)).toMatchObject({
      decks: 1,
      cards: 2,
      lastLoginAt: expect.any(Number),
    });
    expect(list.find((u) => u.email === address)).toMatchObject({
      decks: 0,
      cards: 0,
      lastLoginAt: null,
    });
  });
});

describe("招待の取り消し", () => {
  it("一度もログインしていない人は消せる", async () => {
    const address = email();
    const { id } = (await (
      await api.users.$post({ json: { email: address } })
    ).json()) as { id: string };
    expect((await api.users[":id"].$delete({ param: { id } })).status).toBe(
      204,
    );
    expect(await find(address)).toBeUndefined();
    expect((await api.users[":id"].$delete({ param: { id } })).status).toBe(
      404,
    );
  });

  it("P4-2 一度ログインした人は 409 で、ユーザーもデッキ・カードも残る", async () => {
    const id = await loggedInUser();
    expect((await api.users[":id"].$delete({ param: { id } })).status).toBe(
      409,
    );
    const rows = await db
      .select({ card: cards.id })
      .from(cards)
      .innerJoin(decks, eq(decks.id, cards.deckId))
      .where(eq(decks.userId, id));
    expect(rows).toHaveLength(2);
  });
});

it("P3-3 P4-3 管理画面の API は一覧・招待・招待の取り消しだけ（ログインさせる口や、デッキ・カードを消す口がない）", () => {
  // 口を足すときは、P3-3（他人としてログインさせない）と P4-3（デッキ・カードを 1 つずつ消さない）に触れないか確かめてから、ここを直す
  // 検証のミドルウェアも 1 つの経路として並ぶので、重ねて数えない
  const routes = new Set(adminApi.routes.map((r) => `${r.method} ${r.path}`));
  expect([...routes]).toEqual([
    "GET /api/users",
    "POST /api/users",
    "DELETE /api/users/:id",
  ]);
});
