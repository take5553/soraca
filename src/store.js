// データ（デッキ・カード）の操作と保存。
// 操作関数は data オブジェクトを直接書き換える。保存は save() を明示的に呼ぶ。

import { isDue, isNew, newSrs } from "./srs.js";

export const STORAGE_KEY = "anki3:v1";

export function emptyData() {
  return { version: 1, decks: [], cards: [] };
}

// crypto.randomUUID は http://<LAN の IP> では使えないので自前で作る
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function load(storage = globalThis.localStorage) {
  const raw = storage.getItem(STORAGE_KEY);
  if (!raw) return emptyData();
  try {
    return validate(JSON.parse(raw));
  } catch (e) {
    console.error("保存データの読み込みに失敗しました", e);
    return emptyData();
  }
}

export function save(data, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// インポートしたデータ等の形をチェックし、足りない値を補う
export function validate(obj) {
  if (!obj || !Array.isArray(obj.decks) || !Array.isArray(obj.cards)) {
    throw new Error("暗記カードのバックアップ形式ではありません");
  }
  const deckIds = new Set();
  const decks = obj.decks.map((d) => {
    if (typeof d.id !== "string" || typeof d.name !== "string") {
      throw new Error("デッキの形式が不正です");
    }
    deckIds.add(d.id);
    return { id: d.id, name: d.name, createdAt: d.createdAt ?? Date.now() };
  });
  const cards = obj.cards
    .filter((c) => deckIds.has(c.deckId))
    .map((c) => {
      if (typeof c.front !== "string" || typeof c.back !== "string") {
        throw new Error("カードの形式が不正です");
      }
      return {
        id: typeof c.id === "string" ? c.id : uid(),
        deckId: c.deckId,
        front: c.front,
        back: c.back,
        createdAt: c.createdAt ?? Date.now(),
        srs: { ...newSrs(), ...(c.srs ?? {}) },
      };
    });
  return { version: 1, decks, cards };
}

export function getDeck(data, id) {
  return data.decks.find((d) => d.id === id);
}

export function deckCards(data, deckId) {
  return data.cards.filter((c) => c.deckId === deckId);
}

export function addDeck(data, name) {
  const deck = { id: uid(), name: name.trim(), createdAt: Date.now() };
  data.decks.push(deck);
  return deck;
}

export function renameDeck(data, id, name) {
  const deck = getDeck(data, id);
  if (deck) deck.name = name.trim();
}

export function deleteDeck(data, id) {
  data.decks = data.decks.filter((d) => d.id !== id);
  data.cards = data.cards.filter((c) => c.deckId !== id);
}

export function addCard(data, deckId, front, back) {
  const card = {
    id: uid(),
    deckId,
    front: front.trim(),
    back: back.trim(),
    createdAt: Date.now(),
    srs: newSrs(),
  };
  data.cards.push(card);
  return card;
}

export function updateCard(data, id, front, back) {
  const card = data.cards.find((c) => c.id === id);
  if (card) {
    card.front = front.trim();
    card.back = back.trim();
  }
}

export function deleteCard(data, id) {
  data.cards = data.cards.filter((c) => c.id !== id);
}

// 1 行 1 枚。「表<TAB>裏」か「表,裏」（最初の区切りで分ける）
export function parseBulk(text) {
  const result = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const sep = line.includes("\t") ? "\t" : ",";
    const i = line.indexOf(sep);
    if (i < 0) continue;
    const front = line.slice(0, i).trim();
    const back = line.slice(i + 1).trim();
    if (front && back) result.push({ front, back });
  }
  return result;
}

export function deckStats(data, deckId, now = Date.now()) {
  const cards = deckCards(data, deckId);
  let due = 0;
  let fresh = 0;
  for (const c of cards) {
    if (isNew(c.srs)) fresh++;
    else if (isDue(c.srs, now)) due++;
  }
  return { total: cards.length, due, new: fresh };
}

// 学習する順: 期限切れの復習カード（古い順）→ 新規カード（追加順）
export function studyQueue(data, deckId, now = Date.now()) {
  const cards = deckCards(data, deckId).filter((c) => isDue(c.srs, now));
  const reviews = cards
    .filter((c) => !isNew(c.srs))
    .sort((a, b) => a.srs.due - b.srs.due);
  const fresh = cards
    .filter((c) => isNew(c.srs))
    .sort((a, b) => a.createdAt - b.createdAt);
  return [...reviews, ...fresh].map((c) => c.id);
}
