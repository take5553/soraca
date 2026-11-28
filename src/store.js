// データ（デッキ・カード）の操作と保存。
// 操作関数は data オブジェクトを直接書き換える。保存は save() を明示的に呼ぶ。

export const STORAGE_KEY = "anki3:v1";
export const PREFS_KEY = "anki3:prefs";
export const DEFAULT_PREFS = { scope: "unlearned", order: "added" };

export function emptyData() {
  return { version: 2, decks: [], cards: [] };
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

// 出題設定（全デッキ共通・バックアップには含めない）
export function loadPrefs(storage = globalThis.localStorage) {
  let p = {};
  try {
    p = JSON.parse(storage.getItem(PREFS_KEY)) ?? {};
  } catch {}
  return {
    scope: p.scope === "all" ? "all" : DEFAULT_PREFS.scope,
    order: p.order === "shuffle" ? "shuffle" : DEFAULT_PREFS.order,
  };
}

export function savePrefs(prefs, storage = globalThis.localStorage) {
  storage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

// インポートしたデータ等の形をチェックし、足りない値を補う。
// version 1（SRS 時代）の srs 項目は捨て、learned = false として扱う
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
        learned: c.learned === true,
      };
    });
  return { version: 2, decks, cards };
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
    learned: false,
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

export function setLearned(data, id, learned) {
  const card = data.cards.find((c) => c.id === id);
  if (card) card.learned = learned;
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

export function deckStats(data, deckId) {
  const cards = deckCards(data, deckId);
  const learned = cards.filter((c) => c.learned).length;
  return { total: cards.length, learned, unlearned: cards.length - learned };
}

// 出題設定で学習できる枚数
export function studyCount(stats, prefs) {
  return prefs.scope === "all" ? stats.total : stats.unlearned;
}

// 出題する順のカード ID。追加順（古い順）か、シャッフル
export function studyQueue(data, deckId, prefs, random = Math.random) {
  const ids = deckCards(data, deckId)
    .filter((c) => prefs.scope === "all" || !c.learned)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((c) => c.id);
  if (prefs.order === "shuffle") {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  return ids;
}
