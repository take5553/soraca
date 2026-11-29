// デッキ一覧（/）。作成・名前変更・削除
import { Pencil, Plus, Trash } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { ConfirmDeleteDialog } from "./ConfirmDialog";
import { DeckNameDialog } from "./DeckNameDialog";
import { LoadError, Loading } from "./Loading";
import { Menu } from "./Menu";
import { useDecks, useDeleteDeck } from "./queries";

type DeckSummary = NonNullable<ReturnType<typeof useDecks>["data"]>[number];

export function DeckList() {
  const decks = useDecks();
  const remove = useDeleteDeck();
  // 開いているモーダル
  const [modal, setModal] = useState<
    { type: "create" } | { type: "rename" | "delete"; deck: DeckSummary } | null
  >(null);
  const openCreate = () => setModal({ type: "create" });
  const hasDecks = !!decks.data?.length;

  return (
    <>
      <div className="page-head">
        <h1>デッキ</h1>
        {hasDecks && (
          <button type="button" className="btn primary" onClick={openCreate}>
            <Plus />
            デッキを作る
          </button>
        )}
      </div>

      {decks.error && !decks.data && !decks.isFetching ? (
        <LoadError error={decks.error} onRetry={() => decks.refetch()} />
      ) : !decks.data ? (
        <Loading />
      ) : hasDecks ? (
        <>
          <p className="legend">
            <span className="legend-dot" aria-hidden="true" />
            暗記済み / 合計
          </p>
          <ul className="list">
            {decks.data.map((d) => (
              <li key={d.id} className="list-row deck-row">
                {/* 名前とバーの領域全体がリンク。読み上げはデッキ名だけ */}
                <Link className="deck-main" to={`/decks/${d.id}`}>
                  <span className="deck-name">{d.name}</span>
                  <span className="learned-bar" aria-hidden="true">
                    <span
                      style={{
                        width: `${d.total ? (d.learned / d.total) * 100 : 0}%`,
                      }}
                    />
                  </span>
                </Link>
                <span
                  className="deck-count"
                  role="img"
                  aria-label={`暗記済み ${d.learned} 枚、合計 ${d.total} 枚`}
                >
                  <span className="learned">{d.learned}</span>{" "}
                  <span className="count muted">/ {d.total}</span>
                </span>
                <Menu
                  label={`${d.name}の操作`}
                  items={[
                    {
                      label: "名前を変える",
                      icon: Pencil,
                      onSelect: () => setModal({ type: "rename", deck: d }),
                    },
                    "separator",
                    {
                      label: "削除する",
                      icon: Trash,
                      danger: true,
                      onSelect: () => setModal({ type: "delete", deck: d }),
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="empty">
          <p className="empty-title">まだデッキがありません</p>
          <p className="count muted">
            デッキを作って、覚えたいカードを追加しましょう。
          </p>
          <button type="button" className="btn primary" onClick={openCreate}>
            <Plus />
            最初のデッキを作る
          </button>
        </div>
      )}

      {modal?.type === "create" && (
        <DeckNameDialog onClose={() => setModal(null)} />
      )}
      {modal?.type === "rename" && (
        <DeckNameDialog deck={modal.deck} onClose={() => setModal(null)} />
      )}
      {modal?.type === "delete" && (
        <ConfirmDeleteDialog
          title="デッキを削除しますか？"
          target={
            <>
              <span className="confirm-name">{modal.deck.name}</span>
              <span className="count muted">カード {modal.deck.total} 枚</span>
            </>
          }
          message={`デッキと、中のカード ${modal.deck.total} 枚がすべて削除されます。この操作は取り消せません。`}
          onConfirm={() => remove.mutateAsync(modal.deck.id)}
          onClose={() => setModal(null)}
        />
      )}
    </>
  );
}
