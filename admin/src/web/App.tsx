// 管理画面。ユーザーの一覧（件数まで。デッキ名やカードの中身は出さない）・招待・削除の通知・削除
import { useMutation, useQuery } from "@tanstack/react-query";
import { Mail, MailCheck, Trash } from "lucide-react";
import { type FormEvent, useState } from "react";
// 見出しのアイコンは本体と同じ色のもの（favicon はグレーにした admin/public/favicon.svg）
import appMark from "../../../public/favicon.svg";
import { call } from "../../../src/web/api";
import { ConfirmDeleteDialog } from "../../../src/web/ConfirmDialog";
import { Menu } from "../../../src/web/Menu";
import { NOTICE_MS } from "../shared/notice";
import { client } from "./api";
import { noticeGmailUrl } from "./notice";

type User = Awaited<ReturnType<typeof listUsers>>[number];

const listUsers = () => call(client.users.$get());
const getConfig = () => call(client.config.$get());
const date = (ms: number) => new Date(ms).toLocaleDateString("ja-JP");
const num = (n: number) => n.toLocaleString("ja-JP");
const sum = (users: User[], key: "decks" | "cards") =>
  users.reduce((total, u) => total + u[key], 0);
// 知らせた後に使っていない（使ったら、その通知はもう効かない）
const noticePending = (u: User) =>
  u.deletionNotifiedAt !== null &&
  u.lastActiveAt !== null &&
  u.lastActiveAt < u.deletionNotifiedAt;

export function App() {
  const users = useQuery({ queryKey: ["users"], queryFn: listUsers });
  const config = useQuery({ queryKey: ["config"], queryFn: getConfig });
  const [mailError, setMailError] = useState<string>();
  // 本体の URL（admin/wrangler.jsonc の APP_URL）を入れた Gmail の作成画面を新しいタブで開く
  const writeNotice = (email: string) => {
    const appUrl = config.data?.appUrl;
    if (!appUrl) {
      setMailError(
        "本体の URL（admin/wrangler.jsonc の APP_URL）が設定されていません",
      );
      return;
    }
    setMailError(undefined);
    window.open(noticeGmailUrl(email, appUrl), "_blank", "noopener");
  };
  const [deleting, setDeleting] = useState<User>();
  const remove = useMutation({
    mutationFn: (id: string) =>
      call(client.users[":id"].$delete({ param: { id } })),
  });
  const notice = useMutation({
    mutationFn: (id: string) =>
      call(client.users[":id"].notice.$post({ param: { id } })),
  });

  return (
    <main className="page admin-page">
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
        {/* 全体の合計（招待中のユーザーも数える） */}
        {users.data && (
          <p className="caption muted">
            ユーザー {num(users.data.length)} 人・デッキ{" "}
            {num(sum(users.data, "decks"))}・カード{" "}
            {num(sum(users.data, "cards"))} 枚
          </p>
        )}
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
                <th>最後に使った日</th>
                <th>削除の通知</th>
                <th className="num">デッキ</th>
                <th className="num">カード</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {users.data.map((u) => (
                <tr key={u.id}>
                  {/* 長いアドレスは列の幅で「…」に省略し、乗せると全体を出す */}
                  <td className="admin-email" title={u.email}>
                    {u.email}
                  </td>
                  <td>{date(u.createdAt)}</td>
                  <td>
                    {u.lastActiveAt === null ? (
                      <span className="muted">招待中</span>
                    ) : (
                      date(u.lastActiveAt)
                    )}
                    {u.lastActiveAt !== null && u.consentedAt === null && (
                      <span className="muted">（未同意）</span>
                    )}
                  </td>
                  <td>
                    {u.deletionNotifiedAt !== null && noticePending(u) && (
                      <>
                        {date(u.deletionNotifiedAt)}
                        <span className="admin-sub muted">
                          {date(u.deletionNotifiedAt + NOTICE_MS)}
                          から削除できる
                        </span>
                      </>
                    )}
                  </td>
                  <td className="num">{u.decks}</td>
                  <td className="num">{u.cards}</td>
                  <td className="admin-actions">
                    {/* 消せる・知らせられる条件はサーバーが決める（docs/guarantees.md の P4-2） */}
                    {u.deletable ? (
                      <Menu
                        label={`${u.email}の操作`}
                        items={[
                          {
                            label: "削除する",
                            icon: Trash,
                            danger: true,
                            onSelect: () => setDeleting(u),
                          },
                        ]}
                      />
                    ) : (
                      u.inactive &&
                      !noticePending(u) && (
                        <Menu
                          label={`${u.email}の操作`}
                          items={[
                            {
                              label: "通知メールを書く",
                              icon: Mail,
                              onSelect: () => writeNotice(u.email),
                            },
                            {
                              label: "送ったので記録",
                              icon: MailCheck,
                              onSelect: () => notice.mutate(u.id),
                            },
                          ]}
                        />
                      )
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {mailError && (
        <p className="admin-error">通知メールを書けません: {mailError}</p>
      )}
      {notice.isError && (
        <p className="admin-error">
          記録できませんでした: {notice.error.message}
        </p>
      )}
      {remove.isError && (
        <p className="admin-error">
          削除できませんでした: {remove.error.message}
        </p>
      )}
      {deleting && (
        <ConfirmDeleteDialog
          title="アカウントを削除する"
          target={deleting.email}
          message={
            deleting.consentedAt === null
              ? "同意していないアカウントです（デッキ・カードはありません）。このメールアドレスではログインできなくなります。"
              : "デッキとカードもすべて消え、元に戻せません。このメールアドレスではログインできなくなります。"
          }
          onConfirm={() => remove.mutateAsync(deleting.id)}
          onClose={() => setDeleting(undefined)}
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
