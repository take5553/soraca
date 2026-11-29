// 学習の設定のモーダル。「開始」したときの設定を覚えて学習画面へ
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { Modal, submitOnModEnter } from "./Modal";
import type { Deck } from "./queries";
import { inScope, loadPrefs, type Prefs, savePrefs } from "./study";

export function StudyDialog({
  deck,
  onClose,
}: {
  deck: Deck;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState(loadPrefs);
  const count = inScope(deck.cards, prefs).length;

  function submit(e: FormEvent) {
    e.preventDefault();
    savePrefs(prefs);
    navigate(`/decks/${deck.id}/study`);
  }

  return (
    <Modal onClose={onClose}>
      <form onSubmit={submit} onKeyDown={submitOnModEnter}>
        <h2>学習の設定</h2>
        <label>
          出題範囲
          <select
            value={prefs.scope}
            onChange={(e) =>
              setPrefs({ ...prefs, scope: e.target.value as Prefs["scope"] })
            }
          >
            <option value="unlearned">未暗記のカードだけ</option>
            <option value="all">全部</option>
          </select>
        </label>
        <label>
          出題順
          <select
            value={prefs.order}
            onChange={(e) =>
              setPrefs({ ...prefs, order: e.target.value as Prefs["order"] })
            }
          >
            <option value="added">追加順</option>
            <option value="shuffle">シャッフル</option>
          </select>
        </label>
        <p className="muted small">
          {count ? `${count}枚 出題します` : "出題するカードがありません"}
        </p>
        <div className="row">
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            閉じる
          </button>
          <button type="submit" className="btn primary" disabled={!count}>
            開始
          </button>
        </div>
      </form>
    </Modal>
  );
}
