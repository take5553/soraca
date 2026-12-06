// 削除の確認のモーダル。上に削除するものを示す枠、下に本文と「キャンセル」「削除する」
import { type ReactNode, useId, useState } from "react";
import { Modal, ModalFooter } from "./Modal";

export function ConfirmDeleteDialog({
  title,
  target,
  message,
  onConfirm,
  onClose,
}: {
  title: string;
  target: ReactNode;
  message: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}) {
  const messageId = useId();
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} describedBy={messageId} onClose={onClose}>
      <div className="confirm-target">{target}</div>
      <p id={messageId} className="confirm-message">
        {message}
      </p>
      <ModalFooter>
        <button type="button" className="btn" onClick={onClose}>
          キャンセル
        </button>
        <button
          type="button"
          className="btn danger"
          disabled={busy}
          // 失敗は createQueryClient（queries.ts）で知らせる。そのときは開いたままにする
          onClick={() => {
            setBusy(true);
            onConfirm().then(onClose, () => setBusy(false));
          }}
        >
          削除する
        </button>
      </ModalFooter>
    </Modal>
  );
}
