// 学習画面のキー操作の割り当て（動作ごとに 1 つ。Ctrl・Alt・Shift・⌘ との組み合わせも可）。
// 端末ごとに localStorage に保存する（バックアップには含めない）。キーは KeyboardEvent.key で比べる
import { Fragment } from "react";
import { z } from "zod";

export const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

export const actions = [
  "forward",
  "backward",
  "toggleLearned",
  "toggleWeak",
  "togglePad",
  "edit",
] as const;
export type Action = (typeof actions)[number];

export const actionLabels: Record<Action, string> = {
  forward: "進む（答えを表示・次へ）",
  backward: "戻る",
  toggleLearned: "暗記済みを切り替え",
  toggleWeak: "苦手を切り替え",
  togglePad: "書き出しパッドを開く・閉じる",
  edit: "カードを編集",
};

const comboSchema = z.object({
  key: z.string().min(1),
  ctrl: z.boolean(),
  alt: z.boolean(),
  shift: z.boolean(),
  meta: z.boolean(),
});
export type Combo = z.infer<typeof comboSchema>;
export type Keys = Record<Action, Combo>;

// Mac は ⌘、それ以外は Ctrl との組み合わせ
export const mod = (key: string, shift = false): Combo => ({
  key,
  ctrl: !isMac,
  alt: false,
  shift,
  meta: isMac,
});

// 書き出しパッド（WritingPad.tsx）で書いている間も使えるように、文字の入力とぶつからない
// ⌘/Ctrl つきにする（ADR 0011）。戻るは進むに Shift を足したもの。
// パッドは「書く（Kaku）」の K、編集は Edit の E（ADR 0012）、苦手は Difficult の D（ADR 0023）
export const defaultKeys: Keys = {
  forward: mod("Enter"),
  backward: mod("Enter", true),
  toggleLearned: mod(" ", true),
  toggleWeak: mod("D"),
  togglePad: mod("K"),
  edit: mod("E"),
};

const KEY = "soraca:keys";

// 同じ組み合わせを 2 つの動作に割り当てたものは不正
const keysSchema = z
  .object({
    forward: comboSchema,
    backward: comboSchema,
    toggleLearned: comboSchema,
    toggleWeak: comboSchema,
    togglePad: comboSchema,
    edit: comboSchema,
  })
  .refine((keys) =>
    actions.every((a, i) =>
      actions.slice(i + 1).every((b) => !sameCombo(keys[a], keys[b])),
    ),
  );

// 読めない・値が不正なら初期値
export function loadKeys(): Keys {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {}
  return keysSchema.catch(defaultKeys).parse(saved);
}

export function saveKeys(keys: Keys) {
  localStorage.setItem(KEY, JSON.stringify(keys));
}

// 修飾キーだけ・日本語入力の変換中・判別できないキーは null
const ignored = ["Control", "Alt", "Shift", "Meta", "Dead", "Process"];
export function comboFromEvent(e: KeyboardEvent): Combo | null {
  if (e.isComposing || ignored.includes(e.key) || e.key === "Unidentified")
    return null;
  return {
    // 英字は大文字にそろえる（Shift の有無は shift で区別し、Caps Lock の影響を受けない）
    key: e.key.length === 1 ? e.key.toUpperCase() : e.key,
    ctrl: e.ctrlKey,
    alt: e.altKey,
    shift: e.shiftKey,
    meta: e.metaKey,
  };
}

// Ctrl・⌘・Alt を含む（Shift だけなら文字の入力になる）
export const hasModifier = (c: Combo) => c.ctrl || c.meta || c.alt;

export const sameCombo = (a: Combo, b: Combo) =>
  a.key === b.key &&
  a.ctrl === b.ctrl &&
  a.alt === b.alt &&
  a.shift === b.shift &&
  a.meta === b.meta;

// 押されたキーに割り当てた動作（修飾キーも完全に一致したときだけ）
export function actionFor(keys: Keys, e: KeyboardEvent) {
  const combo = comboFromEvent(e);
  return combo && actions.find((a) => sameCombo(keys[a], combo));
}

const keyNames: Record<string, string> = {
  " ": "Space",
  ArrowLeft: "←",
  ArrowRight: "→",
  ArrowUp: "↑",
  ArrowDown: "↓",
};

const keyName = (combo: Combo) => keyNames[combo.key] ?? combo.key;

// 言葉で分けた部品（例: ["Ctrl", "Shift", "→"]）
const wordParts = (combo: Combo) =>
  [
    combo.ctrl && "Ctrl",
    combo.alt && (isMac ? "Option" : "Alt"),
    combo.shift && "Shift",
    combo.meta && (isMac ? "Command" : "Win"),
    keyName(combo),
  ].filter((p) => typeof p === "string");

// 読み上げのラベルに使う（例: "Ctrl+Shift+→"）
export const comboText = (combo: Combo) => wordParts(combo).join("+");

// <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd> のように描く。Mac はメニューと同じく修飾キーを記号にして
// ⌃⌥⇧⌘ の順に並べ、「+」を挟まず枠を分けて少し離す（<kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>→</kbd>）
export function KeyCombo({ combo }: { combo: Combo }) {
  if (isMac) {
    const marks = [
      combo.ctrl && "⌃",
      combo.alt && "⌥",
      combo.shift && "⇧",
      combo.meta && "⌘",
      keyName(combo),
    ].filter((p) => typeof p === "string");
    return (
      <span className="key-combo">
        {marks.map((part, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 部品は位置で決まる
          <kbd key={i}>{part}</kbd>
        ))}
      </span>
    );
  }
  return wordParts(combo).map((part, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: 部品は位置で決まる
    <Fragment key={i}>
      {i > 0 && "+"}
      <kbd>{part}</kbd>
    </Fragment>
  ));
}
