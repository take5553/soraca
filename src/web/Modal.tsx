// モーダル（<dialog> の showModal）。表示している間だけ描画し、Esc・「閉じる」で onClose を呼ぶ
import { type ReactNode, useEffect, useId, useRef } from "react";
import { KeyCombo, mod } from "./keys";

export function Modal({
  title,
  aside,
  subtitle,
  wide = false,
  fullOnPhone = false,
  describedBy,
  onClose,
  children,
}: {
  title: string;
  aside?: ReactNode; // 見出しの行の右
  subtitle?: string; // 見出しの下
  wide?: boolean; // 入力の多いもの（最大 560px）。ほかは 440px
  fullOnPhone?: boolean; // スマホの幅では全画面にする（長い文を書くもの）
  describedBy?: string; // 渡すと確認のダイアログ（alertdialog）にする
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const opener = useRef<Element | null>(null);
  // 閉じるときは要素ごと消す（close() を呼ぶと close イベントが後から届き、開き直した直後に閉じてしまう）。
  // 要素ごと消すとブラウザがフォーカスを戻さないので、開く前にフォーカスのあった要素へ戻す（残っていれば）。
  // 開発時の StrictMode で effect が 2 回動いても、最初に覚えた要素を使う
  useEffect(() => {
    opener.current ??= document.activeElement;
    if (!ref.current?.open) ref.current?.showModal();
    return () => {
      const el = opener.current;
      if (el instanceof HTMLElement && el.isConnected) el.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`modal${wide ? " wide" : ""}${fullOnPhone ? " full-on-phone" : ""}`}
      role={describedBy ? "alertdialog" : undefined}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      onClose={onClose}
    >
      <div className="modal-head">
        <div className="modal-title">
          <h2 id={titleId}>{title}</h2>
          {aside}
        </div>
        {subtitle && <p className="modal-subtitle">{subtitle}</p>}
      </div>
      {children}
    </dialog>
  );
}

// モーダルの下部。左に Ctrl/⌘ + Enter の案内（hint を渡したとき）、右にボタン
export function ModalFooter({
  hint,
  children,
}: {
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="modal-foot">
      {hint && (
        <span className="mod-enter wide-only">
          <KeyCombo combo={mod("Enter")} />
          {hint}
        </span>
      )}
      {children}
    </div>
  );
}

// Ctrl/⌘ + Enter でフォームを送信する（フォームの onKeyDown に渡す）
export function submitOnModEnter(e: React.KeyboardEvent<HTMLFormElement>) {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    e.currentTarget.requestSubmit();
  }
}
