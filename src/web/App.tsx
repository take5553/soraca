import { Navigate, Route, Routes } from "react-router";
import { authClient } from "./auth";
import { DeckList } from "./DeckList";
import { DeckPage } from "./DeckPage";
import { StudyPage } from "./StudyPage";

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
      {session.isPending ? (
        <p className="empty">読み込んでいます…</p>
      ) : session.data ? (
        <Routes>
          <Route path="/" element={<DeckList />} />
          <Route path="/decks/:id" element={<DeckPage />} />
          <Route path="/decks/:id/study" element={<StudyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        <>
          <header>
            <h1>暗記カード</h1>
          </header>
          {loginError && (
            <p role="alert">
              {loginError === "not_allowed"
                ? "このアカウントは登録が許可されていません。"
                : `ログインに失敗しました（${loginError}）。`}
            </p>
          )}
          <button type="button" className="btn primary" onClick={signIn}>
            GitHub でログイン
          </button>
        </>
      )}
    </main>
  );
}
