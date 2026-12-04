// ログイン画面（/login）。ナビゲーションバーなしで、中央のパネルにアプリ名（押すとトップページへ）と「GitHub でログイン」、
// 区切り線の下に「ゲストで試す」を置く。初めての人は GitHub から戻ってきたら同意画面（SignUpConsent.tsx）を出す
import { LoaderCircle, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { AppMark } from "./AppMark";
import { authClient } from "./auth";
import { SignUpConsent } from "./SignUpConsent";

export function LoginPage() {
  // ログインに失敗すると Better Auth が ?error=… を付けてこの画面へ戻す
  const [error, setError] = useState(() =>
    new URLSearchParams(location.search).get("error"),
  );
  // GitHub へ移るまでの間、ボタンにスピナーを出す
  const [pending, setPending] = useState(false);
  const navigate = useNavigate();

  // GitHub の画面から「戻る」で bfcache から復元されたら、スピナーを消す
  useEffect(() => {
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    addEventListener("pageshow", onPageShow);
    return () => removeEventListener("pageshow", onPageShow);
  }, []);

  // requestSignUp: 同意を得たので、初めての人ならユーザーを作る（なければ作らずに signup_disabled で戻る）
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
      setError((e as Error).message);
    }
  }

  // 同意しなければ ?error=… を消して、ふつうのログイン画面に戻す
  function decline() {
    setError(null);
    navigate("/login", { replace: true });
  }

  if (error === "signup_disabled")
    return (
      <main className="login">
        <div className="login-panel wide">
          <h1 className="login-title">
            <Link className="title-link" to="/">
              <AppMark size={32} />
              Soraca
            </Link>
          </h1>
          <SignUpConsent
            pending={pending}
            onAgree={() => signIn(true)}
            onDecline={decline}
          />
        </div>
      </main>
    );

  return (
    <main className="login">
      <div className="login-panel">
        <h1 className="login-title">
          <Link className="title-link" to="/">
            <AppMark size={32} />
            Soraca
          </Link>
        </h1>
        {error && (
          <p className="login-error" role="alert">
            {error === "not_allowed"
              ? "このアカウントは登録が許可されていません。"
              : `ログインに失敗しました（${error}）。`}
          </p>
        )}
        <button
          type="button"
          className="btn login-btn github-btn"
          onClick={() => {
            setError(null);
            signIn(false);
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
      </div>
    </main>
  );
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
