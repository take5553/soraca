// デッキの一覧・作成・名前変更・削除と、デッキ 1 つ分のカード
import { and, count, eq, sql } from "drizzle-orm";
import { Hono } from "hono";
import { cardInput, deckInput } from "../shared/schema";
import type { DataEnv } from "./app";
import { byCreated, cards, decks } from "./db/schema";
import { json } from "./validate";

const notFound = { error: "デッキが見つかりません" };

export const decksApi = new Hono<DataEnv>()
  // 作成順。枚数と暗記済みの数も返す
  .get("/", async (c) => {
    const rows = await c.var.db
      .select({
        id: decks.id,
        name: decks.name,
        createdAt: decks.createdAt,
        total: count(cards.id),
        learned: sql<number>`coalesce(sum(${cards.status} = 'learned'), 0)`,
      })
      .from(decks)
      .leftJoin(cards, eq(cards.deckId, decks.id))
      .where(eq(decks.userId, c.var.userId))
      .groupBy(decks.id)
      .orderBy(...byCreated(decks));
    return c.json(rows);
  })
  .post("/", json(deckInput), async (c) => {
    const [deck] = await c.var.db
      .insert(decks)
      .values({ userId: c.var.userId, name: c.req.valid("json").name })
      .returning({ id: decks.id });
    return c.json(deck, 201);
  })
  // デッキとそのカード（追加順）
  .get("/:id", async (c) => {
    const deck = await c.var.db
      .select({ id: decks.id, name: decks.name })
      .from(decks)
      .where(
        and(eq(decks.id, c.req.param("id")), eq(decks.userId, c.var.userId)),
      )
      .get();
    if (!deck) return c.json(notFound, 404);
    const rows = await c.var.db
      .select({
        id: cards.id,
        front: cards.front,
        back: cards.back,
        status: cards.status,
        createdAt: cards.createdAt,
      })
      .from(cards)
      .where(eq(cards.deckId, deck.id))
      .orderBy(...byCreated(cards));
    return c.json({ ...deck, cards: rows });
  })
  .patch("/:id", json(deckInput), async (c) => {
    const rows = await c.var.db
      .update(decks)
      .set({ name: c.req.valid("json").name })
      .where(
        and(eq(decks.id, c.req.param("id")), eq(decks.userId, c.var.userId)),
      )
      .returning({ id: decks.id });
    if (!rows.length) return c.json(notFound, 404);
    return c.body(null, 204);
  })
  // カードは外部キーの ON DELETE CASCADE で一緒に消える
  .delete("/:id", async (c) => {
    const rows = await c.var.db
      .delete(decks)
      .where(
        and(eq(decks.id, c.req.param("id")), eq(decks.userId, c.var.userId)),
      )
      .returning({ id: decks.id });
    if (!rows.length) return c.json(notFound, 404);
    return c.body(null, 204);
  })
  .post("/:id/cards", json(cardInput), async (c) => {
    const deck = await c.var.db
      .select({ id: decks.id })
      .from(decks)
      .where(
        and(eq(decks.id, c.req.param("id")), eq(decks.userId, c.var.userId)),
      )
      .get();
    if (!deck) return c.json(notFound, 404);
    const [card] = await c.var.db
      .insert(cards)
      .values({ deckId: deck.id, ...c.req.valid("json") })
      .returning({ id: cards.id });
    return c.json(card, 201);
  });
