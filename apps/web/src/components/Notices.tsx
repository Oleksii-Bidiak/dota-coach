import { Card } from "@dotacoach/ui";
import type { ReactNode } from "react";

import { ApiError } from "../api";
import { useUiStrings } from "../i18n";

export function ErrorNote({ error }: { error: unknown }) {
  const t = useUiStrings();
  const message = error instanceof ApiError ? error.message : t.errorFallback;
  // The surface is a Card rather than a hand-rolled copy of one: this note used
  // to re-declare the negative tone inline, which is exactly how two warnings
  // end up different colours (.claude/rules/frontend.md). The wrapper carries
  // the role, per the documented pattern for elements packages/ui must not know
  // about.
  return (
    <div role="alert">
      <Card tone="negative" className="text-copy-sm text-negative">
        {message}
      </Card>
    </div>
  );
}

/**
 * A wait the app is doing, announced rather than only drawn. A polite live
 * region is what makes a screen reader say "Analyzing the match…" instead of
 * going quiet until the report appears.
 */
export function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" aria-live="polite" className="text-muted">
      {children}
    </p>
  );
}
