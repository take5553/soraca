import { Navigate, Outlet, Route, Routes } from "react-router";
import { AppHeader } from "./AppHeader";
import { authClient } from "./auth";
import { DeckList } from "./DeckList";
import { DeckPage } from "./DeckPage";
import { Loading } from "./Loading";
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

  if (session.isPending)
    return (
      <main className="page">
        <Loading rows={false} />
      </main>
    );
  if (!session.data)
    return (
      <>
        <AppHeader menu={false} />
        <main className="page">
          {loginError && (
            <p className="login-error" role="alert">
              {loginError === "not_allowed"
                ? "このアカウントは登録が許可されていません。"
                : `ログインに失敗しました（${loginError}）。`}
            </p>
          )}
          <button type="button" className="btn primary" onClick={signIn}>
            GitHub でログイン
          </button>
        </main>
      </>
    );
  return (
    <Routes>
      <Route element={<PageLayout />}>
        <Route path="/" element={<DeckList />} />
        <Route path="/decks/:id" element={<DeckPage />} />
      </Route>
      <Route path="/decks/:id/study" element={<StudyPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// デッキ一覧・デッキ詳細の枠（学習画面はヘッダーなしの全画面）
function PageLayout() {
  return (
    <>
      <AppHeader />
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
