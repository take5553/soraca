// API 本体（Hono）。DB 接続は起動部分（src/worker.ts）から c.var.db で受け取る
import { sql } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";

export type Db = BaseSQLiteDatabase<"sync" | "async", unknown>;
export type AppEnv = { Variables: { db: Db } };

export const api = new Hono<AppEnv>()
  .basePath("/api")
  // DB まで届くかの確認用
  .get("/health", async (c) => {
    await c.var.db.run(sql`select 1`);
    return c.json({ ok: true });
  });

// 画面側の型付きクライアント（hono/client）で使う
export type Api = typeof api;
