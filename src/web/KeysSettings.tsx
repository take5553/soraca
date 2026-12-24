// 学習画面のキー操作を変える（設定画面）。ボタンを押してから押したキー（Ctrl・Alt・Shift・⌘ との組み合わせ）を
// 割り当て、すぐ保存する。ほかの動作と同じなら入れ替える（こちらが未割り当てなら、ほかの動作が未割り当てになる）。
// Esc で取り消し、Tab・フォーカスが外れても取り消す
import { type KeyboardEvent, useRef, useState } from "react";
import {
  type Action,
  actionLabels,
  actions,
  comboFromEvent,
  comboText,
  defaultKeys,
  KeyCombo,
  type Keys,
  loadKeys,
  sameCombo,
  saveKeys,
} from "./keys";

export function KeysSettings() {
  const [keys, setKeys] = useState(loadKeys);
  const [recording, setRecording] = useState<Action | null>(null);
  const [message, setMessage] = useState("");
  // 記録した Space の keyup で起きるクリック（キーボードからのクリックは detail が 0）で、記録を始め直さない
  const justRecorded = useRef(false);

  function change(next: Keys, msg: string) {
    saveKeys(next);
    setKeys(next);
    setMessage(msg);
  }

  function record(action: Action, e: KeyboardEvent) {
    if (e.key === "Tab") return;
    e.preventDefault();
    if (e.key === "Escape") return setRecording(null);
    const combo = comboFromEvent(e.nativeEvent);
    if (!combo) return; // 修飾キーだけなら次のキーを待つ
    const other = actions.find(
      (a) => a !== action && sameCombo(keys[a], combo),
    );
    justRecorded.current = true;
    setRecording(null);
    change(
      other
        ? { ...keys, [action]: combo, [other]: keys[action] }
        : { ...keys, [action]: combo },
      !other
        ? ""
        : keys[action]
          ? `「${actionLabels[other]}」と入れ替えました`
          : `「${actionLabels[other]}」から移しました（「${actionLabels[other]}」は未割り当てになりました）`,
    );
  }

  return (
    <>
      <ul className="keys-list">
        {actions.map((a) => (
          <li key={a} className="keys-row">
            <span>{actionLabels[a]}</span>
            <button
              type="button"
              className="btn key-btn"
              aria-label={
                recording === a
                  ? `${actionLabels[a]}に割り当てるキーを押してください。Esc で取り消し`
                  : `${actionLabels[a]}のキー（${comboText(keys[a])}）を変更`
              }
              onClick={(e) => {
                const skip = justRecorded.current && e.detail === 0;
                justRecorded.current = false;
                if (skip) return;
                setRecording(a);
                setMessage("");
              }}
              onKeyDown={(e) => {
                if (recording === a) record(a, e);
                else justRecorded.current = false;
              }}
              onBlur={() => recording === a && setRecording(null)}
            >
              {recording === a ? (
                <span className="muted">キーを押してください</span>
              ) : keys[a] ? (
                <KeyCombo combo={keys[a]} />
              ) : (
                <span className="muted">未割り当て</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="keys-message muted" aria-live="polite">
        {recording ? "Esc で取り消し" : message}
      </p>
      <button
        type="button"
        className="btn"
        onClick={() => change(defaultKeys, "初期値に戻しました")}
      >
        初期値に戻す
      </button>
    </>
  );
}
