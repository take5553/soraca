// 同意する前と後でできること（ADR 0013）。Better Auth の本物のセッションで API を呼ぶ
import { env } from "cloudflare:workers";
import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { type AppEnv, api } from "./app";
import { createAuth } from "./auth";
import { account, session, user } from "./db/auth-schema";

const db = drizzle(env.DB);
const secret = "test-secret-test-secret-test-secret";
const auth = createAuth(db, {
  secret,
  baseURL: "http://localhost",
  github: { clientId: "id", clientSecret: "secret" },
});
const app = new Hono<AppEnv>()
  .use(async (c, next) => {
    c.set("db", db);
    c.set("auth", auth);
    await next();
  })
  .route("/", api);

// 招待されたユーザー（GitHub と結び付け済み）を作ってログインし、そのセッションの Cookie を返す
async function login(consentedAt: Date | null) {
  const id = crypto.randomUUID();
  await db.insert(user).values({
    id,
    name: "",
    email: `${id}@example.com`,
    emailVerified: true,
    consentedAt,
  });
  await db.insert(account).values({
    id: crypto.randomUUID(),
    accountId: id,
    providerId: "github",
    userId: id,
    updatedAt: new Date(),
  });
  const ctx = await auth.$context;
  const { token } = await ctx.internalAdapter.createSession(id);
  const signed = `${token}.${await makeSignature(token, secret)}`;
  const headers = {
    cookie: `better-auth.session_token=${encodeURIComponent(signed)}`,
    origin: "http://localhost",
  };
  const request = (path: string, method = "GET", body?: unknown) =>
    app.request(path, {
      method,
      headers: body
        ? { ...headers, "content-type": "application/json" }
        : headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  const find = () => db.select().from(user).where(eq(user.id, id)).get();
  return { id, request, find };
}

describe("同意", () => {
  it("同意する前はデータの API を弾き、同意すると日時が入って使える", async () => {
    const me = await login(null);
    expect((await me.request("/api/decks")).status).toBe(403);
    expect((await me.request("/api/decks", "POST", { name: "d" })).status).toBe(
      403,
    );
    expect((await me.request("/api/backup")).status).toBe(403);

    expect((await me.request("/api/consent", "POST")).status).toBe(204);
    expect((await me.find())?.consentedAt).toBeInstanceOf(Date);
    expect((await me.request("/api/decks")).status).toBe(200);
  });

  it("同意しないと、ユーザーもログイン方法もセッションも消える", async () => {
    const me = await login(null);
    expect((await me.request("/api/consent/decline", "POST")).status).toBe(204);
    expect(await me.find()).toBeUndefined();
    expect(
      await db.select().from(account).where(eq(account.userId, me.id)),
    ).toEqual([]);
    expect(
      await db.select().from(session).where(eq(session.userId, me.id)),
    ).toEqual([]);
  });

  it("同意したユーザーは、同意しない API を呼んでも消えず、同意の日時も変わらない", async () => {
    const at = new Date(2026, 0, 1);
    const me = await login(at);
    await me.request("/api/decks", "POST", { name: "d" });
    await me.request("/api/consent/decline", "POST");
    await me.request("/api/consent", "POST");
    expect((await me.find())?.consentedAt).toEqual(at);
    expect(await (await me.request("/api/decks")).json()).toHaveLength(1);
  });

  it("同意の日時は Better Auth のユーザー更新の口から入れられない", async () => {
    const me = await login(null);
    const res = await me.request("/api/auth/update-user", "POST", {
      consentedAt: new Date().toISOString(),
    });
    expect(res.status).toBe(400);
    expect((await me.find())?.consentedAt).toBeNull();
  });
});
