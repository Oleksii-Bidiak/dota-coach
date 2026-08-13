import type { ReactNode } from "react";

export interface QuoteProps {
  children: ReactNode;
  /** Who said it. A mono caption, so the quote itself keeps the serif voice. */
  cite?: string;
}

/**
 * Someone's own words, set apart.
 *
 * **No screen uses this yet** (SPEC-0062 §b). The obvious future consumer is
 * the player's story block, which currently renders inside a `Card` — moving it
 * is a decision about that block, not a side effect of this port.
 *
 * A `figure`/`figcaption` pair rather than a bare block: the attribution is
 * part of the quote, and that is the markup that says so.
 */
export function Quote({ children, cite }: QuoteProps) {
  return (
    <figure className="m-0">
      <blockquote className="m-0 max-w-[62ch] border-l-2 border-accent pl-5 text-quote text-body">
        {children}
      </blockquote>
      {cite !== undefined && (
        <figcaption className="mt-2 pl-5 font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {cite}
        </figcaption>
      )}
    </figure>
  );
}
