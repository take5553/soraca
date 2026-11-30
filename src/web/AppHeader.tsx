// 画面上部のバー。左にアプリ名、右に未送信の件数（あれば）と「…」メニュー（バックアップの保存・復元、ログアウト）
import { useQueryClient } from "@tanstack/react-query";
import { Download, LogOut, Upload } from "lucide-react";
import { useRef } from "react";
import { authClient } from "./auth";
import { exportBackup, importBackup } from "./backup";
import { Menu } from "./Menu";
import { findLearned } from "./queries";
import { UnsentButton } from "./Unsent";

export function AppHeader() {
  return (
    <header className="app-bar">
      <div className="app-bar-inner">
        <span className="app-name">暗記カード</span>
        <div className="app-bar-actions">
          <UnsentButton />
          <AppMenu />
        </div>
      </div>
    </header>
  );
}

function AppMenu() {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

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
        ]}
      />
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
