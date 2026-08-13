export interface PaginationLabels {
  /** The nav landmark's accessible name. */
  nav: string;
  previous: string;
  next: string;
  /** Names one page button, e.g. `(n) => "Сторінка " + n`. */
  page: (page: number) => string;
}

export interface PaginationProps {
  page: number;
  total: number;
  onChange: (page: number) => void;
  /** All copy comes from the caller — this package holds no dictionary. */
  labels: PaginationLabels;
}

/**
 * The page window: first, last, the current one and its neighbours.
 *
 * Seven or fewer pages are all shown; beyond that an ellipsis stands for what
 * is skipped. Pure, so the windowing can be reasoned about without rendering.
 */
export function pageWindow(page: number, total: number): (number | "gap")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const window: (number | "gap")[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(total - 1, page + 1);
  if (from > 2) window.push("gap");
  for (let i = from; i <= to; i++) window.push(i);
  if (to < total - 1) window.push("gap");
  window.push(total);
  return window;
}

/**
 * Page N of M.
 *
 * **No screen uses this yet** (SPEC-0062 §b) — and until the morning this port
 * ran, the design system did not contain it either: the spec's non-goal said
 * «until the design system actually contains it», and by then it did.
 *
 * Every page button carries a real name from the caller, because «3» alone
 * tells a screen reader nothing about what pressing it does. The ellipsis is
 * `aria-hidden`: it is punctuation, not a destination.
 */
export function Pagination({ page, total, onChange, labels }: PaginationProps) {
  const step =
    "h-9 border px-3 font-mono text-label tracking-label-sm uppercase transition-colors disabled:cursor-not-allowed disabled:opacity-35";
  return (
    <nav aria-label={labels.nav} className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={`${step} border-hairline-hi bg-transparent text-body hover:bg-raised`}
      >
        {labels.previous}
      </button>
      <div className="flex items-center gap-0.5">
        {pageWindow(page, total).map((entry, index) =>
          entry === "gap" ? (
            <span
              key={`gap-${index}`}
              aria-hidden="true"
              className="px-1 font-mono text-copy-2xs text-hairline-hi"
            >
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              aria-label={labels.page(entry)}
              aria-current={entry === page ? "page" : undefined}
              onClick={() => onChange(entry)}
              className={`h-9 min-w-9 border px-2 font-mono text-copy-2xs tabular-nums transition-colors ${
                entry === page
                  ? "border-accent bg-raised text-hi"
                  : "border-transparent text-dim hover:bg-raised hover:text-body"
              }`}
            >
              {entry}
            </button>
          ),
        )}
      </div>
      <button
        type="button"
        disabled={page >= total}
        onClick={() => onChange(page + 1)}
        className={`${step} border-hairline-hi bg-transparent text-body hover:bg-raised`}
      >
        {labels.next}
      </button>
    </nav>
  );
}
