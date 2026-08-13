import { useId, type ReactNode } from "react";

export interface DialogProps {
  open: boolean;
  /** The dialog's own heading, and its accessible name. */
  title: string;
  /** A mono kicker above the title. */
  label?: string;
  children: ReactNode;
  /** The actions, in reading order. The last one is the primary. */
  footer?: ReactNode;
  onClose: () => void;
}

/**
 * A question the screen behind cannot answer.
 *
 * **No screen uses this yet** (SPEC-0062 §b) — the one destructive confirmation
 * the app has (erase my data) is inline, and moving it is a decision about that
 * flow rather than a consequence of this port.
 *
 * `aria-labelledby` points at the real heading rather than repeating the title
 * in an `aria-label`: two copies of a name drift, and only one of them is
 * visible to catch it.
 *
 * **Escape closes while focus is inside the dialog, and the scrim closes.**
 * Both are the same promise — a modal with no way out except a button is a trap
 * for anyone who opened it by accident. The limit is stated rather than hidden:
 * a key pressed while focus is still on the page BEHIND does not reach this
 * handler, because catching that needs a document-level listener and this
 * package may not touch the document. Moving focus into the dialog on open, and
 * trapping it there, is the consuming app's job for the same reason.
 */
export function Dialog({
  open,
  title,
  label,
  children,
  footer,
  onClose,
}: DialogProps) {
  const titleId = useId();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-6"
      onClick={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        // The scrim closes; the panel must not. Without this, every click
        // inside the dialog would dismiss it.
        onClick={(event) => event.stopPropagation()}
        className="flex w-[520px] max-w-full flex-col border border-hairline bg-panel"
      >
        <div
          className={`flex flex-col gap-3 p-6 ${footer === undefined ? "" : "border-b border-hairline"}`}
        >
          {label !== undefined && (
            <span className="font-mono text-label-sm tracking-label text-dim uppercase">
              {label}
            </span>
          )}
          <h2 id={titleId} className="font-serif text-verdict text-hi">
            {title}
          </h2>
          <div className="max-w-[66ch] text-copy-sm text-muted">{children}</div>
        </div>
        {footer !== undefined && (
          <div className="flex justify-end gap-3 p-6">{footer}</div>
        )}
      </div>
    </div>
  );
}
