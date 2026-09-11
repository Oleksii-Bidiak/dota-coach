import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { MatrixMode } from "@dotacoach/core";

import type { EffectsRosterEntry } from "../api";
import type { MatchViewId } from "../routing";

/**
 * The page-wide LENS on a match — which hero every detail view is read
 * through, and which of a cell's two numbers it reads (founder ruling
 * 2026-09-11). The two numbers are a magnitude and a tally on every stream;
 * what the magnitude MEANS is the view's own word — seconds on «Ефекти»,
 * damage on «Шкода».
 *
 * **Why it left the section it was born in.** The lens lived as local state
 * inside `EffectMatrixSection`, beside the section's own rail. The founder's
 * ruling of 2026-09-11 puts the detail tabs, the lens and the window in ONE
 * band that stays on screen, and that is not a styling choice: two
 * `position: sticky` boxes at the same offset in one scroll context land on
 * top of each other, so «together» can only mean «one box». The tabs are
 * `AppShell`'s, so the box is `AppShell`'s, so the lens has to be readable
 * from above the view — which is what a page-scoped provider is.
 *
 * It is also the honest shape independently of the band: «Шкода» and
 * «Лікування» are the same matrix over two other streams, and a reader who
 * picked Doom on one of them has not changed his mind by switching tabs. The
 * window (`MatchWindowContext`) already worked this way for exactly that
 * reason — «pick once and every view answers».
 *
 * Shape copied from `MatchWindowContext`, which copied it from `theme.tsx`: a
 * working default on `createContext` so a component rendered outside the
 * provider still renders rather than throwing, a `useMemo`d value object, and
 * a plain `useXxx()` hook wrapping the context read. Page-scoped on purpose —
 * mounted by `MatchPage`, so the lens resets on leaving the match.
 */

/** Which views are read through the lens — the three detail matrices (07.1-07, 07.1-08). */
export const LENS_VIEW_IDS: readonly MatchViewId[] = [
  "effects",
  "damage",
  "healing",
];

/**
 * Which hero the lens starts on: the roster entry marked as the viewer's,
 * else the first (07.1-06.2 Task 3 — the response names a DEFAULT, never a
 * filter). `undefined` only when the roster itself is empty.
 *
 * Exported because two callers need the same answer — `MatchPage`, which
 * feeds the provider, and the harness that mounts the provider beside a
 * section in tests. A second copy of this rule is how a test comes to pass
 * against a default the screen does not use.
 */
export function defaultLensHeroId(
  roster: readonly EffectsRosterEntry[],
): number | undefined {
  return (roster.find((entry) => entry.isViewer) ?? roster[0])?.heroId;
}

/**
 * D-02's toggle. The lens OWNS it — the reader picks a unit once for the
 * whole page — but it no longer DECLARES it: `packages/core`'s `matrixRow.ts`
 * is its one home since 07.1-07 Task 2, because the same union is what the
 * finder functions take and what every panel reads a cell through.
 */
export type { MatrixMode };

interface MatchLensContextValue {
  /**
   * The hero every detail view is read through. `undefined` only before a
   * roster has arrived — a match with no roster has no lens, and the views
   * say so themselves rather than being handed a fabricated hero id.
   */
  heroId: number | undefined;
  setHeroId: (heroId: number) => void;
  mode: MatrixMode;
  setMode: (mode: MatrixMode) => void;
}

const MatchLensContext = createContext<MatchLensContextValue>({
  heroId: undefined,
  setHeroId: () => undefined,
  mode: "magnitude",
  setMode: () => undefined,
});

export function MatchLensProvider({
  defaultHeroId,
  children,
}: {
  /**
   * The hero to start on — the roster entry marked as the viewer's, resolved
   * by the caller off the response it already holds. Arrives `undefined`
   * while that response is in flight and becomes a number when it lands,
   * which is why the reader's own choice is tracked separately below: a
   * default that arrives late must not overwrite a hero he has since picked.
   */
  defaultHeroId: number | undefined;
  children: ReactNode;
}) {
  const [chosenHeroId, setChosenHeroId] = useState<number | undefined>(
    undefined,
  );
  const [mode, setMode] = useState<MatrixMode>("magnitude");
  const heroId = chosenHeroId ?? defaultHeroId;
  const value = useMemo(
    () => ({ heroId, setHeroId: setChosenHeroId, mode, setMode }),
    [heroId, mode],
  );
  return (
    <MatchLensContext.Provider value={value}>
      {children}
    </MatchLensContext.Provider>
  );
}

export function useMatchLens(): MatchLensContextValue {
  return useContext(MatchLensContext);
}
