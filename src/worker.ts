// Cloudflare Workers の入口。Cloudflare 専用のコード（env.DB から DB 接続を作るなど）はここに閉じ込め、
// src/server と src/web は Cloudflare を意識しない（ADR 0005）
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { type AppEnv, api } from "./server/app";

const worker = new Hono<{ Bindings: Env } & AppEnv>();

worker.use(async (c, next) => {
  c.set("db", drizzle(c.env.DB));
  await next();
});
worker.route("/", api);

export default worker;
