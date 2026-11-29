// API 本体（Hono）。DB 接続とログインの仕組みは起動部分（src/worker.ts）から c.var で受け取る
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import type { Auth } from "./auth";

export type Db = BaseSQLiteDatabase<"sync" | "async", unknown>;
export type AppEnv = { Variables: { db: Db; auth: Auth } };

export const api = new Hono<AppEnv>()
  .basePath("/api")
  // ログイン・ログアウト・セッション取得は Better Auth に任せる
  .on(["GET", "POST"], "/auth/*", (c) => c.var.auth.handler(c.req.raw));

// 画面側の型付きクライアント（hono/client）で使う
export type Api = typeof api;
