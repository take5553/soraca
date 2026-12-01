// 学習画面のキー操作を変えるモーダル。ボタンを押してから押したキー（Ctrl・Alt・Shift・⌘ との組み合わせ）を
// 割り当て、すぐ保存する。ほかの動作と同じなら入れ替える。Esc で取り消し、Tab・フォーカスが外れても取り消す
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
import { Modal, ModalFooter } from "./Modal";

export function KeysDialog({ onClose }: { onClose: () => void }) {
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
    // Esc はモーダルを閉じずに記録だけ取り消す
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
      other ? `「${actionLabels[other]}」と入れ替えました` : "",
    );
  }

  return (
    <Modal title="キー操作" subtitle="学習画面で使うキー" onClose={onClose}>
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
              ) : (
                <KeyCombo combo={keys[a]} />
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="keys-message muted" aria-live="polite">
        {recording ? "Esc で取り消し" : message}
      </p>
      <ModalFooter>
        <button
          type="button"
          className="btn reset-btn"
          onClick={() => change(defaultKeys, "初期値に戻しました")}
        >
          初期値に戻す
        </button>
        <button type="button" className="btn" onClick={onClose}>
          閉じる
        </button>
      </ModalFooter>
    </Modal>
  );
}
