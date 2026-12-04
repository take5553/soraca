// ユーザーの一覧・招待・取り消し。デッキ名とカードの中身は返さない（件数まで。P1-2）。
// デッキやカードを 1 つずつ消す口は持たない（P4-3）。ログインさせる口も持たない（P3-3）
import { zValidator } from "@hono/zod-validator";
import { and, asc, count, eq, max, notExists, sql } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import { Hono } from "hono";
import { z } from "zod";
import { account, user } from "../../../src/server/db/auth-schema";
import { cards, decks } from "../../../src/server/db/schema";

export type AdminEnv = { Variables: { db: DrizzleD1Database } };

// Better Auth はメールアドレスを小文字にしてから探すので、小文字で保存する
const invite = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("メールアドレスの形ではありません")),
});

export const usersApi = new Hono<AdminEnv>()
  // 最終ログインは、ログイン方法（account）の更新時刻の新しいもの。Better Auth は GitHub で
  // ログインするたびに account を更新する。まだ一度もログインしていない（招待中の）人は null
  .get("/", async (c) => {
    const db = c.var.db;
    const lastLogin = db
      .select({ userId: account.userId, at: max(account.updatedAt).as("at") })
      .from(account)
      .groupBy(account.userId)
      .as("last_login");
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
        lastLoginAt: lastLogin.at,
        decks: sql<number>`coalesce(${deckCount.n}, 0)`,
        cards: sql<number>`coalesce(${cardCount.n}, 0)`,
      })
      .from(user)
      .leftJoin(lastLogin, eq(lastLogin.userId, user.id))
      .leftJoin(deckCount, eq(deckCount.userId, user.id))
      .leftJoin(cardCount, eq(cardCount.userId, user.id))
      .orderBy(asc(user.createdAt), asc(user.email));
    return c.json(
      rows.map((r) => ({
        ...r,
        createdAt: r.createdAt.getTime(),
        lastLoginAt: r.lastLoginAt?.getTime() ?? null,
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
  // 招待の取り消し。消せるのは一度もログインしていない人だけ（デッキもカードもない）。
  // ログインしたかどうかの確認と削除を 1 つの文で行い、その間にログインされても消さない
  .delete("/:id", async (c) => {
    const id = c.req.param("id");
    const db = c.var.db;
    const [deleted] = await db
      .delete(user)
      .where(
        and(
          eq(user.id, id),
          notExists(
            db.select().from(account).where(eq(account.userId, user.id)),
          ),
        ),
      )
      .returning({ id: user.id });
    if (deleted) return c.body(null, 204);
    const exists = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.id, id))
      .get();
    if (!exists) return c.json({ error: "見つかりません" }, 404);
    return c.json(
      { error: "一度ログインしたアカウントは、管理画面からは消せません" },
      409,
    );
  });
