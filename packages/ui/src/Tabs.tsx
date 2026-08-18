import type { ReactNode } from "react";

export interface TabItem {
  value: string;
  label: string;
  /** A count riding along — usually a `Badge`. */
  badge?: ReactNode;
}

export interface TabsProps {
  /** The tablist's accessible name — what these tabs choose between. */
  label: string;
  items: readonly TabItem[];
  value: string;
  onChange: (value: string) => void;
}

/**
 * Sections of ONE thing, switched in place.
 *
 * First taken by the match room's attached-report tabs (SPEC-0073) — and that
 * use is exactly the distinction SPEC-0060 drew: the match page's ракурси are
 * LINKS because a view is addressable, while which attached report a guest is
 * reading has no address of its own. Tabs are for a switch that has no
 * address.
 *
 * `aria-selected` is what a screen reader reads, and it is on the button rather
 * than expressed only in colour — which is also what lets a test assert the
 * state without touching a class.
 */
export function Tabs({ label, items, value, onChange }: TabsProps) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-6 border-b border-hairline"
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={`-mb-px inline-flex items-center gap-2 border-b pb-2.5 font-mono text-label tracking-label uppercase transition-colors ${
              selected
                ? "border-accent text-hi"
                : "border-transparent text-dim hover:text-body"
            }`}
          >
            {item.label}
            {item.badge}
          </button>
        );
      })}
    </div>
  );
}
