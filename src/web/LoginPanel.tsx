// ログイン画面（LoginPage.tsx）と同意画面（SignUpPage.tsx）の共通の枠。ナビゲーションバーなしで、
// 中央のパネルにアプリ名（押すとトップページへ）と「β version」を出す
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AppMark } from "./AppMark";

export function LoginPanel({
  wide = false,
  children,
}: {
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="login">
      <div className={wide ? "login-panel wide" : "login-panel"}>
        <div className="login-heading">
          <h1 className="login-title">
            <Link className="title-link" to="/">
              <AppMark size={32} />
              Soraca
            </Link>
          </h1>
          {/* 誰でも登録できるが、まだ開発中の段階（ADR 0020）。正式リリースで外す */}
          <p className="caption muted">β version</p>
        </div>
        {children}
      </div>
    </main>
  );
}
