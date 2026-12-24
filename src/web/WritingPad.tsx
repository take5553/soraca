// 学習画面の書き出しパッド。表で思い出したことを書き、裏で答えと見比べる。
// メモはカードが変わると消える（保存も送信もしない）
import { createLucideIcon } from "lucide-react";
import { type Ref, useState } from "react";
import { type Combo, hasModifier, KeyCombo } from "./keys";

// 開閉ボタンのアイコン（文字の行 + カーソル。鉛筆の「編集」と見分けるため斜めの線がない）。
// lucide は図形を配列で描くので、lucide の各アイコンと同じく key を付ける
export const WritingPadIcon = createLucideIcon("writing-pad", [
  ["path", { d: "M4 6h16", key: "line1" }],
  ["path", { d: "M4 12h16", key: "line2" }],
  ["path", { d: "M4 18h7", key: "line3" }],
  ["path", { d: "M16 14.5v7", key: "cursor" }],
]);

type Props = {
  open: boolean;
  // 何枚目か。変わったらメモを消す（表 ⇄ 裏の切り替えでは残す）
  index: number;
  revealed: boolean;
  // 進むキー。入力欄の中でも効くもの（Ctrl・⌘・Alt つき）なら案内を出す（StudyPage.tsx）
  forwardKey: Combo | null;
  textareaRef: Ref<HTMLTextAreaElement>;
};

export function WritingPad({
  open,
  index,
  revealed,
  forwardKey,
  textareaRef,
}: Props) {
  const [memo, setMemo] = useState({ index, text: "" });
  if (memo.index !== index) setMemo({ index, text: "" });

  // Esc でフォーカスを外し、修飾キーのない割り当ても使える状態に戻す（変換中の Esc は変換の取り消し）
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Escape" && !e.nativeEvent.isComposing)
      e.currentTarget.blur();
  }

  return (
    <div className={`pad-wrap${open ? " open" : ""}`}>
      <div className="pad">
        <label className="pad-label" htmlFor="writing-pad">
          {revealed ? "答えと見比べる" : "思い出して書く"}
        </label>
        <textarea
          id="writing-pad"
          className="pad-text"
          ref={textareaRef}
          value={memo.text}
          onChange={(e) => setMemo({ index, text: e.target.value })}
          onKeyDown={onKeyDown}
        />
        <div className="pad-foot">
          <span className="pad-note">次のカードで消えます</span>
          {hasModifier(forwardKey) && (
            <span className="pad-keys wide-only">
              <KeyCombo combo={forwardKey} /> で進む
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
