// カードの内容を見るモーダル。表・裏を全文で出し、「編集」で編集のモーダルへ移る
import { Modal, ModalFooter } from "./Modal";
import type { Card } from "./queries";

export function CardViewDialog({
  card,
  onEdit,
  onClose,
}: {
  card: Card;
  onEdit: () => void;
  onClose: () => void;
}) {
  return (
    <Modal title="カード" wide fullOnPhone onClose={onClose}>
      <dl className="card-view">
        <dt>表（問題）</dt>
        <dd>{card.front}</dd>
        <dt>裏（答え）</dt>
        <dd>{card.back}</dd>
      </dl>
      <ModalFooter>
        <button type="button" className="btn" onClick={onEdit}>
          編集
        </button>
        <button type="button" className="btn primary" onClick={onClose}>
          OK
        </button>
      </ModalFooter>
    </Modal>
  );
}
