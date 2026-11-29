import { authClient } from "./auth";

// ログインに失敗すると Better Auth が ?error=… を付けてこの画面へ戻す
const loginError = new URLSearchParams(location.search).get("error");

function signIn() {
  authClient.signIn.social({
    provider: "github",
    callbackURL: "/",
    errorCallbackURL: "/",
  });
}

export function App() {
  const session = authClient.useSession();

  return (
    <main>
      <h1>暗記カード</h1>
      {session.isPending ? (
        <p>読み込んでいます…</p>
      ) : session.data ? (
        <p>
          {session.data.user.name} でログイン中{" "}
          <button type="button" onClick={() => authClient.signOut()}>
            ログアウト
          </button>
        </p>
      ) : (
        <>
          {loginError && (
            <p role="alert">
              {loginError === "not_allowed"
                ? "このアカウントは登録が許可されていません。"
                : `ログインに失敗しました（${loginError}）。`}
            </p>
          )}
          <button type="button" onClick={signIn}>
            GitHub でログイン
          </button>
        </>
      )}
    </main>
  );
}
