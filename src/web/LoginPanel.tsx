// ログイン画面（LoginPage.tsx）と同意画面（SignUpPage.tsx）の共通の枠。ナビゲーションバーなしで、
// 中央のパネルにアプリ名（押すとトップページへ）と「α version」を出す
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
          {/* ごく限られた人だけに使ってもらっている段階。招待制で広く募るときに β にする */}
          <p className="caption muted">α version</p>
        </div>
        {children}
      </div>
    </main>
  );
}
