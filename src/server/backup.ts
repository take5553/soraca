// バックアップ（JSON）の書き出しと読み込み。読み込みはログイン中のユーザーのデータをすべて置き換える
import { eq } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { Hono } from "hono";
import { z } from "zod";
import { type Backup, backupSchema, backupSchemaPath } from "../shared/schema";
import type { DataEnv } from "./app";
import { byCreated, cards, decks } from "./db/schema";
import { json } from "./validate";

// D1 は 1 つの文に渡せる値が 100 個までなので、行を分けて入れる
const chunk = <T>(rows: T[], columns: number) => {
  const size = Math.floor(100 / columns);
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
};

// 形式の仕様（JSON Schema）。ログインなしで読める（app.ts）。読み込める形を表すので io は input
export const backupJsonSchema = z.toJSONSchema(backupSchema, { io: "input" });

export const backupApi = new Hono<DataEnv>()
  .get("/", async (c) => {
    const { db, userId } = c.var;
    const deckRows = await db
      .select({ id: decks.id, name: decks.name, createdAt: decks.createdAt })
      .from(decks)
      .where(eq(decks.userId, userId))
      .orderBy(...byCreated(decks));
    const cardRows = await db
      .select({
        deckId: cards.deckId,
        front: cards.front,
        back: cards.back,
        createdAt: cards.createdAt,
        learned: cards.learned,
      })
      .from(cards)
      .innerJoin(decks, eq(decks.id, cards.deckId))
      .where(eq(decks.userId, userId))
      .orderBy(...byCreated(cards));
    const backup: Backup = {
      $schema: new URL(backupSchemaPath, c.req.url).href,
      version: 2,
      decks: deckRows,
      cards: cardRows,
    };
    return c.json(backup);
  })
  // ID は振り直す（別のユーザーが同じバックアップを読み込んでもぶつからないように）。
  // 削除と追加は batch で 1 つのトランザクションにし、途中で失敗したら何も変えない
  .put("/", json(backupSchema), async (c) => {
    const { db, userId } = c.var;
    const backup = c.req.valid("json");
    const newId = new Map(backup.decks.map((d) => [d.id, crypto.randomUUID()]));
    const deckRows = backup.decks.map((d) => ({
      id: newId.get(d.id) as string,
      userId,
      name: d.name,
      createdAt: d.createdAt,
    }));
    const cardRows = backup.cards.map((card) => ({
      id: crypto.randomUUID(),
      ...card,
      deckId: newId.get(card.deckId) as string,
    }));
    await db.batch([
      db.delete(decks).where(eq(decks.userId, userId)),
      ...chunk(deckRows, 4).map((rows) => db.insert(decks).values(rows)),
      ...chunk(cardRows, 6).map((rows) => db.insert(cards).values(rows)),
    ] as [BatchItem<"sqlite">, ...BatchItem<"sqlite">[]]);
    return c.json({ decks: deckRows.length, cards: cardRows.length });
  });
