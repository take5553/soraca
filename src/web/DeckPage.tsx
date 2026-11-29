// カード管理（/decks/:id）。カードの一覧・追加・編集・削除・暗記済みの切り替え
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { isNotFound } from "./api";
import { CardDialog } from "./CardDialog";
import { Loading } from "./Loading";
import { Menu } from "./Menu";
import { type Card, useDeck, useDeleteCard, useSetLearned } from "./queries";
import { StudyDialog } from "./StudyDialog";

// 改行は半角スペースにして 1 行で出す（長ければ CSS の .line で「…」に省略）
const oneLine = (s: string) => s.replace(/\r?\n/g, " ");

export function DeckPage() {
  const { id = "" } = useParams();
  const deck = useDeck(id);
  const setLearned = useSetLearned(id);
  const remove = useDeleteCard();
  // 開いているモーダル。card が null なら追加
  const [modal, setModal] = useState<
    { type: "card"; card: Card | null } | { type: "study" } | null
  >(null);

  if (isNotFound(deck.error)) return <Navigate to="/" replace />;
  if (!deck.data) return <Loading error={deck.error} />;
  const cards = deck.data.cards.toReversed(); // 新しい順

  return (
    <>
      <header className="bar">
        <Link className="btn" to="/">
          ← 戻る
        </Link>
        <h1>{deck.data.name}</h1>
        {cards.length > 0 ? (
          <button
            type="button"
            className="btn primary"
            onClick={() => setModal({ type: "study" })}
          >
            学習する
          </button>
        ) : (
          <span />
        )}
      </header>

      <div className="row">
        <h2 className="grow">
          カード一覧 <span className="muted">（{cards.length}枚）</span>
        </h2>
        <button
          type="button"
          className="btn"
          onClick={() => setModal({ type: "card", card: null })}
        >
          ＋ カードを追加
        </button>
      </div>
      {cards.length ? (
        <ul className="cards">
          {cards.map((c) => (
            <li key={c.id} className="card-row">
              <div className="card-text">
                <div className="line">{oneLine(c.front)}</div>
                <div className="line muted">{oneLine(c.back)}</div>
              </div>
              <span className={`badge ${c.learned ? "learned" : "unlearned"}`}>
                {c.learned ? "暗記済み" : "未暗記"}
              </span>
              <Menu
                items={[
                  {
                    label: c.learned ? "暗記済みを解除" : "暗記済みにする",
                    onSelect: () =>
                      setLearned.mutate({ id: c.id, learned: !c.learned }),
                  },
                  {
                    label: "編集",
                    onSelect: () => setModal({ type: "card", card: c }),
                  },
                  {
                    label: "削除",
                    danger: true,
                    onSelect: () => {
                      if (confirm("このカードを削除しますか？"))
                        remove.mutate(c.id);
                    },
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">カードがまだありません。</p>
      )}

      {modal?.type === "card" && (
        <CardDialog
          deckId={id}
          card={modal.card ?? undefined}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === "study" && (
        <StudyDialog deck={deck.data} onClose={() => setModal(null)} />
      )}
    </>
  );
}
