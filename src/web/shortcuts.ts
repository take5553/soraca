// PC でマウスなしに主な操作をするための部品（ADR 0012）。ページのショートカットと、開いたときのフォーカス
import { useCallback, useEffect, useRef } from "react";

// ページのショートカット（修飾キーなしの英字 1 文字。例: { n: addCard }）。割り当ては固定。
// 入力欄・メニューにフォーカスがあるとき、モーダルを開いているとき、修飾キーを押しているとき、
// 日本語入力の変換中は反応しない
export function useShortcuts(handlers: Record<string, () => void>) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey)
        return;
      if (document.querySelector("dialog[open]")) return;
      if (
        (e.target as Element).closest?.("input, textarea, select, [role=menu]")
      )
        return;
      const run = handlers[e.key.toLowerCase()];
      if (!run) return;
      e.preventDefault();
      run();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });
}

// 最初に付いた要素に 1 度だけフォーカスする ref。ページを開いたとき（データが届いて要素が出たとき）、
// 主な操作にフォーカスを置いて Enter で進めるようにする
export function useFocusOnce() {
  const done = useRef(false);
  return useCallback((el: HTMLElement | null) => {
    if (!el || done.current) return;
    done.current = true;
    el.focus();
  }, []);
}

// 最後に開いたデッキ。デッキ一覧に戻ったら、その行にフォーカスを置く（ページを開いている間だけ覚える）
export const lastDeck = { id: "" };
