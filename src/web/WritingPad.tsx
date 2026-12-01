// 学習画面の書き出しパッド。表で思い出したことを書き、裏で答えと見比べる。
// メモはカードが変わると消える（保存も送信もしない）
import { createLucideIcon } from "lucide-react";
import { type Ref, useState } from "react";
import { isMac } from "./keys";

// 開閉ボタンのアイコン（文字の行 + カーソル。鉛筆の「編集」と見分けるため斜めの線がない）
export const WritingPadIcon = createLucideIcon("writing-pad", [
  ["path", { d: "M4 6h16" }],
  ["path", { d: "M4 12h16" }],
  ["path", { d: "M4 18h7" }],
  ["path", { d: "M16 14.5v7" }],
]);

type Props = {
  open: boolean;
  // 何枚目か。変わったらメモを消す（表 ⇄ 裏の切り替えでは残す）
  index: number;
  revealed: boolean;
  onForward: () => void;
  textareaRef: Ref<HTMLTextAreaElement>;
};

export function WritingPad({
  open,
  index,
  revealed,
  onForward,
  textareaRef,
}: Props) {
  // cleared: 書いた内容が自動で消えた直後（入力を始めるまでプレースホルダーで知らせる）
  const [memo, setMemo] = useState({ index, text: "", cleared: false });
  if (memo.index !== index)
    setMemo({ index, text: "", cleared: memo.text !== "" });

  // 学習画面のキー操作は入力欄の中では効かない（StudyPage.tsx）。代わりに
  // Ctrl/⌘ + Enter で進み、Esc でフォーカスを外してキー操作を使える状態に戻す
  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Escape") e.currentTarget.blur();
    else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onForward();
    }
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
          placeholder={
            memo.cleared
              ? "前のカードのメモは消えました"
              : "思い出したことを書く"
          }
          onChange={(e) =>
            setMemo({ index, text: e.target.value, cleared: false })
          }
          onKeyDown={onKeyDown}
        />
        <div className="pad-foot">
          <span className="pad-note">次のカードで消えます</span>
          <span className="pad-keys wide-only">
            <kbd>{isMac ? "⌘" : "Ctrl"}</kbd>+<kbd>Enter</kbd> で進む
          </span>
        </div>
      </div>
    </div>
  );
}
