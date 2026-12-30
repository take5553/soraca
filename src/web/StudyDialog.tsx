// 学習の設定のモーダル。「開始」したときの設定を覚えて学習画面へ。
// 設定は前回のものを覚えているので、開いたら「開始」にフォーカスを置き Enter ですぐ始められるようにする
import { Play } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Modal, ModalFooter, submitOnModEnter } from "./Modal";
import type { Deck } from "./queries";
import { RadioCards } from "./RadioCards";
import { loadPrefs, savePrefs, studyCount } from "./study";

export function StudyDialog({
  deck,
  onClose,
}: {
  deck: Deck;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [saved, setPrefs] = useState(loadPrefs);
  // 枚数は入力中の文字のまま持つ（空欄は Number で 0 = すべて）
  const [limit, setLimit] = useState(saved.limit ? String(saved.limit) : "");
  const prefs = { ...saved, limit: Number(limit) };
  const count = studyCount(deck.cards, prefs);
  const limitId = useId();
  const startRef = useRef<HTMLButtonElement>(null);
  // Modal（子）の effect で開いたあとに動く（開くと最初の入力欄にフォーカスが移るため）
  useEffect(() => startRef.current?.focus(), []);

  function submit(e: FormEvent) {
    e.preventDefault();
    savePrefs(prefs);
    navigate(`/decks/${deck.id}/study`);
  }

  return (
    <Modal title="学習の設定" subtitle={deck.name} wide onClose={onClose}>
      <form onSubmit={submit} onKeyDown={submitOnModEnter}>
        <RadioCards
          legend="出題範囲"
          name="scope"
          value={prefs.scope}
          options={[
            ["unlearned", "未暗記（苦手を含む）"],
            ["weak", "苦手だけ"],
            ["all", "すべて"],
          ]}
          onChange={(scope) => setPrefs({ ...prefs, scope })}
        />
        <RadioCards
          legend="出題順"
          name="order"
          value={prefs.order}
          options={[
            ["added", "追加した順"],
            ["shuffle", "シャッフル"],
          ]}
          onChange={(order) => setPrefs({ ...prefs, order })}
        />
        <RadioCards
          legend="出題する面"
          name="face"
          value={prefs.face}
          options={[
            ["front", "表 → 裏"],
            ["back", "裏 → 表"],
          ]}
          onChange={(face) => setPrefs({ ...prefs, face })}
        />
        <div className="field">
          <label htmlFor={limitId}>出題枚数</label>
          <input
            id={limitId}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            autoComplete="off"
            placeholder="すべて"
            aria-describedby={`${limitId}-note`}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
          <p id={`${limitId}-note`} className="caption muted">
            空欄か 0 なら、出題範囲のカードをすべて出題します。
          </p>
        </div>
        <p className="study-count" aria-live="polite">
          <span className="muted">出題するカード</span>
          {count ? (
            <span>
              <span className="study-count-num">{count}</span> 枚
            </span>
          ) : (
            <span>出題するカードがありません</span>
          )}
        </p>
        <ModalFooter hint="で開始">
          <button type="button" className="btn" onClick={onClose}>
            閉じる
          </button>
          <button
            ref={startRef}
            type="submit"
            className="btn primary"
            disabled={!count}
          >
            <Play />
            開始
          </button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
