// Cloudflare Workers の入口。Cloudflare 専用のコード（env から DB 接続や設定値を作るなど）はここに閉じ込め、
// src/server と src/web は Cloudflare を意識しない（ADR 0005）
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { type AppEnv, api } from "./server/app";
import { createAuth } from "./server/auth";

const worker = new Hono<{ Bindings: Env } & AppEnv>();

// env はリクエストごとに渡されるので、DB 接続と Better Auth もリクエストごとに作る
worker.use(async (c, next) => {
  const db = drizzle(c.env.DB);
  c.set("db", db);
  c.set(
    "auth",
    createAuth(db, {
      secret: c.env.BETTER_AUTH_SECRET,
      baseURL: c.env.BETTER_AUTH_URL,
      github: {
        clientId: c.env.GITHUB_CLIENT_ID,
        clientSecret: c.env.GITHUB_CLIENT_SECRET,
      },
      google: {
        clientId: c.env.GOOGLE_CLIENT_ID,
        clientSecret: c.env.GOOGLE_CLIENT_SECRET,
      },
    }),
  );
  await next();
});
worker.route("/", api);

export default worker;
