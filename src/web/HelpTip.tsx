// 「?」に添える補足（ツールチップ）。マウスを載せている間と、押して（タッチ端末・キーボード）から外へ移るまで出る。
// 押すたびに出す・消すを切り替える（マウスを載せている間は出たまま）
import { CircleQuestionMark } from "lucide-react";
import { useId, useState } from "react";

export function HelpTip({ label, text }: { label: string; text: string }) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  return (
    <span className="help-tip">
      <button
        type="button"
        className="help-tip-btn"
        aria-label={label}
        aria-describedby={id}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        onClick={() => setPinned((p) => !p)}
        onBlur={() => setPinned(false)}
      >
        <CircleQuestionMark size={16} />
      </button>
      <span
        id={id}
        role="tooltip"
        className="help-tip-body"
        hidden={!(hover || pinned)}
      >
        {text}
      </span>
    </span>
  );
}
