// トップページ（/）。ログインなしで開ける。デザインは仮で、アプリ名・ひとこと・「はじめる」だけ置く
import { Link } from "react-router";

export function LandingPage() {
  return (
    <main className="landing">
      <h1>暗記カード</h1>
      <p>表と裏のカードで覚える、シンプルな暗記帳。</p>
      {/* ログインしていなければ /decks から /login へ移る */}
      <Link className="btn primary" to="/decks">
        はじめる
      </Link>
    </main>
  );
}
