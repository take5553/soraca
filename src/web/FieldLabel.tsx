// 入力欄のラベルと、右端の「今の文字数 / 上限」。上限に達したら赤字にする（入力欄の maxLength でそれ以上は入らない）。
// 数え方は maxLength と同じ（UTF-16 の長さ）。入力欄の aria-describedby に `${htmlFor}-count` を渡すと読み上げに入る
export function FieldLabel({
  htmlFor,
  label,
  value,
  max,
}: {
  htmlFor: string;
  label: string;
  value: string;
  max: number;
}) {
  return (
    <div className="field-head">
      <label htmlFor={htmlFor}>{label}</label>
      <span
        id={`${htmlFor}-count`}
        className={`caption field-count ${value.length >= max ? "danger" : "muted"}`}
      >
        {value.length.toLocaleString("ja-JP")} / {max.toLocaleString("ja-JP")}
      </span>
    </div>
  );
}
