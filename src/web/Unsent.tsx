// 未送信の状態（未暗記・苦手・暗記済み）の切り替え（docs/adr/0007）。件数の表示・一覧のモーダル（再送信・破棄）・
// ページを離れるときの確認。起動したときに前回の未送信が残っていれば一覧を開く
import {
  type MutationState,
  onlineManager,
  useIsRestoring,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { CloudAlert } from "lucide-react";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useIsGuest } from "./guest";
import { Modal, ModalFooter } from "./Modal";
import { findStatus, type StatusVars, statusKey } from "./queries";

const statusActions: Record<StatusVars["status"], string> = {
  unlearned: "未暗記に戻す",
  weak: "苦手にする",
  learned: "暗記済みにする",
};

type Unsent = {
  id: number;
  state: MutationState<void, Error, StatusVars>;
};

// 送信中（送り直し中・順番待ち・オフラインで待機中を含む）と、送れなかったもの
function useUnsent(): Unsent[] {
  return useMutationState({
    filters: {
      mutationKey: statusKey,
      predicate: (m) =>
        m.state.status === "pending" || m.state.status === "error",
    },
    select: (m) => ({
      id: m.mutationId,
      state: m.state as Unsent["state"],
    }),
  });
}

const OpenUnsent = createContext(() => {});

// ログイン中だけ置く（App.tsx）
export function UnsentProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const unsent = useUnsent();
  const restoring = useIsRestoring();
  const [open, setOpen] = useState(false);
  const launched = useRef(false);
  const hasUnsent = unsent.length > 0;

  // 起動して前回の未送信を復元したら、別のユーザーのものは捨て、送信中だったものを送り直す。
  // 残っていれば一覧を開く
  useEffect(() => {
    if (restoring || launched.current) return;
    launched.current = true;
    for (const m of findStatus(queryClient))
      if (m.state.variables?.userId !== userId)
        queryClient.getMutationCache().remove(m);
    if (findStatus(queryClient).length) setOpen(true);
    for (const m of findStatus(queryClient, "pending"))
      m.continue().catch(() => {});
  }, [restoring, userId, queryClient]);

  // 未送信があればページを離れる前にブラウザの確認を出す。確認の文言はブラウザが決めるので、
  // 留まったときにすぐ選べるよう一覧を開いておく
  useEffect(() => {
    if (!hasUnsent) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsent]);

  return (
    <OpenUnsent value={() => setOpen(true)}>
      {children}
      {open && <UnsentDialog onClose={() => setOpen(false)} />}
    </OpenUnsent>
  );
}

// 送り直しがこの回数までなら件数を出さない（通信が良ければすぐ送れるので、毎回出すと煩わしい）
const QUIET_RETRIES = 3;

// 「未送信 N 件」（狭い画面ではアイコンと件数だけ）。押すと一覧を開く。送れなかったもの・
// 送り直しが 3 回を超えたもの・オフラインで待っているものがあるときだけ出す
export function UnsentButton() {
  const guest = useIsGuest();
  const unsent = useUnsent();
  const online = useSyncExternalStore(onlineManager.subscribe, () =>
    onlineManager.isOnline(),
  );
  const open = useContext(OpenUnsent);
  const count = unsent.length;
  const noticeable = unsent.some(
    ({ state }) =>
      state.status === "error" || state.failureCount > QUIET_RETRIES || !online,
  );
  // ゲストには未送信がない（前にログインしていたユーザーの未送信も見せない）
  if (guest || !noticeable) return null;
  return (
    <button
      type="button"
      className="unsent-btn"
      aria-label={`未送信 ${count} 件`}
      onClick={open}
    >
      <CloudAlert />
      <span className="wide-only">未送信</span>
      {count}
      <span className="wide-only">件</span>
    </button>
  );
}

function UnsentDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const unsent = useUnsent();
  const { mutate } = useMutation<void, Error, StatusVars>({
    mutationKey: statusKey,
  });
  const failed = unsent.filter((u) => u.state.status === "error");

  // 送り直す（同じカードの未送信は queries.ts の onMutate が新しい切り替えで置き換える）
  const resend = (items: Unsent[]) => {
    for (const u of items) if (u.state.variables) mutate(u.state.variables);
  };

  // 捨てて、画面をサーバーの状態に合わせる
  const discard = (items: Unsent[]) => {
    const ids = new Set(items.map((u) => u.id));
    for (const m of findStatus(queryClient, "error"))
      if (ids.has(m.mutationId)) queryClient.getMutationCache().remove(m);
    queryClient.invalidateQueries();
  };

  return (
    <Modal
      title="未送信の変更"
      subtitle="暗記済みの切り替えのうち、サーバーにまだ保存できていないものです。"
      wide
      onClose={onClose}
    >
      {unsent.length ? (
        <ul className="unsent-list">
          {unsent.map((u) => (
            <UnsentRow
              key={u.id}
              item={u}
              onResend={() => resend([u])}
              onDiscard={() => discard([u])}
            />
          ))}
        </ul>
      ) : (
        <p className="count muted">未送信の変更はありません。</p>
      )}
      <ModalFooter>
        {failed.length > 1 && (
          <>
            <button
              type="button"
              className="btn danger"
              onClick={() => discard(failed)}
            >
              すべて破棄
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => resend(failed)}
            >
              すべて再送信
            </button>
          </>
        )}
        <button type="button" className="btn primary" onClick={onClose}>
          閉じる
        </button>
      </ModalFooter>
    </Modal>
  );
}

function UnsentRow({
  item: { state },
  onResend,
  onDiscard,
}: {
  item: Unsent;
  onResend: () => void;
  onDiscard: () => void;
}) {
  const v = state.variables;
  if (!v) return null;
  const status =
    state.status === "error"
      ? `送信できませんでした（${state.error?.message}）`
      : state.failureCount > 0
        ? `送り直しています（${state.failureCount} / 10 回）`
        : "送信中";
  return (
    <li className="unsent-row">
      <div className="unsent-text">
        <div className="line">{v.front.replace(/\r?\n/g, " ")}</div>
        <div className="caption muted line">
          {v.deckName}・{statusActions[v.status]}
        </div>
        <div
          className={`caption ${state.status === "error" ? "danger" : "muted"}`}
        >
          {status}
        </div>
      </div>
      {state.status === "error" && (
        <div className="unsent-actions">
          <button type="button" className="btn danger" onClick={onDiscard}>
            破棄
          </button>
          <button type="button" className="btn" onClick={onResend}>
            再送信
          </button>
        </div>
      )}
    </li>
  );
}
