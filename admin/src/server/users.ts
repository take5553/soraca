// ユーザーの一覧・招待・削除。デッキ名とカードの中身は返さない（件数まで。P1-2）。
// 消すのはアカウントごとで、デッキやカードを 1 つずつ消す口は持たない（P4-3）。ログインさせる口も持たない（P3-3）
import { zValidator } from "@hono/zod-validator";
import {
  and,
  asc,
  count,
  eq,
  isNotNull,
  isNull,
  lt,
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

// db は D1 の接続、appUrl は本体の URL（admin/wrangler.jsonc の APP_URL。通知メールに入れる）
export type AdminEnv = {
  Variables: { db: DrizzleD1Database; appUrl: string };
};

// Better Auth はメールアドレスを小文字にしてから探すので、小文字で保存する
const invite = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("メールアドレスの形ではありません")),
});

// 消せる・知らせられる条件（docs/guarantees.md の P4-2、ADR 0017）。一覧の表示と、知らせる・消す操作の
// どちらもここから作るので、画面に出る判断と実際の操作は食い違わない
const yearBefore = (now: Date) => {
  const d = new Date(now);
  d.setFullYear(d.getFullYear() - 1);
  return d;
};
// 同意していない（データの API は同意まで弾いているので、デッキもカードもない）
const unconsented = isNull(user.consentedAt);
// 同意していて、最後に使ってから 1 年以上たった
const inactive = (now: Date) =>
  and(isNotNull(user.consentedAt), lte(user.lastActiveAt, yearBefore(now)));
// 長く使われていないことを知らせてから 30 日以上たち、その後に使っていない
const noticeExpired = (now: Date) =>
  and(
    inactive(now),
    lte(user.deletionNotifiedAt, new Date(now.getTime() - NOTICE_MS)),
    lt(user.lastActiveAt, user.deletionNotifiedAt),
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
        inactive: flag(inactive(now)),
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
  // 削除を知らせた日時を記録する。メールは管理者が自分のメールアプリから送る（ADR 0017）。
  // 記録できるのは最後に使ってから 1 年以上たったアカウントだけ。記録し直すと、30 日を数え直す
  .post("/:id/notice", async (c) => {
    const id = c.req.param("id");
    const now = new Date();
    const [notified] = await c.var.db
      .update(user)
      .set({ deletionNotifiedAt: now })
      .where(and(eq(user.id, id), inactive(now)))
      .returning({ id: user.id });
    if (notified) return c.body(null, 204);
    if (!(await exists(c.var.db, id)))
      return c.json({ error: "見つかりません" }, 404);
    return c.json(
      {
        error:
          "最後に使ってから 1 年たっていないアカウントには知らせられません",
      },
      409,
    );
  })
  // アカウントの削除。デッキ・カード・ログイン方法・セッションは外部キーの cascade で一緒に消え、写しは残さない（P4-1）。
  // 消せるのは、同意していないアカウントか、知らせてから 30 日たってその後に使っていないアカウントだけ（P4-2）。
  // 条件の確認と削除を 1 つの文で行い、その間にログインされても消さない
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
          "消せるのは、同意していないアカウントか、知らせてから 30 日たってその後に使っていないアカウントだけです",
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
