// 学習（/decks/:id/study）。表 → 裏 → 次の表 … → 「終了！」と進む
import { ArrowLeft, Check, ChevronLeft, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { isNotFound } from "./api";
import { CardDialog } from "./CardDialog";
import { actionFor, comboText, hasModifier, KeyCombo, loadKeys } from "./keys";
import { LoadError, Loading } from "./Loading";
import { useDeck, useSetLearned } from "./queries";
import { loadPrefs, studyQueue } from "./study";
import { UnsentButton } from "./Unsent";
import { WritingPad, WritingPadIcon } from "./WritingPad";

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
  // 書き出しパッドの開閉。学習を終えるまで保つ（保存はしない）
  const [padOpen, setPadOpen] = useState(false);
  const padRef = useRef<HTMLTextAreaElement>(null);
  // キー操作の割り当て（設定画面の KeysSettings.tsx で変える）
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

  // 開いたら書けるように入力欄へフォーカスを移す（表示してから移すので flushSync）
  function togglePad() {
    if (padOpen) return setPadOpen(false);
    flushSync(() => setPadOpen(true));
    padRef.current?.focus({ preventScroll: true });
  }

  function toggleLearned() {
    if (card && deck.data) setLearned(deck.data, card, !card.learned);
  }

  // 「終了！」ではパッドを出さないので、開閉もしない
  function togglePadKey() {
    if (!done) togglePad();
  }

  function edit() {
    if (card) setEditing(true);
  }

  // キー操作（初期値は ⌘/Ctrl + Enter = 進む、+ Shift + Enter = 戻る、+ Shift + Space = 暗記済みの
  // 切り替え、+ K = 書き出しパッドの開閉、+ E = 編集。keys.tsx）。読み込み中・モーダル（編集・未送信の一覧）を開いている間は効かない。
  // 入力欄（書き出しパッド）では、文字の入力とぶつからない Ctrl・⌘・Alt つきの割り当てだけ効く
  useEffect(() => {
    if (!n) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      const action = actionFor(keys, e);
      if (!action) return;
      const typing = (e.target as Element).closest?.("input, textarea, select");
      if (typing && !hasModifier(keys[action])) return;
      e.preventDefault();
      ({ forward, backward, toggleLearned, togglePad: togglePadKey, edit })[
        action
      ]();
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
          <span className="wide-only">中断</span>
        </Link>
        <span className="title">{deck.data.name}</span>
        {/* 割合は進行バーの aria-valuetext で読むので、画面の数字は読ませない */}
        <span className="pos">
          <UnsentButton />
          {/* カードの領域を広く使うため、書き出し・編集ボタンは上部に置く */}
          {card && (
            <span className="study-tools">
              <button
                type="button"
                className="icon-btn tool-btn"
                aria-label="書き出しパッド"
                title={`書き出しパッド（${comboText(keys.togglePad)}）`}
                aria-pressed={padOpen}
                onClick={togglePad}
              >
                <WritingPadIcon size={20} />
              </button>
              <button
                type="button"
                className="icon-btn tool-btn"
                aria-label="このカードを編集"
                title={`編集（${comboText(keys.edit)}）`}
                onClick={edit}
              >
                <Pencil size={20} />
              </button>
            </span>
          )}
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
      {/* カードの領域と書き出しパッド（PC は横、スマホは縦に並べる） */}
      <div className="study-main">
        {/* カードの領域だけをスクロールさせる */}
        <div className="face-area">
          {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: キー操作は document で受ける */}
          <div className="face" onClick={forward}>
            <div className="face-text" aria-live="polite">
              {card ? (revealed ? card.back : card.front) : "終了！"}
            </div>
          </div>
        </div>
        {/* 「終了！」では閉じておく（開閉の状態は保つ） */}
        <WritingPad
          open={padOpen && !done}
          index={i}
          revealed={revealed}
          forwardKey={keys.forward}
          textareaRef={padRef}
        />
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
