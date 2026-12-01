// 学習画面のキー操作の割り当て（動作ごとに 1 つ。Ctrl・Alt・Shift・⌘ との組み合わせも可）。
// 端末ごとに localStorage に保存する（バックアップには含めない）。キーは KeyboardEvent.key で比べる
import { Fragment } from "react";
import { z } from "zod";

export const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

export const actions = ["forward", "backward", "toggleLearned"] as const;
export type Action = (typeof actions)[number];

export const actionLabels: Record<Action, string> = {
  forward: "進む（答えを表示・次へ）",
  backward: "戻る",
  toggleLearned: "暗記済みを切り替え",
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
const mod = (key: string, shift = false): Combo => ({
  key,
  ctrl: !isMac,
  alt: false,
  shift,
  meta: isMac,
});

// 書き出しパッド（WritingPad.tsx）で書いている間も使えるように、文字の入力とぶつからない
// ⌘/Ctrl つきにする（ADR 0011）。戻るは進むに Shift を足したもの
export const defaultKeys: Keys = {
  forward: mod("Enter"),
  backward: mod("Enter", true),
  toggleLearned: mod(" ", true),
};

const KEY = "anki3:keys";

// 同じ組み合わせを 2 つの動作に割り当てたものは不正
const keysSchema = z
  .object({
    forward: comboSchema,
    backward: comboSchema,
    toggleLearned: comboSchema,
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

// 表示用の部品（例: ["Ctrl", "Shift", "→"]）
export function comboParts(combo: Combo) {
  return [
    combo.ctrl && "Ctrl",
    combo.alt && (isMac ? "Option" : "Alt"),
    combo.shift && "Shift",
    combo.meta && (isMac ? "⌘" : "Win"),
    keyNames[combo.key] ?? combo.key,
  ].filter((p) => typeof p === "string");
}

export const comboText = (combo: Combo) => comboParts(combo).join("+");

// <kbd>Ctrl</kbd>+<kbd>→</kbd> のように描く
export function KeyCombo({ combo }: { combo: Combo }) {
  return comboParts(combo).map((part, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: 部品は位置で決まる
    <Fragment key={i}>
      {i > 0 && "+"}
      <kbd>{part}</kbd>
    </Fragment>
  ));
}
