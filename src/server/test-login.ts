// テスト用: Better Auth の本物のセッションで、ログインの部分も通して API を呼ぶ（src/server/app.ts の api）
import { env } from "cloudflare:workers";
import { makeSignature } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { type AppEnv, api } from "./app";
import { createAuth } from "./auth";
import { account, user } from "./db/auth-schema";

export const db = drizzle(env.DB);
const secret = "test-secret-test-secret-test-secret";
const auth = createAuth(db, {
  secret,
  baseURL: "http://localhost",
  github: { clientId: "id", clientSecret: "secret" },
  google: { clientId: "id", clientSecret: "secret" },
});
const app = new Hono<AppEnv>()
  .use(async (c, next) => {
    c.set("db", db);
    c.set("auth", auth);
    await next();
  })
  .route("/", api);

// Better Auth がセッションの Cookie に入れる値（トークンと署名）
export const signedToken = async (token: string) =>
  `${token}.${await makeSignature(token, secret)}`;

// API を呼ぶ。token はセッションの Cookie に入れる値（なければ Cookie を付けない）
export function request(
  path: string,
  {
    token,
    method = "GET",
    body,
    headers = {},
  }: {
    token?: string;
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
) {
  return app.request(path, {
    method,
    headers: {
      origin: "http://localhost",
      ...(token && {
        cookie: `better-auth.session_token=${encodeURIComponent(token)}`,
      }),
      ...(body !== undefined && { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

// GitHub で登録したユーザーを作ってログインし、そのセッションで API を呼べるようにする
export async function login(consentedAt: Date | null) {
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
  const session = await ctx.internalAdapter.createSession(id);
  const token = await signedToken(session.token);
  const call = (
    path: string,
    method = "GET",
    body?: unknown,
    headers?: Record<string, string>,
  ) => request(path, { token, method, body, headers });
  const find = () => db.select().from(user).where(eq(user.id, id)).get();
  return { id, session, token, request: call, find };
}
