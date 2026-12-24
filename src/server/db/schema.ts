// デッキとカード。デッキはユーザーに、カードはデッキに属し、親を消すと一緒に消える
import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { cardStatuses } from "../../shared/schema";
import { user } from "./auth-schema";

export const decks = sqliteTable(
  "decks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // ミリ秒時刻（バックアップの JSON と同じ）
    createdAt: integer("created_at")
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (t) => [index("decks_user_id_idx").on(t.userId, t.createdAt)],
);

export const cards = sqliteTable(
  "cards",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    deckId: text("deck_id")
      .notNull()
      .references(() => decks.id, { onDelete: "cascade" }),
    front: text("front").notNull(),
    back: text("back").notNull(),
    // 未暗記・苦手・暗記済み
    status: text("status", { enum: cardStatuses })
      .notNull()
      .default("unlearned"),
    createdAt: integer("created_at")
      .notNull()
      .$defaultFn(() => Date.now()),
  },
  (t) => [index("cards_deck_id_idx").on(t.deckId, t.createdAt)],
);

// 作成順に並べる。同じ時刻のもの（バックアップの読み込みなど）は入れた順
export const byCreated = (t: typeof decks | typeof cards) => [
  t.createdAt,
  sql`${t}.rowid`,
];
