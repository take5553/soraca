// デッキ詳細（/decks/:id）。カードの一覧・表示・追加・編集・削除・状態（未暗記・苦手・暗記済み）の切り替え。
// N でカードを追加、S で学習の設定を開く、/ で検索欄へ
import {
  Check,
  ChevronLeft,
  Flag,
  Pencil,
  Play,
  Plus,
  Search,
  Trash,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { isNotFound } from "./api";
import { CardDialog } from "./CardDialog";
import { CardViewDialog } from "./CardViewDialog";
import { ConfirmDeleteDialog } from "./ConfirmDialog";
import { LoadError, Loading } from "./Loading";
import { Menu } from "./Menu";
import {
  type Card,
  toggleStatus,
  useDeck,
  useDeleteCard,
  useSetStatus,
} from "./queries";
import { StudyDialog } from "./StudyDialog";
import { useFocusOnce, useShortcuts } from "./shortcuts";

const statusLabels = {
  unlearned: "未暗記",
  weak: "苦手",
  learned: "暗記済み",
};

// 改行は半角スペースにして 1 行で出す（長ければ CSS の .line で「…」に省略）
const oneLine = (s: string) => s.replace(/\r?\n/g, " ");

// 検索では全角・半角と大文字・小文字を区別しない
const normalize = (s: string) => s.normalize("NFKC").toLowerCase();

export function DeckPage() {
  const { id = "" } = useParams();
  const deck = useDeck(id);
  const setStatus = useSetStatus();
  const remove = useDeleteCard();
  // 一覧の検索語
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  // 開いているモーダル。card が null なら追加
  const [modal, setModal] = useState<
    | { type: "view"; card: Card }
    | { type: "card"; card: Card | null }
    | { type: "delete"; card: Card }
    | { type: "study" }
    | null
  >(null);
  const cardCount = deck.data?.cards.length ?? 0;
  const addCard = () => setModal({ type: "card", card: null });
  const openStudy = () => cardCount > 0 && setModal({ type: "study" });
  useShortcuts({
    n: addCard,
    s: openStudy,
    "/": () => searchRef.current?.focus(),
  });
  // 開いたら「学習を始める」（カードがなければ「最初のカードを追加」）にフォーカスを置く
  const focusOnce = useFocusOnce();

  if (isNotFound(deck.error)) return <Navigate to="/decks" replace />;

  const back = (
    <Link className="back-link" to="/decks">
      <ChevronLeft />
      デッキ一覧
    </Link>
  );
  if (!deck.data)
    return (
      <>
        {back}
        {deck.error && !deck.isFetching ? (
          <LoadError error={deck.error} onRetry={() => deck.refetch()} />
        ) : (
          <Loading />
        )}
      </>
    );

  const cards = deck.data.cards.toReversed(); // 新しい順
  const learned = cards.filter((c) => c.status === "learned").length;
  const weak = cards.filter((c) => c.status === "weak").length;
  // 表か裏に検索語を含むカード（前後の空白は除く。空なら全部）
  const q = normalize(query.trim());
  const shown = q
    ? cards.filter((c) => normalize(`${c.front}\n${c.back}`).includes(q))
    : cards;

  return (
    <>
      {back}
      <div className="page-head">
        <div className="page-head-title">
          <h1>{deck.data.name}</h1>
          <p className="count muted">
            {cards.length} 枚{cards.length > 0 && `・暗記済み ${learned} 枚`}
            {weak > 0 && `・苦手 ${weak} 枚`}
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn" onClick={addCard}>
            <Plus />
            カードを追加
            <kbd className="wide-only">N</kbd>
          </button>
          {cards.length > 0 && (
            <button
              ref={focusOnce}
              type="button"
              className="btn primary"
              onClick={openStudy}
            >
              <Play />
              学習を始める
              <kbd className="wide-only">S</kbd>
            </button>
          )}
        </div>
      </div>

      {cards.length ? (
        <>
          <div className="search">
            <Search aria-hidden="true" />
            <input
              ref={searchRef}
              className="search-input"
              type="search"
              aria-label="カードを検索"
              placeholder="表・裏で検索"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Esc で検索語を消す（消してから外す）
                if (e.key !== "Escape" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (query) setQuery("");
                else e.currentTarget.blur();
              }}
            />
            <kbd className="search-key wide-only">/</kbd>
          </div>
          <div className="list-head caption muted">
            <span>{q ? `検索結果 ${shown.length} 枚` : "カード"}</span>
            <span>新しい順</span>
          </div>
          {shown.length === 0 ? (
            <div className="empty">
              <p className="empty-title">一致するカードがありません</p>
            </div>
          ) : (
            <ul className="list">
              {shown.map((c) => (
                <li key={c.id} className="list-row card-row">
                  <button
                    type="button"
                    className="card-text"
                    onClick={() => setModal({ type: "view", card: c })}
                  >
                    <span className="line card-front">{oneLine(c.front)}</span>
                    <span className="line card-back">{oneLine(c.back)}</span>
                  </button>
                  <span className={`badge ${c.status}`}>
                    {statusLabels[c.status]}
                  </span>
                  <Menu
                    label={`${oneLine(c.front)}の操作`}
                    items={[
                      {
                        label:
                          c.status === "learned"
                            ? "暗記済みを外す"
                            : "暗記済みにする",
                        icon: c.status === "learned" ? X : Check,
                        onSelect: () =>
                          setStatus(deck.data, c, toggleStatus(c, "learned")),
                      },
                      {
                        label:
                          c.status === "weak" ? "苦手を外す" : "苦手にする",
                        icon: c.status === "weak" ? X : Flag,
                        onSelect: () =>
                          setStatus(deck.data, c, toggleStatus(c, "weak")),
                      },
                      {
                        label: "編集する",
                        icon: Pencil,
                        onSelect: () => setModal({ type: "card", card: c }),
                      },
                      "separator",
                      {
                        label: "削除する",
                        icon: Trash,
                        danger: true,
                        onSelect: () => setModal({ type: "delete", card: c }),
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <div className="empty">
          <p className="empty-title">まだカードがありません</p>
          <p className="count muted">
            表に問題、裏に答えを書いて、カードを追加しましょう。
          </p>
          <button
            ref={focusOnce}
            type="button"
            className="btn primary"
            onClick={addCard}
          >
            <Plus />
            最初のカードを追加
            <kbd className="wide-only">N</kbd>
          </button>
        </div>
      )}

      {modal?.type === "view" && (
        <CardViewDialog
          card={modal.card}
          onEdit={() => setModal({ type: "card", card: modal.card })}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "card" && (
        <CardDialog
          deckId={id}
          card={modal.card ?? undefined}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "delete" && (
        <ConfirmDeleteDialog
          title="カードを削除しますか？"
          target={
            <span className="confirm-name line">
              {oneLine(modal.card.front)}
            </span>
          }
          message="このカードを削除します。この操作は取り消せません。"
          onConfirm={() => remove.mutateAsync(modal.card.id)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "study" && (
        <StudyDialog deck={deck.data} onClose={() => setModal(null)} />
      )}
    </>
  );
}
