// API 本体（Hono）。DB 接続とログインの仕組みは起動部分（src/worker.ts）から c.var で受け取る
import type { BatchItem, BatchResponse } from "drizzle-orm/batch";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { Hono } from "hono";
import type { Auth } from "./auth";
import { backupApi, backupJsonSchema } from "./backup";
import { cardsApi } from "./cards";
import { consentApi } from "./consent";
import { decksApi } from "./decks";

// SQLite 系の Drizzle の DB。D1 には transaction がないので、まとめて書くときは batch を使う
// （batch は D1 と libSQL の Drizzle にある）
export type Db = BaseSQLiteDatabase<"async", unknown> & {
  batch<U extends BatchItem<"sqlite">, T extends Readonly<[U, ...U[]]>>(
    batch: T,
  ): Promise<BatchResponse<T>>;
};

// デッキ・カード・バックアップの API が使う値。userId はログイン中のユーザー
export type DataEnv = { Variables: { db: Db; userId: string } };
export type AppEnv = {
  Variables: { db: Db; auth: Auth; userId: string; consented: boolean };
};

// データの API はすべてログイン中のユーザーのデータだけを扱う
export const dataApi = new Hono<DataEnv>()
  .route("/decks", decksApi)
  .route("/cards", cardsApi)
  .route("/backup", backupApi);

export const api = new Hono<AppEnv>()
  .basePath("/api")
  // ログイン・ログアウト・セッション取得は Better Auth に任せる
  .on(["GET", "POST"], "/auth/*", (c) => c.var.auth.handler(c.req.raw))
  // バックアップの形式の仕様は誰でも読める（他のアプリとの変換に使う。利用者のデータは含まない）
  .get("/backup.schema.json", (c) => c.json(backupJsonSchema))
  .use(async (c, next) => {
    const session = await c.var.auth.api.getSession({
      headers: c.req.raw.headers,
    });
    if (!session) return c.json({ error: "ログインしてください" }, 401);
    c.set("userId", session.user.id);
    c.set("consented", !!session.user.consentedAt);
    await next();
  })
  // 同意の API は同意する前に呼ぶので、下の確認より前に置く（Hono は登録した順に通し、ここで応答を返す）
  .route("/consent", consentApi)
  // 同意するまではデータの API を弾く（ADR 0013）
  .use(async (c, next) => {
    if (!c.var.consented) return c.json({ error: "同意してください" }, 403);
    await next();
  })
  .route("/", dataApi);

// 画面側の型付きクライアント（hono/client）で使う
export type Api = typeof api;
