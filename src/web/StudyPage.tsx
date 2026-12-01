// 学習（/decks/:id/study）。表 → 裏 → 次の表 … → 「終了！」と進む
import { ArrowLeft, Check, ChevronLeft, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { isNotFound } from "./api";
import { CardDialog } from "./CardDialog";
import { actionFor, KeyCombo, loadKeys } from "./keys";
import { LoadError, Loading } from "./Loading";
import { useDeck, useSetLearned } from "./queries";
import { loadPrefs, studyQueue } from "./study";
import { UnsentButton } from "./Unsent";

export function StudyPage() {
  const { id = "" } = useParams();
  const deck = useDeck(id);
  const setLearned = useSetLearned();
  const navigate = useNavigate();
  // 出題する順のカード ID。画面を開いたときに 1 度だけ作る
  const [queue, setQueue] = useState<string[] | null>(null);
  // i: 何枚目か（全部の枚数と同じなら「終了！」）、revealed: 裏を表示中
  const [pos, setPos] = useState({ i: 0, revealed: false });
  const [editing, setEditing] = useState(false);
  // キー操作の割り当て（KeysDialog.tsx で変える）
  const [keys] = useState(loadKeys);

  if (deck.data && !queue) setQueue(studyQueue(deck.data.cards, loadPrefs()));

  // 学習中に削除されたカードは飛ばす（編集・暗記済みの切り替えは今のデータで描く）
  const cards = new Map(deck.data?.cards.map((c) => [c.id, c]));
  const ids = queue?.filter((cardId) => cards.has(cardId)) ?? [];
  const n = ids.length;
  const i = Math.min(pos.i, n);
  const revealed = pos.revealed && i < n;
  const done = i >= n;
  const card = done ? undefined : cards.get(ids[i]);
  const deckPath = `/decks/${id}`;

  // 進む（状態は変えない）。「終了！」から進むとデッキに戻る
  function forward() {
    if (done) return navigate(deckPath);
    setPos(revealed ? { i: i + 1, revealed: false } : { i, revealed: true });
  }

  // 進んだ道を逆にたどる: 「終了！」→ 最後のカードの裏 → 表 → 前のカードの裏 …
  function backward() {
    if (done) setPos({ i: n - 1, revealed: true });
    else if (revealed) setPos({ i, revealed: false });
    else if (i > 0) setPos({ i: i - 1, revealed: true });
  }

  function toggleLearned() {
    if (card && deck.data) setLearned(deck.data, card, !card.learned);
  }

  // キー操作（初期値は Enter = 進む、← = 戻る、Space = 暗記済みの切り替え。keys.tsx）。
  // 読み込み中・モーダル（編集・未送信の一覧）を開いている間・入力欄にフォーカスがあるときは効かない
  useEffect(() => {
    if (!n) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if ((e.target as Element).closest?.("input, textarea, select")) return;
      const action = actionFor(keys, e);
      if (!action) return;
      e.preventDefault();
      ({ forward, backward, toggleLearned })[action]();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  if (isNotFound(deck.error)) return <Navigate to="/decks" replace />;
  if (!deck.data || !queue)
    return (
      <main className="page">
        {deck.error && !deck.isFetching ? (
          <LoadError error={deck.error} onRetry={() => deck.refetch()} />
        ) : (
          <Loading rows={false} />
        )}
      </main>
    );
  if (!n) return <Navigate to={deckPath} replace />;

  // 進み具合は表・裏の 1 面ごと（全部で 2N 面、「終了！」で 100%）
  const pct = Math.round(((2 * i + (revealed ? 1 : 0)) / (2 * n)) * 100);
  const verb = done ? "終了" : revealed ? "次へ" : "答えを表示";
  const progressText = done
    ? `終了、${pct}%`
    : `${n}枚中${i + 1}枚目の${revealed ? "裏" : "表"}、${pct}%`;

  return (
    <main className="study">
      <header className="study-bar">
        <Link className="back" to={deckPath} aria-label="中断してデッキに戻る">
          <ArrowLeft size={20} />
          <span className="wide-only">中断してデッキに戻る</span>
        </Link>
        <span className="title">{deck.data.name}</span>
        {/* 割合は進行バーの aria-valuetext で読むので、画面の数字は読ませない */}
        <span className="pos">
          <UnsentButton />
          <span className="pct" aria-hidden="true">
            {pct}%
          </span>
          <span>
            {Math.min(i + 1, n)} / {n}
          </span>
        </span>
      </header>
      {/* 進行バーは全幅（割合は上部の右に出す） */}
      <div
        className="progress-bar"
        role="progressbar"
        aria-label="学習の進み具合"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={progressText}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      <p className="hint">
        <span className="wide-only">
          クリックで{verb} <KeyCombo combo={keys.forward} />
        </span>
        <span className="narrow-only">タップで{verb}</span>
      </p>
      {/* カードの領域だけをスクロールさせる。編集ボタンはスクロールの外に重ねる */}
      <div className="face-area">
        {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: キー操作は document で受ける */}
        <div className="face" onClick={forward}>
          <div className="face-text" aria-live="polite">
            {card ? (revealed ? card.back : card.front) : "終了！"}
          </div>
        </div>
        {card && (
          <button
            type="button"
            className="icon-btn edit-btn"
            aria-label="このカードを編集"
            onClick={() => setEditing(true)}
          >
            <Pencil size={20} />
          </button>
        )}
      </div>
      <div className="study-actions">
        <button
          type="button"
          className="pill"
          onClick={backward}
          disabled={i === 0 && !revealed}
        >
          <ChevronLeft />
          戻る
          <span className="wide-only">
            <KeyCombo combo={keys.backward} />
          </span>
        </button>
        <button
          type="button"
          className={`pill learn${card?.learned ? " on" : ""}`}
          onClick={toggleLearned}
          aria-pressed={!!card?.learned}
          disabled={done}
        >
          <Check />
          暗記済み
          <span className="wide-only">
            <KeyCombo combo={keys.toggleLearned} />
          </span>
        </button>
      </div>
      {editing && card && (
        <CardDialog deckId={id} card={card} onClose={() => setEditing(false)} />
      )}
    </main>
  );
}
