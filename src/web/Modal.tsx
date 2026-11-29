// モーダル（<dialog> の showModal）。表示している間だけ描画し、Esc・「閉じる」で onClose を呼ぶ
import { type ReactNode, useEffect, useRef } from "react";

export function Modal({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // 閉じるときは要素ごと消す（close() を呼ぶと close イベントが後から届き、開き直した直後に閉じてしまう）
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose}>
      {children}
    </dialog>
  );
}

// Ctrl/⌘ + Enter でフォームを送信する（フォームの onKeyDown に渡す）
export function submitOnModEnter(e: React.KeyboardEvent<HTMLFormElement>) {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }
}
