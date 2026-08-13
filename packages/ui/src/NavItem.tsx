import type { ReactNode } from "react";

export interface NavItemProps {
  label: string;
  /** A location, not a tag name — same rule as `AppShell`'s views. */
  href: string;
  active?: boolean;
  /** A count riding along — usually a `Badge`. */
  badge?: ReactNode;
  /** Optional glyph. This package ships none — see `IconButton`. */
  icon?: ReactNode;
}

/**
 * One entry in a vertical rail.
 *
 * **No screen uses this yet** (SPEC-0062 §b): `AppShell` draws the app's own
 * surfaces and views inline, and it predates this. If the rail ever grows an
 * icon column, this is what it becomes — and at that point `AppShell` should
 * use it rather than the two growing apart.
 *
 * `aria-current="page"` rather than colour alone, so the active entry is a fact
 * a screen reader can state and a test can assert.
 *
 * The active marker is a left BORDER, not the design system's inset shadow:
 * depth in this system is `glow-*`, and an arbitrary `shadow-*` utility is the
 * exact trap SPEC-0063's gate exists to catch — Tailwind inlines the value, so
 * it would never re-theme. (Writing the offending class in this very comment
 * made the gate fire, which is the right amount of strict.)
 */
export function NavItem({
  label,
  href,
  active = false,
  badge,
  icon,
}: NavItemProps) {
  return (
    <a
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex h-[34px] items-center gap-2.5 border-l-2 px-2.5 font-mono text-label tracking-label-sm uppercase transition-colors ${
        active
          ? "border-accent bg-raised text-hi"
          : "border-transparent text-dim hover:bg-raised hover:text-body"
      }`}
    >
      {icon !== undefined && (
        <span className={active ? "text-accent" : ""}>{icon}</span>
      )}
      <span className="flex-1">{label}</span>
      {badge}
    </a>
  );
}
