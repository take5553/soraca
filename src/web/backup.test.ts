// 古い version のバックアップを今の version に変換して読み込む（src/shared/backup-upgrade.ts）
import { afterEach, describe, expect, it, vi } from "vitest";
import { upgradeBackup } from "../shared/backup-upgrade";
import { backupSchema } from "../shared/schema";
import { importBackup } from "./backup";

const v2 = {
  $schema: "https://example.com/api/backup.schema.json",
  version: 2,
  decks: [{ id: "d", name: "デッキ", createdAt: 1 }],
  cards: [
    { deckId: "d", front: "a", back: "あ", createdAt: 2, learned: true },
    { deckId: "d", front: "b", back: "い", createdAt: 3, learned: false },
  ],
};

const v3 = {
  ...v2,
  version: 3,
  cards: [
    { deckId: "d", front: "a", back: "あ", createdAt: 2, status: "learned" },
    { deckId: "d", front: "b", back: "い", createdAt: 3, status: "unlearned" },
  ],
};

describe("古い version のバックアップの変換", () => {
  it("P4-4 version 2 は learned を status に置き換え、ほかの中身は変えない", () => {
    const { json, from } = upgradeBackup(v2);
    expect(from).toBe(2);
    expect(json).toEqual(v3);
    expect(backupSchema.safeParse(json).success).toBe(true);
  });

  it("今の version と読めない形は変換しない", () => {
    expect(upgradeBackup(v3)).toEqual({ json: v3, from: null });
    const broken = { ...v2, cards: [{ ...v2.cards[0], learned: "yes" }] };
    expect(upgradeBackup(broken)).toEqual({ json: broken, from: null });
  });
});

describe("読み込み", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("P4-4 version 2 のファイルは変換することを確認の文で知らせ、version 3 にして送る", async () => {
    const confirm = vi.fn(() => true);
    const bodies: unknown[] = [];
    vi.stubGlobal("confirm", confirm);
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return Response.json({ decks: 1, cards: 2 });
    });
    const file = new File([JSON.stringify(v2)], "b.json");
    expect(await importBackup(file)).toBe(true);
    expect(confirm.mock.calls[0]).toEqual([
      expect.stringContaining(
        "古い形式（version 2）なので、今の形式（version 3）に変換して読み込みます",
      ),
    ]);
    expect(bodies).toEqual([v3]);
  });

  it("今の version のファイルでは変換の文を出さない", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    const file = new File([JSON.stringify(v3)], "b.json");
    expect(await importBackup(file)).toBe(false);
    expect(confirm.mock.calls[0]).toEqual([
      expect.not.stringContaining("変換"),
    ]);
  });
});
