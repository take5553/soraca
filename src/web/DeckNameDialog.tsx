// デッキを作る・名前を変えるのモーダル。deck を渡すと名前の変更
import { type FormEvent, useId, useState } from "react";
import { useNavigate } from "react-router";
import { deckInput, deckNameMax } from "../shared/schema";
import { FieldLabel } from "./FieldLabel";
import { Modal, ModalFooter } from "./Modal";
import { useCreateDeck, useRenameDeck } from "./queries";

export function DeckNameDialog({
  deck,
  onClose,
}: {
  deck?: { id: string; name: string };
  onClose: () => void;
}) {
  const create = useCreateDeck();
  const rename = useRenameDeck();
  const navigate = useNavigate();
  const [name, setName] = useState(deck?.name ?? "");
  const inputId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = deckInput.safeParse({ name });
    if (!input.success) return;
    try {
      if (deck) {
        await rename.mutateAsync({ id: deck.id, name: input.data.name });
        onClose();
      } else {
        const created = await create.mutateAsync(input.data.name);
        navigate(`/decks/${created.id}`);
      }
    } catch {
      // 失敗は main.tsx で知らせる。入力を残したまま開いておく
    }
  }

  return (
    <Modal title={deck ? "名前を変える" : "デッキを作る"} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="field">
          <FieldLabel
            htmlFor={inputId}
            label="デッキ名"
            value={name}
            max={deckNameMax}
          />
          <input
            id={inputId}
            type="text"
            required
            maxLength={deckNameMax}
            aria-describedby={`${inputId}-count`}
            autoComplete="off"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          {!deck && (
            <p className="caption muted">
              作ると、そのデッキの画面に移ります。
            </p>
          )}
        </div>
        <ModalFooter>
          <button type="button" className="btn" onClick={onClose}>
            閉じる
          </button>
          <button
            type="submit"
            className="btn primary"
            disabled={create.isPending || rename.isPending}
          >
            {deck ? "保存" : "作る"}
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
