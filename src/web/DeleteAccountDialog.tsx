// アカウント削除の確認のモーダル（ADR 0014）。削除するとセッションが消え、App.tsx が /login へ移す。
// ログインから時間がたったセッションではサーバーが断るので、ログインし直してもらう
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { authClient } from "./auth";
import { Modal, ModalFooter } from "./Modal";

export function DeleteAccountDialog({
  email,
  onClose,
}: {
  email: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const messageId = useId();
  const [busy, setBusy] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);

  async function onDelete() {
    setBusy(true);
    try {
      const { error } = await authClient.deleteUser();
      if (error?.code === "SESSION_EXPIRED") setNeedsLogin(true);
      else if (error) throw new Error(error.message ?? error.statusText);
      // 未送信は送り先がなくなったので捨てる
      else queryClient.getMutationCache().clear();
    } catch (e) {
      alert(`削除できませんでした: ${(e as Error).message}`);
    }
    setBusy(false);
  }

  // GitHub でログインし直すと新しいセッションになる（GitHub は許可済みなので、すぐに戻る）。
  // 成功すると GitHub へ移るので、押せるように戻すのは失敗したときだけ
  async function onLogin() {
    setBusy(true);
    try {
      const { error } = await authClient.signIn.social({
        provider: "github",
        callbackURL: "/decks",
        errorCallbackURL: "/login",
      });
      if (error) throw new Error(error.message ?? error.statusText);
    } catch (e) {
      setBusy(false);
      alert(`ログインできませんでした: ${(e as Error).message}`);
    }
  }

  return (
    <Modal
      title="アカウントを削除しますか？"
      describedBy={messageId}
      onClose={onClose}
    >
      <div className="confirm-target">
        <span className="confirm-name">{email}</span>
      </div>
      <p id={messageId} className="confirm-message">
        {needsLogin
          ? "安全のため、ログインしてから 1 日以上たっていると削除できません。ログインし直してから、もう一度削除してください。"
          : "アカウントと、すべてのデッキ・カードが削除されます。この操作は取り消せません。残したいデータは、先に「バックアップを保存（JSON）」で保存してください。"}
      </p>
      <ModalFooter>
        <button type="button" className="btn" onClick={onClose}>
          キャンセル
        </button>
        {needsLogin ? (
          <button
            type="button"
            className="btn primary"
            disabled={busy}
            onClick={onLogin}
          >
            ログインし直す
          </button>
        ) : (
          <button
            type="button"
            className="btn danger"
            disabled={busy}
            onClick={onDelete}
          >
            削除する
          </button>
        )}
      </ModalFooter>
    </Modal>
  );
}
