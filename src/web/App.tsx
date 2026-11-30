import { Navigate, Outlet, Route, Routes } from "react-router";
import { AppHeader } from "./AppHeader";
import { authClient } from "./auth";
import { DeckList } from "./DeckList";
import { DeckPage } from "./DeckPage";
import { Loading } from "./Loading";
import { LoginPage } from "./LoginPage";
import { StudyPage } from "./StudyPage";
import { UnsentProvider } from "./Unsent";

export function App() {
  const session = authClient.useSession();

  if (session.isPending)
    return (
      <main className="page">
        <Loading rows={false} />
      </main>
    );
  // ログインしていなければどのパスも /login へ、ログイン済みなら /login は一覧へ
  if (!session.data)
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  return (
    <UnsentProvider userId={session.data.user.id}>
      <Routes>
        <Route element={<PageLayout />}>
          <Route path="/" element={<DeckList />} />
          <Route path="/decks/:id" element={<DeckPage />} />
        </Route>
        <Route path="/decks/:id/study" element={<StudyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </UnsentProvider>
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
