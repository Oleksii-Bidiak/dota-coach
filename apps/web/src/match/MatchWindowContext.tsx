import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { MatchViewId } from "../routing";

/**
 * The page-wide time window (Phase 7.1, `07.1-CONTEXT.md` D-07, ROADMAP
 * criterion 8) — «pick a window once and every view answers for it». This
 * codebase's FIRST page-scoped `createContext` — every other provider
 * (`LocaleProvider`/`ThemeProvider`/`AccountProvider`) mounts at the app
 * root; `MatchWindowProvider` is scoped to `MatchPage.tsx` on purpose, so the
 * window resets on leaving the match page (D-07 asks for "page-wide", not
 * "session-wide") — see `07.1-PATTERNS.md` § No Analog Found, which names
 * this scoping choice explicitly rather than letting the next reader treat
 * it as a routine, precedented pattern.
 *
 * Shape copied from `theme.tsx`: a working default on `createContext` so a
 * component rendered outside the provider still renders (never a throw), a
 * `useMemo`d value object, a plain `useXxx()` hook wrapping the context read.
 */

/**
 * Which views answer for the window — extended one entry per adopting view
 * (07.1-07 «Шкода», 07.1-08 «Лікування»). A control that changes nothing on
 * the view a reader is looking at teaches that the product ignores its own
 * inputs, so the slider renders ONLY for the views named here.
 *
 * Since 07.1-06.7 an adopting view renders `MatchWindowSlider` ITSELF, inside
 * its own pinned band, rather than `MatchPage` painting it above the view:
 * two `position: sticky` rows at the same offset land on top of each other,
 * so pinning the window beside the lens means putting them in one band, and
 * the only place that band can hold both is inside the view. Adding an entry
 * here is therefore half of adopting the window; rendering the slider in the
 * new view's own band is the other half.
 */
export const WINDOWED_VIEW_IDS: readonly MatchViewId[] = [
  "effects",
  "damage",
  "healing",
];

export interface MatchWindowBounds {
  fromSeconds: number;
  toSeconds: number;
}

interface MatchWindowContextValue {
  /** Moves on every slider pixel — drives only the printed label. */
  liveWindow: MatchWindowBounds;
  /**
   * Moves once per gesture (debounced) — the ONLY value that may enter a
   * query key. `undefined` until the reader touches the slider: the whole
   * match is answered by sending NO window at all (the byte-identical
   * unwindowed request), not by explicitly sending the match's own full
   * bounds — a live value in the key would be a request per pixel, and an
   * untouched slider should cost nothing extra on the wire either.
   */
  committedWindow: MatchWindowBounds | undefined;
  /** The match's own bounds — the slider's min/max. */
  matchBounds: MatchWindowBounds;
  setLiveWindow: (window: MatchWindowBounds) => void;
}

const INERT_BOUNDS: MatchWindowBounds = { fromSeconds: 0, toSeconds: 0 };

const MatchWindowContext = createContext<MatchWindowContextValue>({
  liveWindow: INERT_BOUNDS,
  committedWindow: undefined,
  matchBounds: INERT_BOUNDS,
  setLiveWindow: () => undefined,
});

/** Debounced, not release-triggered: a native range input's pointer/touch
 * capture behaviour is inconsistent across browsers, and a fixed delay after
 * the last change event is both simpler and just as effective at collapsing
 * a drag gesture into one commit. */
const COMMIT_DEBOUNCE_MS = 300;

export function MatchWindowProvider({
  matchBounds,
  children,
}: {
  matchBounds: MatchWindowBounds;
  children: ReactNode;
}) {
  const [liveWindow, setLiveWindowState] =
    useState<MatchWindowBounds>(matchBounds);
  const [committedWindow, setCommittedWindow] = useState<
    MatchWindowBounds | undefined
  >(undefined);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The match's real bounds usually arrive after first paint (a query
  // resolving). Follow them into `liveWindow` for display ONLY while the
  // reader has not touched the slider yet — once touched, the reader's own
  // choice owns the live value and must not be silently overwritten by a
  // late-arriving bounds update.
  const touchedRef = useRef(false);

  // Keyed on the two primitive bounds, not `matchBounds`'s own object
  // identity — the caller (`MatchPage.tsx`) builds a fresh object literal
  // every render, and depending on identity would re-run this on every
  // parent render rather than only when the bounds' actual VALUE changes.
  useEffect(() => {
    if (touchedRef.current) return;
    setLiveWindowState(matchBounds);
  }, [matchBounds.fromSeconds, matchBounds.toSeconds]);

  useEffect(
    () => () => {
      if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    },
    [],
  );

  const setLiveWindow = useCallback((next: MatchWindowBounds) => {
    touchedRef.current = true;
    setLiveWindowState(next);
    if (timerRef.current !== undefined) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCommittedWindow(next);
    }, COMMIT_DEBOUNCE_MS);
  }, []);

  const value = useMemo(
    () => ({ liveWindow, committedWindow, matchBounds, setLiveWindow }),
    [liveWindow, committedWindow, matchBounds, setLiveWindow],
  );

  return (
    <MatchWindowContext.Provider value={value}>
      {children}
    </MatchWindowContext.Provider>
  );
}

export function useMatchWindow(): MatchWindowContextValue {
  return useContext(MatchWindowContext);
}
