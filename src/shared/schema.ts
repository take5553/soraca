// 画面と API で共有する入力の検証（Zod）
import { z } from "zod";

// 前後の空白を除いて 1 文字以上
const text = (label: string) =>
  z.string().trim().min(1, `${label}を入れてください`);

export const deckInput = z.object({ name: text("デッキ名") });

export const cardInput = z.object({ front: text("表"), back: text("裏") });

// 編集（表・裏）と暗記済みの切り替えのどちらにも使う
export const cardPatch = cardInput
  .partial()
  .extend({ learned: z.boolean().optional() });

// バックアップの JSON（旧アプリの version 2 と同じ形）。createdAt はミリ秒時刻
export const backupSchema = z
  .object({
    version: z.literal(2),
    decks: z.array(
      z.object({ id: z.string(), name: z.string(), createdAt: z.number() }),
    ),
    cards: z.array(
      z.object({
        deckId: z.string(),
        front: z.string(),
        back: z.string(),
        createdAt: z.number(),
        learned: z.boolean(),
      }),
    ),
  })
  .refine(
    (b) => {
      const ids = new Set(b.decks.map((d) => d.id));
      return (
        ids.size === b.decks.length && b.cards.every((c) => ids.has(c.deckId))
      );
    },
    {
      message:
        "デッキの ID が重複しているか、存在しないデッキのカードがあります",
    },
  );

export type Backup = z.infer<typeof backupSchema>;
