// 「…」などのアイコンのボタンで開くドロップダウン。外のクリック・Esc・項目を選ぶと閉じる。↑↓ で項目を移る
import { Check, Ellipsis, type LucideIcon } from "lucide-react";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { type Combo, KeyCombo } from "./keys";

export type MenuItem = {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  // あれば選択肢（menuitemradio）にして、選んでいるものに印を付ける
  checked?: boolean;
  // あれば同じ操作のキーを右端に出す（PC だけ）
  combo?: Combo;
};

// "separator" は区切り線、{ heading } は選択肢のまとまりの見出し
export function Menu({
  label,
  icon: Icon = Ellipsis,
  items,
}: {
  label: string;
  icon?: LucideIcon;
  items: (MenuItem | "separator" | { heading: string })[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const menuItems = () => [
    ...(listRef.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ??
      []),
  ];

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus();
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [open]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    const all = menuItems();
    const i = all.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: i + 1,
      ArrowUp: i - 1,
      Home: 0,
      End: all.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    all[(next + all.length) % all.length]?.focus();
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: 開いたメニューの中のキー操作をまとめて受ける
    <div className="menu" ref={ref} onKeyDown={open ? onKeyDown : undefined}>
      <button
        ref={buttonRef}
        type="button"
        className="icon-btn"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon size={20} />
      </button>
      {open && (
        <div className="menu-list" role="menu" aria-label={label} ref={listRef}>
          {items.map((item, i) =>
            item === "separator" ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: 区切り線は位置で決まる
              <hr key={i} className="menu-sep" />
            ) : "heading" in item ? (
              <div key={item.heading} className="menu-heading">
                {item.heading}
              </div>
            ) : (
              <button
                key={item.label}
                type="button"
                {...(item.checked === undefined
                  ? { role: "menuitem" }
                  : { role: "menuitemradio", "aria-checked": item.checked })}
                tabIndex={-1}
                className={`menu-item${item.danger ? " danger" : ""}`}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                <item.icon />
                {item.label}
                {item.checked && <Check className="menu-check" />}
                {item.combo && (
                  <span className="menu-key wide-only">
                    <KeyCombo combo={item.combo} />
                  </span>
                )}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
