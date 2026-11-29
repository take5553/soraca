// デッキ一覧（/）。作成・名前変更・削除・バックアップ
import { useQueryClient } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { deckInput } from "../shared/schema";
import { authClient } from "./auth";
import { exportBackup, importBackup } from "./backup";
import { Loading } from "./Loading";
import { Menu } from "./Menu";
import {
  useCreateDeck,
  useDecks,
  useDeleteDeck,
  useRenameDeck,
} from "./queries";

export function DeckList() {
  const decks = useDecks();
  const create = useCreateDeck();
  const rename = useRenameDeck();
  const remove = useDeleteDeck();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = deckInput.safeParse({ name });
    if (!input.success) return;
    const deck = await create.mutateAsync(input.data.name).catch(() => null);
    if (deck) navigate(`/decks/${deck.id}`);
  }

  async function onImport(file: File) {
    try {
      if (await importBackup(file)) await queryClient.invalidateQueries();
    } catch (e) {
      alert(`読み込めませんでした: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <header className="row">
        <h1 className="grow">暗記カード</h1>
        <button
          type="button"
          className="btn small"
          onClick={() => authClient.signOut()}
        >
          ログアウト
        </button>
      </header>

      {!decks.data ? (
        <Loading error={decks.error} />
      ) : decks.data.length ? (
        <>
          <p className="legend">
            <span className="unlearned">■</span> 未暗記{" "}
            <span className="learned">■</span> 暗記済み
          </p>
          <ul className="decks">
            {decks.data.map((d) => (
              <li key={d.id} className="deck">
                <Link className="deck-name" to={`/decks/${d.id}`}>
                  {d.name}
                </Link>
                <span className="counts">
                  <span className="unlearned" title="未暗記">
                    {d.total - d.learned}
                  </span>
                  <span className="learned" title="暗記済み">
                    {d.learned}
                  </span>
                  <span className="muted">/ {d.total}枚</span>
                </span>
                <Menu
                  items={[
                    {
                      label: "名前を変更",
                      onSelect: () => {
                        const next = prompt("新しいデッキ名", d.name)?.trim();
                        if (next) rename.mutate({ id: d.id, name: next });
                      },
                    },
                    {
                      label: "削除",
                      danger: true,
                      onSelect: () => {
                        if (
                          confirm(
                            `デッキ「${d.name}」と${d.total}枚のカードを削除しますか？`,
                          )
                        )
                          remove.mutate(d.id);
                      },
                    },
                  ]}
                />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="empty">
          まだデッキがありません。下からデッキを作りましょう。
        </p>
      )}

      <form className="row" onSubmit={submit}>
        <input
          placeholder="新しいデッキ名"
          required
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button
          type="submit"
          className="btn primary"
          disabled={create.isPending}
        >
          作成
        </button>
      </form>

      <footer className="row">
        <button
          type="button"
          className="btn"
          onClick={() =>
            exportBackup().catch((e) =>
              alert(`書き出せませんでした: ${e.message}`),
            )
          }
        >
          バックアップを保存
        </button>
        <label className="btn">
          バックアップから復元
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onImport(file);
            }}
          />
        </label>
      </footer>
    </>
  );
}
