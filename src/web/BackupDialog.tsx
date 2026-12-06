// バックアップのモーダル。保存（JSON）・元に戻す（今のデータをすべて置き換える）・形式の仕様（JSON Schema）の保存
import { useQueryClient } from "@tanstack/react-query";
import { Download, Upload } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { downloadBackupSchema, exportBackup, importBackup } from "./backup";
import { HelpTip } from "./HelpTip";
import { Modal, ModalFooter } from "./Modal";

export function BackupDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  // 読み込めたら、新しいデータを見せるために閉じる
  async function onImport(file: File) {
    try {
      if (!(await importBackup(file))) return;
      await queryClient.invalidateQueries();
      onClose();
    } catch (e) {
      alert(`読み込めませんでした: ${(e as Error).message}`);
    }
  }

  return (
    <Modal title="バックアップ" onClose={onClose}>
      <ul className="backup-list">
        <Row
          title="保存"
          description="すべてのデッキとカードを JSON ファイルに保存します。"
        >
          <button
            type="button"
            className="btn"
            onClick={() =>
              exportBackup().catch((e) =>
                alert(`書き出せませんでした: ${e.message}`),
              )
            }
          >
            <Download />
            保存
          </button>
        </Row>
        <Row
          title="元に戻す"
          description="保存したファイルを読み込みます。今のデータはすべて置き換えられます。"
        >
          <button
            type="button"
            className="btn"
            onClick={() => fileRef.current?.click()}
          >
            <Upload />
            読み込む
          </button>
        </Row>
        <Row
          title={
            <>
              形式
              <HelpTip
                label="形式とは"
                text="バックアップの形式を説明したファイル（JSON Schema）です。他の暗記カードアプリとデータを移し合うとき、両方のデータと一緒に AI に渡すと、変換を頼めます。"
              />
            </>
          }
        >
          <button type="button" className="btn" onClick={downloadBackupSchema}>
            <Download />
            保存
          </button>
        </Row>
      </ul>
      <ModalFooter>
        <button type="button" className="btn primary" onClick={onClose}>
          閉じる
        </button>
      </ModalFooter>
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
    </Modal>
  );
}

function Row({
  title,
  description,
  children,
}: {
  title: ReactNode;
  description?: string;
  children: ReactNode;
}) {
  return (
    <li className="backup-row">
      <div className="backup-text">
        <div className="backup-title">{title}</div>
        {description && <div className="caption muted">{description}</div>}
      </div>
      {children}
    </li>
  );
}
