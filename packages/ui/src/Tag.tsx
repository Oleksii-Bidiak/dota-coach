import type { ReactNode } from "react";

/**
 * A remove control comes WITH its name or not at all. Typed as a pair rather
 * than as two optional props, because the fallback that would otherwise be
 * needed — `aria-label={removeLabel ?? "×"}` — is the exact defect the remove
 * control exists to avoid: «×» is a symbol, and a screen reader reads it as
 * one. The compiler is a better guard than a default.
 */
type Removable =
  | { onRemove: () => void; removeLabel: string }
  | { onRemove?: undefined; removeLabel?: undefined };

export type TagProps = {
  children: ReactNode;
  /** The tag is applied — a filter that is on. */
  active?: boolean;
  onClick?: () => void;
} & Removable;

/**
 * A filter the reader can turn on, off, or take away.
 *
 * **No screen uses this yet** (SPEC-0062 §b).
 *
 * It is neither a `Chip` (a status the eye stops on) nor a `Badge` (a count
 * riding along): a tag is the only one of the three you can PRESS.
 *
 * **The container is never the button, even when the tag is clickable.** The
 * design system nests the remove control inside the pressable body, which is
 * a button inside a button — invalid markup that browsers resolve by dropping
 * one of them, and the one they drop is not predictable. So the two controls
 * are siblings inside a plain wrapper, and the remove control carries its own
 * name: `×` is a symbol, and a screen reader reads it as one.
 */
export function Tag(props: TagProps) {
  // NOT destructured: `onRemove`/`removeLabel` are a discriminated pair, and
  // pulling them apart loses the narrowing that makes the label a `string`.
  const { children, active = false, onClick } = props;
  return (
    <span
      className={`inline-flex h-7 items-center gap-2 border px-2.5 text-copy-2xs transition-colors ${
        active
          ? "border-accent bg-accent-fill text-accent"
          : "border-hairline-hi bg-panel text-body"
      }`}
    >
      {onClick === undefined ? (
        children
      ) : (
        <button
          type="button"
          aria-pressed={active}
          onClick={onClick}
          className="text-inherit"
        >
          {children}
        </button>
      )}
      {props.onRemove !== undefined && (
        <button
          type="button"
          aria-label={props.removeLabel}
          onClick={props.onRemove}
          className="font-mono text-copy-2xs opacity-70 hover:opacity-100"
        >
          ×
        </button>
      )}
    </span>
  );
}
