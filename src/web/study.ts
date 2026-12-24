// 出題設定（端末ごとに localStorage に保存。バックアップには含めない）と出題の順番
import { z } from "zod";
import type { Card } from "./queries";

const PREFS_KEY = "soraca:prefs";

const prefsSchema = z.object({
  // unlearned は未暗記と苦手（暗記済みでないもの）、weak は苦手だけ
  scope: z.enum(["unlearned", "weak", "all"]).catch("unlearned"),
  order: z.enum(["added", "shuffle"]).catch("added"),
  // 出題する枚数。0 ならすべて
  limit: z.number().int().min(0).catch(0),
});

export type Prefs = z.infer<typeof prefsSchema>;

// 読めない・値が不正なら初期値
export function loadPrefs(): Prefs {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}");
  } catch {}
  return prefsSchema
    .catch({ scope: "unlearned", order: "added", limit: 0 })
    .parse(saved);
}

export function savePrefs(prefs: Prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

const inScope = (cards: Card[], prefs: Prefs) =>
  cards.filter((c) =>
    prefs.scope === "all"
      ? true
      : prefs.scope === "weak"
        ? c.status === "weak"
        : c.status !== "learned",
  );

// 出題するカードの枚数
export function studyCount(cards: Card[], prefs: Prefs) {
  const n = inScope(cards, prefs).length;
  return prefs.limit ? Math.min(prefs.limit, n) : n;
}

// 出題するカードの ID。範囲に入るカードを並べてから、先頭の studyCount 枚を選ぶ。
// cards は追加順。シャッフルは開くたびに並べ替える（Fisher–Yates）
export function studyQueue(cards: Card[], prefs: Prefs) {
  const ids = inScope(cards, prefs).map((c) => c.id);
  if (prefs.order === "shuffle") {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  return ids.slice(0, studyCount(cards, prefs));
}
