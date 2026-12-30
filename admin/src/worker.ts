// 管理画面の Worker の入口。本体（src/）とは別の Worker で、Cloudflare Access の内側に置く（ADR 0016）
import { drizzle } from "drizzle-orm/d1";
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { requireAccess } from "./server/access";
import { adminApi } from "./server/app";
import type { AdminEnv } from "./server/users";

const worker = new Hono<{ Bindings: Env } & AdminEnv>();

// すべての応答（画面のファイルと 403 も）にセキュリティ用のヘッダーを付ける。run_worker_first: true なので
// _headers は効かない。他のサイトに埋め込ませない（クリックジャッキング対策）
worker.use(secureHeaders({ xFrameOptions: "DENY" }));
// 他のサイトから送られた変更を 403 で断る（CSRF 対策。P2-6）。本文のない POST（削除の通知など）や
// フォームはプリフライトなしで送れ、Access の Cookie が付いて届きうる。Sec-Fetch-Site が same-origin か、
// Origin がこの Worker と同じなら通す。JSON の本文はプリフライトが要り、CORS を許していないので届かない
worker.use(csrf());

// 開発中（make dev-admin）は Access を通らないので確かめない。import.meta.env.DEV は
// ビルドで false に置き換わり、本番ではすべてのリクエスト（画面のファイルも）を確かめる
if (!import.meta.env.DEV) worker.use(requireAccess);
worker.use(async (c, next) => {
  c.set("db", drizzle(c.env.DB));
  await next();
});
worker.route("/", adminApi);
// API 以外は画面のファイル（なければ index.html）。ASSETS の応答はヘッダーを変えられないので、
// secureHeaders() が付けられるように作り直す
worker.all("*", async (c) => {
  const res = await c.env.ASSETS.fetch(c.req.raw);
  return new Response(res.body, res);
});

export default worker;
