// 読み込み中（行の形の仮の枠つき）と、読み込めなかったときの表示
import { TriangleExclamationPoint } from "lucide-react";

export function Loading({ rows = true }: { rows?: boolean }) {
  return (
    <>
      <p className="loading" aria-live="polite">
        読み込み中…
      </p>
      {rows && (
        <ul className="list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="list-row skeleton">
              <span />
              <span />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function LoadError({
  error,
  onRetry,
}: {
  error: Error;
  onRetry: () => void;
}) {
  return (
    <div className="load-error" role="alert">
      <TriangleExclamationPoint size={28} className="danger" />
      <p className="load-error-title">読み込みに失敗しました</p>
      <p className="count muted">
        通信の状態を確かめて、もう一度お試しください。
      </p>
      <pre className="load-error-detail">{error.message}</pre>
      <button type="button" className="btn" onClick={onRetry}>
        再読み込み
      </button>
    </div>
  );
}
