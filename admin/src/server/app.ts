// 管理画面の API（Hono）。DB 接続と設定は起動部分（admin/src/worker.ts）から c.var で受け取る
import { Hono } from "hono";
import { type AdminEnv, usersApi } from "./users";

export const adminApi = new Hono<AdminEnv>()
  .basePath("/api")
  // 画面で使う設定。本体の URL は通知メールの本文に入れる
  .get("/config", (c) => c.json({ appUrl: c.var.appUrl }))
  .route("/users", usersApi);

// 画面側の型付きクライアント（hono/client）で使う
export type AdminApi = typeof adminApi;
