// 管理画面。ユーザーの一覧（件数まで。デッキ名やカードの中身は出さない）・招待・招待の取り消し
import { useMutation, useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
// 見出しのアイコンは本体と同じ色のもの（favicon はグレーにした admin/public/favicon.svg）
import appMark from "../../../public/favicon.svg";
import { call } from "../../../src/web/api";
import { ConfirmDeleteDialog } from "../../../src/web/ConfirmDialog";
import { client } from "./api";

type User = Awaited<ReturnType<typeof listUsers>>[number];

const listUsers = () => call(client.users.$get());
const date = (ms: number) => new Date(ms).toLocaleDateString("ja-JP");

export function App() {
  const users = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const [canceling, setCanceling] = useState<User>();
  const cancel = useMutation({
    mutationFn: (id: string) =>
      call(client.users[":id"].$delete({ param: { id } })),
  });

  return (
    <main className="page">
      <div className="page-head">
        <h1 className="admin-title">
          <img
            className="app-mark"
            src={appMark}
            width={28}
            height={28}
            alt=""
          />
          Soraca Admin
        </h1>
      </div>
      <InviteForm />
      {users.isPending ? (
        <p className="muted">読み込み中…</p>
      ) : users.isError ? (
        <p className="admin-error">
          読み込めませんでした: {users.error.message}
        </p>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>メールアドレス</th>
                <th>登録日</th>
                <th>最終ログイン</th>
                <th className="num">デッキ</th>
                <th className="num">カード</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.email}</td>
                  <td>{date(u.createdAt)}</td>
                  <td>
                    {u.lastLoginAt === null ? (
                      <span className="muted">招待中</span>
                    ) : (
                      date(u.lastLoginAt)
                    )}
                  </td>
                  <td className="num">{u.decks}</td>
                  <td className="num">{u.cards}</td>
                  <td>
                    {/* 消せるのは一度もログインしていない人だけ（docs/guarantees.md の P4） */}
                    {u.lastLoginAt === null && (
                      <button
                        type="button"
                        className="btn danger"
                        onClick={() => setCanceling(u)}
                      >
                        取り消す
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {cancel.isError && (
        <p className="admin-error">
          取り消せませんでした: {cancel.error.message}
        </p>
      )}
      {canceling && (
        <ConfirmDeleteDialog
          title="招待を取り消す"
          target={canceling.email}
          message="このメールアドレスではログインできなくなります。"
          onConfirm={() => cancel.mutateAsync(canceling.id)}
          onClose={() => setCanceling(undefined)}
        />
      )}
    </main>
  );
}

function InviteForm() {
  const [email, setEmail] = useState("");
  const invite = useMutation({
    mutationFn: (email: string) =>
      call(client.users.$post({ json: { email } })),
    onSuccess: () => setEmail(""),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    invite.mutate(email);
  };
  return (
    <form className="admin-invite" onSubmit={submit}>
      <label>
        招待するメールアドレス（GitHub の primary メールアドレス）
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <button type="submit" className="btn primary" disabled={invite.isPending}>
        招待する
      </button>
      {invite.isError && (
        <p className="admin-error">
          招待できませんでした: {invite.error.message}
        </p>
      )}
    </form>
  );
}
