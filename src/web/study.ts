// 出題設定（端末ごとに localStorage に保存。バックアップには含めない）と出題の順番
import { z } from "zod";
import type { Card } from "./queries";

const PREFS_KEY = "soraca:prefs";

const prefsSchema = z.object({
  scope: z.enum(["unlearned", "all"]).catch("unlearned"),
  order: z.enum(["added", "shuffle"]).catch("added"),
});

export type Prefs = z.infer<typeof prefsSchema>;

// 読めない・値が不正なら初期値
export function loadPrefs(): Prefs {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}");
  } catch {}
  return prefsSchema.catch({ scope: "unlearned", order: "added" }).parse(saved);
}

export function savePrefs(prefs: Prefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

export const inScope = (cards: Card[], prefs: Pick<Prefs, "scope">) =>
  cards.filter((c) => prefs.scope === "all" || !c.learned);

// 出題するカードの ID。cards は追加順。シャッフルは開くたびに並べ替える（Fisher–Yates）
export function studyQueue(cards: Card[], prefs: Prefs) {
  const ids = inScope(cards, prefs).map((c) => c.id);
  if (prefs.order === "shuffle") {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  return ids;
}
