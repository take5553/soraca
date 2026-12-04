// ログイン画面（/login）。パネル（LoginPanel.tsx）に「GitHub でログイン」、区切り線の下に「ゲストで試す」を置く。
// 初めての人は、ログインした後に同意画面（/signup。SignUpPage.tsx）へ移る（App.tsx）
import { LoaderCircle, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { authClient } from "./auth";
import { LoginPanel } from "./LoginPanel";

export function LoginPage() {
  // ログインに失敗すると Better Auth が ?error=… を付けてこの画面へ戻す
  const [error, setError] = useState(() =>
    new URLSearchParams(location.search).get("error"),
  );
  const { pending, signIn } = useGitHubSignIn(setError);

  return (
    <LoginPanel>
      {error && (
        <p className="login-error" role="alert">
          {error === "signup_disabled"
            ? "このアカウントは招待されていません。"
            : `ログインに失敗しました（${error}）。`}
        </p>
      )}
      <button
        type="button"
        className="btn login-btn github-btn"
        onClick={() => {
          setError(null);
          signIn();
        }}
        disabled={pending}
        aria-busy={pending}
      >
        {pending ? <LoaderCircle className="spin" /> : <GitHubMark />}
        GitHub でログイン
      </button>
      <hr className="login-sep" />
      <div className="login-guest">
        <Link className="btn login-btn" to="/guest">
          <UserRound />
          ゲストで試す
        </Link>
        <p className="caption muted">
          ログインなしでサンプルのデッキを試せます。データはタブを閉じると消えます。
        </p>
      </div>
    </LoginPanel>
  );
}

// ログインに失敗すると Better Auth が /login?error=… へ戻す。GitHub へ移る前に失敗したら onError に渡す
function useGitHubSignIn(onError: (message: string) => void) {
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

  async function signIn() {
    setPending(true);
    // 成功すると GitHub へ移るので、スピナーを消すのは失敗したときだけ
    try {
      const { error } = await authClient.signIn.social({
        provider: "github",
        callbackURL: "/decks",
        errorCallbackURL: "/login",
      });
      if (error) throw new Error(error.message ?? error.statusText);
    } catch (e) {
      setPending(false);
      onError((e as Error).message);
    }
  }

  return { pending, signIn };
}

// GitHub のロゴ（Octicons の mark-github-16。lucide にはブランドのアイコンがない）
function GitHubMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden="true">
      <path
        fill="currentColor"
        d="M6.766 11.328c-2.063-.25-3.516-1.734-3.516-3.656 0-.781.281-1.625.75-2.188-.203-.515-.172-1.609.063-2.062.625-.078 1.468.25 1.968.703.594-.187 1.219-.281 1.985-.281.765 0 1.39.094 1.953.265.484-.437 1.344-.765 1.969-.687.218.422.25 1.515.046 2.047.5.593.766 1.39.766 2.203 0 1.922-1.453 3.375-3.547 3.64.531.344.89 1.094.89 1.954v1.625c0 .468.391.734.86.547C13.781 14.359 16 11.53 16 8.03 16 3.61 12.406 0 7.984 0 3.563 0 0 3.61 0 8.031a7.88 7.88 0 0 0 5.172 7.422c.422.156.828-.125.828-.547v-1.25c-.219.094-.5.156-.75.156-1.031 0-1.64-.562-2.078-1.609-.172-.422-.36-.672-.719-.719-.187-.015-.25-.093-.25-.187 0-.188.313-.328.625-.328.453 0 .844.281 1.25.86.313.452.64.655 1.031.655s.641-.14 1-.5c.266-.265.47-.5.657-.656"
      />
    </svg>
  );
}
