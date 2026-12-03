// 学習の設定のモーダル。「開始」したときの設定を覚えて学習画面へ。
// 設定は前回のものを覚えているので、開いたら「開始」にフォーカスを置き Enter ですぐ始められるようにする
import { Play } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Modal, ModalFooter, submitOnModEnter } from "./Modal";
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
            ["unlearned", "未暗記のカードだけ"],
            ["all", "すべてのカード"],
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

// 枠つきのラジオボタンを横に等分して並べる
function RadioCards<T extends Prefs[keyof Prefs]>({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="radio-cards">
      <legend>{legend}</legend>
      <div className="radio-cards-options">
        {options.map(([v, label]) => (
          <label key={v} className="radio-card">
            <input
              type="radio"
              name={name}
              checked={value === v}
              onChange={() => onChange(v)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
