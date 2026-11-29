// カードの追加・編集のモーダル。card を渡すと編集
import { type FormEvent, useRef, useState } from "react";
import { cardInput } from "../shared/schema";
import { Modal, submitOnModEnter } from "./Modal";
import { type Card, useAddCard, useUpdateCard } from "./queries";

// 「連続作成」のチェック（ページを開いている間だけ覚える）
let keepAdding = false;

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

  return (
    <Modal onClose={onClose}>
      <form onSubmit={submit} onKeyDown={submitOnModEnter}>
        <h2>{card ? "カードを編集" : "カードを追加"}</h2>
        <label>
          表（問題）
          <textarea
            ref={frontRef}
            required
            rows={6}
            value={front}
            onChange={(e) => setFront(e.target.value)}
          />
        </label>
        <label>
          裏（答え）
          <textarea
            required
            rows={6}
            value={back}
            onChange={(e) => setBack(e.target.value)}
          />
        </label>
        {!card && (
          <label className="keep">
            <input
              type="checkbox"
              checked={keep}
              onChange={(e) => setKeep(e.target.checked)}
            />{" "}
            連続作成
          </label>
        )}
        <p className="muted small">{added > 0 && `${added}枚 追加しました`}</p>
        <div className="row">
          <span className="muted small grow">Ctrl/⌘ + Enter で確定</span>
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
        </div>
      </form>
    </Modal>
  );
}
