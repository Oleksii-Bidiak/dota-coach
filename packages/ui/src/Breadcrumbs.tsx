export interface Crumb {
  label: string;
  /** Absent on the last crumb, which is where you already are. */
  href?: string;
}

export interface BreadcrumbsProps {
  /** The nav landmark's accessible name — this package holds no dictionary. */
  label: string;
  items: readonly Crumb[];
}

/**
 * The path back up.
 *
 * **No screen uses this yet** (SPEC-0062 §b), and it may never: this app is two
 * levels deep — a surface and a match — so the trail would have one step in it.
 * Ported because the founder's ruling was to port all of it, and recorded here
 * so the next reader knows it is a proposal rather than a shipped pattern.
 *
 * The last crumb carries `aria-current="page"` and is not a link: linking to
 * where you already are is a step nobody can take.
 */
export function Breadcrumbs({ label, items }: BreadcrumbsProps) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <span key={item.label} className="flex items-center gap-2">
            {index > 0 && (
              <span
                aria-hidden="true"
                className="font-mono text-label text-hairline-hi"
              >
                /
              </span>
            )}
            {last || item.href === undefined ? (
              <span
                aria-current={last ? "page" : undefined}
                className={`font-mono text-label tracking-label-sm uppercase ${
                  last ? "text-hi" : "text-dim"
                }`}
              >
                {item.label}
              </span>
            ) : (
              <a
                href={item.href}
                className="font-mono text-label tracking-label-sm text-dim uppercase transition-colors hover:text-accent"
              >
                {item.label}
              </a>
            )}
          </span>
        );
      })}
    </nav>
  );
}
