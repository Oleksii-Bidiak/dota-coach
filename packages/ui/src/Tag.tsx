import type { ReactNode } from "react";

export interface TagProps {
  children: ReactNode;
  /** The tag is applied — a filter that is on. */
  active?: boolean;
  onClick?: () => void;
  /** Present ⇒ a remove control appears, with this as its accessible name. */
  onRemove?: () => void;
  removeLabel?: string;
}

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
export function Tag({
  children,
  active = false,
  onClick,
  onRemove,
  removeLabel,
}: TagProps) {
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
      {onRemove !== undefined && (
        <button
          type="button"
          aria-label={removeLabel ?? "×"}
          onClick={onRemove}
          className="font-mono text-copy-2xs opacity-70 hover:opacity-100"
        >
          ×
        </button>
      )}
    </span>
  );
}
