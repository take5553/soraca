// カードの追加・編集のモーダル。card を渡すと編集。
// キーボードだけで使えるように、Tab は表と裏の入力欄の間だけを行き来し、連続作成は ⌘/Ctrl + Shift + Space で切り替える
import { Check } from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  useId,
  useRef,
  useState,
} from "react";
import { cardInput, cardTextMax } from "../shared/schema";
import { FieldLabel } from "./FieldLabel";
import { comboFromEvent, KeyCombo, mod, sameCombo } from "./keys";
import { Modal, ModalFooter, submitOnModEnter } from "./Modal";
import { type Card, useAddCard, useUpdateCard } from "./queries";

// 「連続作成」のスイッチ（ページを開いている間だけ覚える）
let keepAdding = false;
// 連続作成の切り替え。入力欄の中でも効くように ⌘/Ctrl つき（学習画面の「暗記済みを切り替え」の初期値と同じ）
const keepKey = mod(" ", true);

export function CardDialog({
  deckId,
  card,
  onClose,
}: {
  deckId: string;
  card?: Card;
  onClose: () => void;
}) {
  const add = useAddCard(deckId);
  const update = useUpdateCard();
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [keep, setKeep] = useState(keepAdding);
  const [added, setAdded] = useState(0);
  const frontRef = useRef<HTMLTextAreaElement>(null);
  const backRef = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = cardInput.safeParse({ front, back });
    if (!input.success) return;
    try {
      if (card) {
        await update.mutateAsync({ id: card.id, ...input.data });
        return onClose();
      }
      keepAdding = keep;
      await add.mutateAsync(input.data);
    } catch {
      return; // 失敗は main.tsx で知らせる。入力を残したまま開いておく
    }
    if (!keep) return onClose();
    // 連続作成: 閉じずに入力欄を空にする
    setAdded(added + 1);
    setFront("");
    setBack("");
    frontRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    submitOnModEnter(e);
    if (e.nativeEvent.isComposing) return;
    const combo = comboFromEvent(e.nativeEvent);
    if (!card && combo && sameCombo(combo, keepKey)) {
      e.preventDefault();
      setKeep(!keep);
      return;
    }
    // Tab・Shift + Tab は表と裏の間を行き来する（ボタン・スイッチには移らない。
    // 確定・閉じる・連続作成はキーで操作する）
    if (e.key !== "Tab" || e.ctrlKey || e.metaKey || e.altKey) return;
    const other =
      e.target === frontRef.current
        ? backRef.current
        : e.target === backRef.current
          ? frontRef.current
          : null;
    if (!other) return;
    e.preventDefault();
    other.focus();
  }

  return (
    <Modal
      title={card ? "カードを編集" : "カードを追加"}
      aside={
        !card && (
          <p className="added count" aria-live="polite">
            {added > 0 && (
              <>
                <Check />
                {added} 枚追加しました
              </>
            )}
          </p>
        )
      }
      wide
      fullOnPhone
      onClose={onClose}
    >
      <form onSubmit={submit} onKeyDown={onKeyDown}>
        <div className="field">
          <FieldLabel
            htmlFor={`${id}-front`}
            label="表（問題）"
            value={front}
            max={cardTextMax}
          />
          <textarea
            id={`${id}-front`}
            ref={frontRef}
            required
            maxLength={cardTextMax}
            aria-describedby={`${id}-front-count`}
            rows={3}
            value={front}
            onChange={(e) => setFront(e.target.value)}
          />
        </div>
        <div className="field">
          <FieldLabel
            htmlFor={`${id}-back`}
            label="裏（答え）"
            value={back}
            max={cardTextMax}
          />
          <textarea
            id={`${id}-back`}
            ref={backRef}
            required
            maxLength={cardTextMax}
            aria-describedby={`${id}-back-count`}
            rows={3}
            value={back}
            onChange={(e) => setBack(e.target.value)}
          />
        </div>
        {!card && (
          <label className="switch-field">
            <input
              type="checkbox"
              role="switch"
              className="switch"
              checked={keep}
              aria-checked={keep}
              onChange={(e) => setKeep(e.target.checked)}
            />
            <span>
              <span className="switch-label">
                連続作成
                <span className="wide-only">
                  <KeyCombo combo={keepKey} />
                </span>
              </span>
              <span className="caption muted">
                追加したあとも閉じずに、続けて入力できます
              </span>
            </span>
          </label>
        )}
        <ModalFooter hint={card ? "で保存" : "で追加"}>
          <button type="button" className="btn" onClick={onClose}>
            閉じる
          </button>
          <button
            type="submit"
            className="btn primary"
            disabled={add.isPending || update.isPending}
          >
            {card ? "保存" : "追加"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
