import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useNavigate } from "react-router";
import { AppHeader } from "./AppHeader";
import { authClient } from "./auth";
import { DeckList } from "./DeckList";
import { DeckPage } from "./DeckPage";
import { endGuest, startGuest, useIsGuest } from "./guest";
import { LandingPage } from "./LandingPage";
import { Loading } from "./Loading";
import { LoginPage } from "./LoginPage";
import { SettingsPage } from "./SettingsPage";
import { SignUpPage } from "./SignUpPage";
import { StudyPage } from "./StudyPage";
import { UnsentProvider } from "./Unsent";

// トップ（LP）とログイン・同意画面はログインなしで開ける。それ以外はログインかゲスト（guest.ts）が要る
export function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<LoggedOutOnly />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/guest" element={<StartGuest />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<PageLayout />}>
          <Route path="/decks" element={<DeckList />} />
          <Route path="/decks/:id" element={<DeckPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="/decks/:id/study" element={<StudyPage />} />
        <Route path="*" element={<Navigate to="/decks" replace />} />
      </Route>
    </Routes>
  );
}

// ログインしていなければ、ゲストならそのまま、そうでなければ /login へ移す。
// ログインしていればゲストを終える（ゲストのまま別のタブでログインしたときなど）
function RequireAuth() {
  const session = authClient.useSession();
  const guest = useIsGuest();
  const loggedIn = !!session.data;
  useEffect(() => {
    if (loggedIn && guest) endGuest();
  }, [loggedIn, guest]);
  if (session.isPending) return <SessionLoading />;
  if (!session.data)
    return guest ? <Outlet /> : <Navigate to="/login" replace />;
  if (guest) return <SessionLoading />;
  return (
    <UnsentProvider userId={session.data.user.id}>
      <Outlet />
    </UnsentProvider>
  );
}

// ログイン済みならデッキ一覧へ移す
function LoggedOutOnly() {
  const session = authClient.useSession();
  if (session.isPending) return <SessionLoading />;
  if (session.data) return <Navigate to="/decks" replace />;
  return <Outlet />;
}

// ゲストを始めてデッキ一覧へ（ログイン中は LoggedOutOnly が /decks へ移すので来ない）。
// 前のゲストのキャッシュが一瞬出ないよう消しておく
function StartGuest() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    queryClient.removeQueries({ queryKey: ["guest"] });
    startGuest();
    navigate("/decks", { replace: true });
  }, [navigate, queryClient]);
  return <SessionLoading />;
}

function SessionLoading() {
  return (
    <main className="page">
      <Loading rows={false} />
    </main>
  );
}

// デッキ一覧・デッキ詳細・設定の枠（学習画面はヘッダーなしの全画面）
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
