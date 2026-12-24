// 学習画面のキー操作の割り当て（動作ごとに 1 つか未割り当て。Ctrl・Alt・Shift・⌘ との組み合わせも可）。
// 端末ごとに localStorage に保存する（バックアップには含めない）。キーは KeyboardEvent.key で比べる。
// 保存するのは初期値から変えた動作だけ（VS Code の keybindings.json と同じ。ADR 0024）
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
// null は未割り当て（変えたキーと初期値がぶつかったときなど）
export type Keys = Record<Action, Combo | null>;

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
export const defaultKeys: Record<Action, Combo> = {
  forward: mod("Enter"),
  backward: mod("Enter", true),
  toggleLearned: mod(" ", true),
  toggleWeak: mod("D"),
  togglePad: mod("K"),
  edit: mod("E"),
};

const KEY = "soraca:keys";

// 保存した「変えた動作」を初期値に重ねる。変えた動作を先に決め、初期値のままの動作は、変えた動作と
// 同じキーなら未割り当てにする（動作を足したとき、その初期値を前から使っていても割り当てを消さない）。
// 読めない値・知らない動作は無視する（その動作は初期値）。同じキーが重なっていれば後の動作を未割り当てにする
export function resolveKeys(saved: unknown): Keys {
  const raw = z.record(z.string(), z.unknown()).catch({}).parse(saved);
  const used: Combo[] = [];
  const take = (c: Combo | null) => {
    if (!c || used.some((u) => sameCombo(u, c))) return null;
    used.push(c);
    return c;
  };
  const keys: Partial<Keys> = {};
  for (const a of actions) {
    const r = comboSchema.nullable().safeParse(raw[a]);
    if (a in raw && r.success) keys[a] = take(r.data);
  }
  for (const a of actions) if (!(a in keys)) keys[a] = take(defaultKeys[a]);
  return keys as Keys;
}

export function loadKeys(): Keys {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {}
  return resolveKeys(saved);
}

// 初期値と違う動作だけを保存する（未割り当ては null）
export function saveKeys(keys: Keys) {
  const changed = actions.filter((a) => !sameCombo(keys[a], defaultKeys[a]));
  localStorage.setItem(
    KEY,
    JSON.stringify(Object.fromEntries(changed.map((a) => [a, keys[a]]))),
  );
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
export const hasModifier = (c: Combo | null) =>
  !!c && (c.ctrl || c.meta || c.alt);

// 未割り当て（null）はどれとも同じでない
export const sameCombo = (a: Combo | null, b: Combo | null) =>
  a !== null &&
  b !== null &&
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
export const comboText = (combo: Combo | null) =>
  combo ? wordParts(combo).join("+") : "未割り当て";

// <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>→</kbd> のように描く。Mac はメニューと同じく修飾キーを記号にして
// ⌃⌥⇧⌘ の順に並べ、「+」を挟まず枠を分けて少し離す（<kbd>⇧</kbd> <kbd>⌘</kbd> <kbd>→</kbd>）
// 未割り当て（null）なら何も描かない
export function KeyCombo({ combo }: { combo: Combo | null }) {
  if (!combo) return null;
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
