// ゲスト（ログインせずに試す。docs/adr/0008）。データはサーバーに送らず、このタブの sessionStorage に置く。
// タブを閉じると消える（再読み込みでは残る）。サンプルのデッキ 1 つから始める
import { useSyncExternalStore } from "react";
import { type ZodType, z } from "zod";
import {
  type CardStatus,
  cardInput,
  cardPatch,
  cardStatus,
  deckInput,
} from "../shared/schema";
import { ApiError } from "./api";

const KEY = "soraca:guest";

const storeSchema = z.object({
  decks: z.array(
    z.object({ id: z.string(), name: z.string(), createdAt: z.number() }),
  ),
  cards: z.array(
    z.object({
      id: z.string(),
      deckId: z.string(),
      front: z.string(),
      back: z.string(),
      status: cardStatus,
      createdAt: z.number(),
    }),
  ),
});
type Store = z.infer<typeof storeSchema>;

const SAMPLE: [string, string][] = [
  ["フランス", "パリ"],
  ["ドイツ", "ベルリン"],
  ["イタリア", "ローマ"],
  ["スペイン", "マドリード"],
  ["イギリス", "ロンドン"],
  ["アメリカ", "ワシントン D.C."],
  ["カナダ", "オタワ"],
  ["オーストラリア", "キャンベラ"],
  ["ブラジル", "ブラジリア"],
  ["エジプト", "カイロ"],
];

function sample(): Store {
  const now = Date.now();
  const deckId = crypto.randomUUID();
  return {
    decks: [{ id: deckId, name: "世界の首都（サンプル）", createdAt: now }],
    cards: SAMPLE.map(([front, back]) => ({
      id: crypto.randomUUID(),
      deckId,
      front,
      back,
      status: "unlearned" as const,
      createdAt: now,
    })),
  };
}

// ゲストかどうか。画面が切り替わるよう、始める・終えるときに知らせる
const listeners = new Set<() => void>();
const notify = () => {
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const isGuest = () => sessionStorage.getItem(KEY) !== null;

export const useIsGuest = () => useSyncExternalStore(subscribe, isGuest);

// 続きがあればそのまま使う
export function startGuest() {
  if (!isGuest()) save(sample());
  notify();
}

export function endGuest() {
  sessionStorage.removeItem(KEY);
  notify();
}

// 読めない・形が不正ならサンプルからやり直す。終えた後に読まれても、ゲストを始め直さない
function load(): Store {
  const raw = sessionStorage.getItem(KEY);
  if (raw === null) throw new Error("ゲストを終了しました");
  try {
    return storeSchema.parse(JSON.parse(raw));
  } catch {
    const store = sample();
    save(store);
    return store;
  }
}

function save(store: Store) {
  sessionStorage.setItem(KEY, JSON.stringify(store));
}

// API と同じ検証（src/server/validate.ts）。不正なら最初のエラーの文言で投げる
function valid<T>(schema: ZodType<T>, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new ApiError(r.error.issues[0].message, 400);
  return r.data;
}

function findDeck(store: Store, id: string) {
  const deck = store.decks.find((d) => d.id === id);
  if (!deck) throw new ApiError("デッキが見つかりません", 404);
  return deck;
}

function findCard(store: Store, id: string) {
  const card = store.cards.find((c) => c.id === id);
  if (!card) throw new ApiError("カードが見つかりません", 404);
  return card;
}

// 以下は API（src/server/decks.ts・cards.ts）と同じ形で返す
export const guestApi = {
  async listDecks() {
    const { decks, cards } = load();
    return decks.map((d) => {
      const own = cards.filter((c) => c.deckId === d.id);
      return {
        ...d,
        total: own.length,
        learned: own.filter((c) => c.status === "learned").length,
      };
    });
  },

  async getDeck(id: string) {
    const store = load();
    const { name } = findDeck(store, id);
    const cards = store.cards
      .filter((c) => c.deckId === id)
      .map(({ deckId, ...c }) => c);
    return { id, name, cards };
  },

  async createDeck(name: string) {
    const store = load();
    const deck = {
      id: crypto.randomUUID(),
      ...valid(deckInput, { name }),
      createdAt: Date.now(),
    };
    store.decks.push(deck);
    save(store);
    return { id: deck.id };
  },

  async renameDeck(id: string, name: string) {
    const store = load();
    findDeck(store, id).name = valid(deckInput, { name }).name;
    save(store);
  },

  async deleteDeck(id: string) {
    const store = load();
    findDeck(store, id);
    store.decks = store.decks.filter((d) => d.id !== id);
    store.cards = store.cards.filter((c) => c.deckId !== id);
    save(store);
  },

  async addCard(deckId: string, input: { front: string; back: string }) {
    const store = load();
    findDeck(store, deckId);
    const card = {
      id: crypto.randomUUID(),
      deckId,
      ...valid(cardInput, input),
      status: "unlearned" as const,
      createdAt: Date.now(),
    };
    store.cards.push(card);
    save(store);
    return { id: card.id };
  },

  async updateCard(
    id: string,
    patch: { front?: string; back?: string; status?: CardStatus },
  ) {
    const store = load();
    Object.assign(findCard(store, id), valid(cardPatch, patch));
    save(store);
  },

  async deleteCard(id: string) {
    const store = load();
    findCard(store, id);
    store.cards = store.cards.filter((c) => c.id !== id);
    save(store);
  },
};
