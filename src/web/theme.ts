// カラーテーマ（システムに合わせる・ライト・ダーク）。端末ごとに localStorage に保存する。
// 画面には <html data-theme> で伝え、色は style.css が color-scheme で切り替える。
// 読み込み直後のちらつきを防ぐため、最初の反映は index.html の中のスクリプトが行う（キーをそろえる）
import { useState } from "react";

export type Theme = "system" | "light" | "dark";

const KEY = "soraca:theme";

function load(): Theme {
  const saved = localStorage.getItem(KEY);
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function useTheme() {
  const [theme, setTheme] = useState(load);
  function change(next: Theme) {
    if (next === "system") {
      localStorage.removeItem(KEY);
      delete document.documentElement.dataset.theme;
    } else {
      localStorage.setItem(KEY, next);
      document.documentElement.dataset.theme = next;
    }
    setTheme(next);
  }
  return [theme, change] as const;
}
