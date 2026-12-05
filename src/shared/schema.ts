// 画面と API で共有する入力の検証（Zod）
import { z } from "zod";

// 文字数の上限（D1 を 1 人で圧迫しないように）。入力欄の maxLength にも使う
export const deckNameMax = 100;
export const cardTextMax = 2000;

// 前後の空白を除いて 1 文字以上、max 文字以下
const text = (label: string, max: number) =>
  z
    .string()
    .trim()
    .min(1, `${label}を入れてください`)
    .max(max, `${label}は ${max} 文字までです`);

export const deckInput = z.object({ name: text("デッキ名", deckNameMax) });

export const cardInput = z.object({
  front: text("表", cardTextMax),
  back: text("裏", cardTextMax),
});

// 編集（表・裏）と暗記済みの切り替えのどちらにも使う
export const cardPatch = cardInput
  .partial()
  .extend({ learned: z.boolean().optional() });

// バックアップの JSON（旧アプリの version 2 と同じ形）。createdAt はミリ秒時刻
export const backupSchema = z
  .object({
    version: z.literal(2),
    decks: z.array(
      z.object({
        id: z.string(),
        name: z.string().max(deckNameMax),
        createdAt: z.number(),
      }),
    ),
    cards: z.array(
      z.object({
        deckId: z.string(),
        front: z.string().max(cardTextMax),
        back: z.string().max(cardTextMax),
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
