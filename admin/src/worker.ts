// 管理画面の Worker の入口。本体（src/）とは別の Worker で、Cloudflare Access の内側に置く（ADR 0016）
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { requireAccess } from "./server/access";
import { adminApi } from "./server/app";
import type { AdminEnv } from "./server/users";

const worker = new Hono<{ Bindings: Env } & AdminEnv>();

// 開発中（make dev-admin）は Access を通らないので確かめない。import.meta.env.DEV は
// ビルドで false に置き換わり、本番ではすべてのリクエスト（画面のファイルも）を確かめる
if (!import.meta.env.DEV) worker.use(requireAccess);
worker.use(async (c, next) => {
  c.set("db", drizzle(c.env.DB));
  c.set("appUrl", c.env.APP_URL);
  await next();
});
worker.route("/", adminApi);
// API 以外は画面のファイル（なければ index.html）
worker.all("*", (c) => c.env.ASSETS.fetch(c.req.raw));

export default worker;
