// ログイン画面（LoginPage.tsx）と同意画面（SignUpPage.tsx）の共通部分。ナビゲーションバーなしで、
// 中央のパネルにアプリ名（押すとトップページへ）と「α version」を出す枠と、GitHub でログインする処理
import { type ReactNode, useEffect, useState } from "react";
import { Link } from "react-router";
import { AppMark } from "./AppMark";
import { authClient } from "./auth";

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

// requestSignUp: 同意を得たので、初めての人ならユーザーを作る（なければ作らずに /signup へ戻る）。
// ログインに失敗すると Better Auth が /login?error=… へ戻す。GitHub へ移る前に失敗したら onError に渡す
export function useGitHubSignIn(onError: (message: string) => void) {
  // GitHub へ移るまでの間、ボタンにスピナーを出す
  const [pending, setPending] = useState(false);

  // GitHub の画面から「戻る」で bfcache から復元されたら、スピナーを消す
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    addEventListener("pageshow", onPageShow);
    return () => removeEventListener("pageshow", onPageShow);
  }, []);

  async function signIn(requestSignUp: boolean) {
    setPending(true);
    // 成功すると GitHub へ移るので、スピナーを消すのは失敗したときだけ
    try {
      const { error } = await authClient.signIn.social({
        provider: "github",
        callbackURL: "/decks",
        errorCallbackURL: "/login",
        requestSignUp,
      });
      if (error) throw new Error(error.message ?? error.statusText);
    } catch (e) {
      setPending(false);
      onError((e as Error).message);
    }
  }

  return { pending, signIn };
}
