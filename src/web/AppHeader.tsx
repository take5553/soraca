// 画面上部のバー。左にアプリ名（押すとデッキ一覧へ）、右に未送信の件数（あれば）と「…」メニュー（バックアップの保存・復元、ログアウト、アカウントの削除）。
// ゲストのときは、アプリ名の横に「ゲスト」と、メニューに「ゲストを終了」だけを出す。
// どちらのメニューにもテーマの選択肢と「キー操作」（学習画面のキーの割り当て）を出す
import { useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Keyboard,
  LogOut,
  type LucideIcon,
  Monitor,
  Moon,
  Sun,
  Upload,
  UserX,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { AppMark } from "./AppMark";
import { authClient } from "./auth";
import { exportBackup, importBackup } from "./backup";
import { DeleteAccountDialog } from "./DeleteAccountDialog";
import { endGuest, useIsGuest } from "./guest";
import { KeysDialog } from "./KeysDialog";
import { Menu } from "./Menu";
import { findLearned } from "./queries";
import { useTheme } from "./theme";
import { UnsentButton } from "./Unsent";

export function AppHeader() {
  const guest = useIsGuest();
  return (
    <header className="app-bar">
      <div className="app-bar-inner">
        <span className="app-name">
          <Link className="title-link" to="/decks">
            <AppMark size={24} />
            Soraca
          </Link>
          {guest && (
            <span className="guest-badge">
              ゲスト
              <span className="wide-only">（タブを閉じると消えます）</span>
            </span>
          )}
        </span>
        <div className="app-bar-actions">
          {guest ? (
            <GuestMenu />
          ) : (
            <>
              <UnsentButton />
              <AppMenu />
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function useThemeItems() {
  const [theme, setTheme] = useTheme();
  const item = (value: typeof theme, label: string, icon: LucideIcon) => ({
    label,
    icon,
    checked: theme === value,
    onSelect: () => setTheme(value),
  });
  return [
    { heading: "テーマ" },
    item("system", "システムに合わせる", Monitor),
    item("light", "ライト", Sun),
    item("dark", "ダーク", Moon),
  ];
}

// メニューの「キー操作」と、それで開くモーダル
function useKeysDialog() {
  const [open, setOpen] = useState(false);
  return {
    item: { label: "キー操作", icon: Keyboard, onSelect: () => setOpen(true) },
    dialog: open && <KeysDialog onClose={() => setOpen(false)} />,
  };
}

// ゲストのデータを消す（ログアウトと同じく App.tsx が /login へ移す）。キャッシュも消す
// （次のゲストに前のデータを一瞬見せない）
function GuestMenu() {
  const queryClient = useQueryClient();
  const themeItems = useThemeItems();
  const keysDialog = useKeysDialog();
  return (
    <>
      <Menu
        label="メニュー"
        items={[
          ...themeItems,
          "separator",
          keysDialog.item,
          "separator",
          {
            label: "ゲストを終了",
            icon: LogOut,
            onSelect: () => {
              if (!confirm("ゲストのデータはすべて消えます。終了しますか？"))
                return;
              endGuest();
              queryClient.removeQueries({ queryKey: ["guest"] });
            },
          },
        ]}
      />
      {keysDialog.dialog}
    </>
  );
}

function AppMenu() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const themeItems = useThemeItems();
  const keysDialog = useKeysDialog();
  const email = authClient.useSession().data?.user.email;
  const [deleting, setDeleting] = useState(false);

  async function onImport(file: File) {
    try {
      if (await importBackup(file)) await queryClient.invalidateQueries();
    } catch (e) {
      alert(`読み込めませんでした: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <Menu
        label="メニュー"
        items={[
          {
            label: "バックアップを保存（JSON）",
            icon: Download,
            onSelect: () =>
              exportBackup().catch((e) =>
                alert(`書き出せませんでした: ${e.message}`),
              ),
          },
          {
            label: "バックアップから元に戻す",
            icon: Upload,
            onSelect: () => fileRef.current?.click(),
          },
          "separator",
          ...themeItems,
          "separator",
          keysDialog.item,
          "separator",
          {
            label: "ログアウト",
            icon: LogOut,
            onSelect: () => {
              // 未送信は端末に残るので、別のユーザーに見せないよう消す
              const unsent = findLearned(queryClient).length;
              if (
                unsent &&
                !confirm(
                  `未送信の変更が ${unsent} 件あります。ログアウトすると破棄されます。ログアウトしますか？`,
                )
              )
                return;
              queryClient.getMutationCache().clear();
              authClient.signOut();
            },
          },
          {
            label: "アカウントを削除",
            icon: UserX,
            danger: true,
            onSelect: () => setDeleting(true),
          },
        ]}
      />
      {keysDialog.dialog}
      {deleting && email && (
        <DeleteAccountDialog email={email} onClose={() => setDeleting(false)} />
      )}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onImport(file);
        }}
      />
    </>
  );
}
