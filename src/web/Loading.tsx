// 読み込み中、または読み込めなかったときの表示
export function Loading({ error }: { error?: Error | null }) {
  return error ? (
    <p className="empty" role="alert">
      読み込めませんでした: {error.message}
    </p>
  ) : (
    <p className="empty">読み込んでいます…</p>
  );
}
