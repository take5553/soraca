// カードの編集・状態（未暗記・苦手・暗記済み）の切り替え・削除（追加は decks.ts の POST /decks/:id/cards）
import { and, eq, inArray } from "drizzle-orm";
import { Hono } from "hono";
import { cardPatch } from "../shared/schema";
import type { DataEnv, Db } from "./app";
import { cards, decks } from "./db/schema";
import { json } from "./validate";

const notFound = { error: "カードが見つかりません" };

// ログイン中のユーザーのデッキに属するカード id
const ownCard = (db: Db, userId: string, id: string) =>
  and(
    eq(cards.id, id),
    inArray(
      cards.deckId,
      db.select({ id: decks.id }).from(decks).where(eq(decks.userId, userId)),
    ),
  );

export const cardsApi = new Hono<DataEnv>()
  .patch("/:id", json(cardPatch), async (c) => {
    const rows = await c.var.db
      .update(cards)
      .set(c.req.valid("json"))
      .where(ownCard(c.var.db, c.var.userId, c.req.param("id")))
      .returning({ id: cards.id });
    if (!rows.length) return c.json(notFound, 404);
    return c.body(null, 204);
  })
  .delete("/:id", async (c) => {
    const rows = await c.var.db
      .delete(cards)
      .where(ownCard(c.var.db, c.var.userId, c.req.param("id")))
      .returning({ id: cards.id });
    if (!rows.length) return c.json(notFound, 404);
    return c.body(null, 204);
  });
