import { Navigate, Outlet, Route, Routes } from "react-router";
import { AppHeader } from "./AppHeader";
import { authClient } from "./auth";
import { DeckList } from "./DeckList";
import { DeckPage } from "./DeckPage";
import { LandingPage } from "./LandingPage";
import { Loading } from "./Loading";
import { LoginPage } from "./LoginPage";
import { StudyPage } from "./StudyPage";
import { UnsentProvider } from "./Unsent";

// トップ（LP）とログインはログインなしで開ける。それ以外はログインが要る
export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<PageLayout />}>
          <Route path="/decks" element={<DeckList />} />
          <Route path="/decks/:id" element={<DeckPage />} />
        </Route>
        <Route path="/decks/:id/study" element={<StudyPage />} />
        <Route path="*" element={<Navigate to="/decks" replace />} />
      </Route>
    </Routes>
  );
}

// ログインしていなければ /login へ移す
function RequireAuth() {
  const session = authClient.useSession();
  if (session.isPending) return <SessionLoading />;
  if (!session.data) return <Navigate to="/login" replace />;
  return (
    <UnsentProvider userId={session.data.user.id}>
      <Outlet />
    </UnsentProvider>
  );
}

// ログイン済みならデッキ一覧へ移す
function GuestOnly() {
  const session = authClient.useSession();
  if (session.isPending) return <SessionLoading />;
  if (session.data) return <Navigate to="/decks" replace />;
  return <Outlet />;
}

function SessionLoading() {
  return (
    <main className="page">
      <Loading rows={false} />
    </main>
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
