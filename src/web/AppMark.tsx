// アプリのアイコン（favicon と同じ public/favicon.svg）。アプリ名の左に添える飾りなので alt は空にする
export function AppMark({ size }: { size: number }) {
  return (
    <img
      className="app-mark"
      src="/favicon.svg"
      width={size}
      height={size}
      alt=""
    />
  );
}
