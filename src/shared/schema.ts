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

// カードの状態。苦手は未暗記のうち、特に覚えにくいと自分で印を付けたもの（ADR 0023）
export const cardStatuses = ["unlearned", "weak", "learned"] as const;
export const cardStatus = z.enum(cardStatuses);
export type CardStatus = z.infer<typeof cardStatus>;

// 編集（表・裏）と状態の切り替えのどちらにも使う
export const cardPatch = cardInput
  .partial()
  .extend({ status: cardStatus.optional() });

// バックアップの JSON（version 3。version 2 の learned を status に置き換えた。ADR 0023）。createdAt はミリ秒時刻。
// 説明（meta）は公開する JSON Schema（GET /api/backup.schema.json）に載る。他のアプリとの変換を AI に頼むときの仕様書になる
export const backupSchemaPath = "/api/backup.schema.json";

const createdAt = z.number().meta({
  description:
    "作成日時（Unix エポックからのミリ秒）。一覧や出題の並び順に使う（同じなら配列の順）。分からなければ変換した時刻でよい",
});

export const backupSchema = z
  .object({
    $schema: z.string().optional().meta({
      description:
        "この形式の仕様（この JSON Schema）の URL。読み込むときは無視する",
    }),
    version: z.literal(3).meta({ description: "形式のバージョン" }),
    decks: z
      .array(
        z.object({
          id: z.string().meta({
            description:
              "ファイルの中でカードとデッキを結ぶためだけの ID。重複しない文字列なら何でもよい（読み込むときに振り直す）",
          }),
          name: z.string().max(deckNameMax).meta({ description: "デッキ名" }),
          createdAt,
        }),
      )
      .meta({ description: "デッキ（カードのまとまり）" }),
    cards: z
      .array(
        z.object({
          deckId: z.string().meta({
            description: "このカードが入るデッキの id（decks[].id のどれか）",
          }),
          front: z.string().max(cardTextMax).meta({
            description:
              "表（問い）。プレーンテキストで、改行はそのまま出る（HTML や Markdown は解釈しない）",
          }),
          back: z.string().max(cardTextMax).meta({
            description: "裏（答え）。表と同じくプレーンテキスト",
          }),
          createdAt,
          status: cardStatus.meta({
            description:
              "状態。unlearned（未暗記）・weak（苦手。未暗記のうち、特に覚えにくいと印を付けたもの）・learned（暗記済み）のどれか。分からなければ unlearned",
          }),
        }),
      )
      .meta({ description: "カード" }),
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
  )
  .meta({
    title: "Soraca のバックアップ",
    description: [
      "暗記カードアプリ Soraca のバックアップ（JSON）の形式。",
      "Soraca の「バックアップを保存（JSON）」で書き出し、「バックアップから元に戻す」で読み込む（読み込むと今のデータはすべて置き換わる）。",
      "他のアプリのデータをこの形式に変換すれば Soraca に取り込め、この形式から他のアプリの形式に変換することもできる。",
      "Soraca には復習間隔などの学習履歴はなく、カードごとに未暗記・苦手・暗記済みのどれか（status）だけを持つ。",
      "decks[].id は重複してはならず、cards[].deckId は decks[].id のどれかでなければならない。",
    ].join(""),
  });

export type Backup = z.infer<typeof backupSchema>;
