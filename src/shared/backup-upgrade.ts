// 古い version のバックアップを今の version（backupSchema）に変換する（ADR 0023）。
// 形式を変えたら、1 つ前の version から変換するものを upgrades の最後に足す（できる限り自動で変換する。CLAUDE.md）。
// 変換するのは形だけで、中身の検証は変換した後の backupSchema に任せる
import { z } from "zod";

// version 2 → 3: カードの learned（真偽値）を status に置き換えた
const v2to3 = z
  .looseObject({
    version: z.literal(2),
    cards: z.array(z.looseObject({ learned: z.boolean() })),
  })
  .transform(({ cards, ...b }) => ({
    ...b,
    version: 3 as const,
    cards: cards.map(({ learned, ...c }) => ({
      ...c,
      status: learned ? "learned" : "unlearned",
    })),
  }));

// 古い順に並べる。それぞれ 1 つ前の version を受け取り、次の version にして返す
const upgrades: z.ZodType<unknown>[] = [v2to3];

// 変換したら元の version（from）も返す。変換しなければ from は null（今の version か、読めない形）
export function upgradeBackup(json: unknown): {
  json: unknown;
  from: number | null;
} {
  let from: number | null = null;
  for (const upgrade of upgrades) {
    const r = upgrade.safeParse(json);
    if (!r.success) continue;
    from ??= (json as { version: number }).version;
    json = r.data;
  }
  return { json, from };
}
