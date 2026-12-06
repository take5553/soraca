// ユーザーの一覧・招待・削除。デッキ名とカードの中身は返さない（件数まで。P1-2）。
// 消すのはアカウントごとで、デッキやカードを 1 つずつ消す口は持たない（P2-2）。ログインさせる口も持たない（P1-8）
import { zValidator } from "@hono/zod-validator";
import {
  and,
  asc,
  count,
  eq,
  isNotNull,
  isNull,
  lte,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { Hono } from "hono";
import { z } from "zod";
import { user } from "../../../src/server/db/auth-schema";
import { cards, decks } from "../../../src/server/db/schema";
import { NOTICE_MS } from "../shared/notice";

// db は D1 の接続
export type AdminEnv = {
  Variables: { db: DrizzleD1Database };
};

// Better Auth はメールアドレスを小文字にしてから探すので、小文字で保存する
const invite = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("メールアドレスの形ではありません")),
});

// 消せる・知らせられる条件（docs/guarantees.md の P2-1、ADR 0019）。一覧の表示と、知らせる・消す操作の
// どちらもここから作るので、画面に出る判断と実際の操作は食い違わない
// 同意していない（データの API は同意まで弾いているので、デッキもカードもない）
const unconsented = isNull(user.consentedAt);
// 同意している（削除を知らせられる。理由は問わない）
const consented = isNotNull(user.consentedAt);
// 同意していて、削除を知らせてから 1 週間以上たった
const noticeExpired = (now: Date) =>
  and(
    consented,
    lte(user.deletionNotifiedAt, new Date(now.getTime() - NOTICE_MS)),
  );
const deletable = (now: Date) => or(unconsented, noticeExpired(now));
const flag = (cond: SQL | undefined) =>
  sql<number>`coalesce(${cond}, 0)`.mapWith(Boolean);

export const usersApi = new Hono<AdminEnv>()
  // lastActiveAt は最後に使った日時（ログインかセッションの延長）。一度もログインしていない（招待中の）人は null
  .get("/", async (c) => {
    const db = c.var.db;
    const now = new Date();
    const deckCount = db
      .select({ userId: decks.userId, n: count().as("deck_n") })
      .from(decks)
      .groupBy(decks.userId)
      .as("deck_count");
    const cardCount = db
      .select({ userId: decks.userId, n: count().as("card_n") })
      .from(cards)
      .innerJoin(decks, eq(decks.id, cards.deckId))
      .groupBy(decks.userId)
      .as("card_count");
    const rows = await db
      .select({
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
        consentedAt: user.consentedAt,
        lastActiveAt: user.lastActiveAt,
        deletionNotifiedAt: user.deletionNotifiedAt,
        decks: sql<number>`coalesce(${deckCount.n}, 0)`,
        cards: sql<number>`coalesce(${cardCount.n}, 0)`,
        notifiable: flag(consented),
        deletable: flag(deletable(now)),
      })
      .from(user)
      .leftJoin(deckCount, eq(deckCount.userId, user.id))
      .leftJoin(cardCount, eq(cardCount.userId, user.id))
      .orderBy(asc(user.createdAt), asc(user.email));
    return c.json(
      rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.getTime(),
        consentedAt: r.consentedAt?.getTime() ?? null,
        lastActiveAt: r.lastActiveAt?.getTime() ?? null,
        deletionNotifiedAt: r.deletionNotifiedAt?.getTime() ?? null,
      })),
    );
  })
  // 招待。ユーザーだけを先に作っておくと、同じメールアドレスの GitHub アカウントで初めてログインしたときに
  // 結び付く。Better Auth は確認済み（email_verified = 1）のユーザーにしか結び付けない
  .post("/", zValidator("json", invite), async (c) => {
    const { email } = c.req.valid("json");
    const [created] = await c.var.db
      .insert(user)
      .values({ id: crypto.randomUUID(), name: "", email, emailVerified: true })
      .onConflictDoNothing({ target: user.email })
      .returning({ id: user.id });
    if (!created)
      return c.json({ error: "このメールアドレスは登録済みです" }, 409);
    return c.json(created, 201);
  })
  // 削除を知らせた日時を記録する。知らせるのは管理者が招待のときの連絡先から（ADR 0019）。
  // 記録できるのは同意したアカウントだけ。記録し直すと、1 週間を数え直す
  .post("/:id/notice", async (c) => {
    const id = c.req.param("id");
    const [notified] = await c.var.db
      .update(user)
      .set({ deletionNotifiedAt: new Date() })
      .where(and(eq(user.id, id), consented))
      .returning({ id: user.id });
    if (notified) return c.body(null, 204);
    if (!(await exists(c.var.db, id)))
      return c.json({ error: "見つかりません" }, 404);
    return c.json(
      { error: "同意していないアカウントには知らせられません" },
      409,
    );
  })
  // 削除を知らせた記録を取り消す（本人が使い続けたいと返事をしたときなど）。消せる日は、次に記録した日から数え直す
  .delete("/:id/notice", async (c) => {
    const id = c.req.param("id");
    const [cleared] = await c.var.db
      .update(user)
      .set({ deletionNotifiedAt: null })
      .where(eq(user.id, id))
      .returning({ id: user.id });
    if (!cleared) return c.json({ error: "見つかりません" }, 404);
    return c.body(null, 204);
  })
  // アカウントの削除。デッキ・カード・ログイン方法・セッションは外部キーの cascade で一緒に消え、写しは残さない（P4-1）。
  // 消せるのは、同意していないアカウントか、知らせてから 1 週間たったアカウントだけ（P2-1）。
  // 条件の確認と削除を 1 つの文で行う
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    const [deleted] = await c.var.db
      .delete(user)
      .where(and(eq(user.id, id), deletable(new Date())))
      .returning({ id: user.id });
    if (deleted) return c.body(null, 204);
    if (!(await exists(c.var.db, id)))
      return c.json({ error: "見つかりません" }, 404);
    return c.json(
      {
        error:
          "消せるのは、同意していないアカウントか、知らせてから 1 週間たったアカウントだけです",
      },
      409,
    );
  });

async function exists(db: DrizzleD1Database, id: string) {
  const row = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, id))
    .get();
  return !!row;
}
