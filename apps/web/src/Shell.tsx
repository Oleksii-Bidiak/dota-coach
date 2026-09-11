import { AppShell, type ShellChip, type ShellNavItem } from "@dotacoach/ui";
import type { ReactNode } from "react";

import { LocaleToggle } from "./components/LocaleToggle";
import { ThemeToggle } from "./components/ThemeToggle";
import { useUiStrings } from "./i18n";
import type { MatchViewId, SurfaceId } from "./routing";

/**
 * The wordmark. A literal rather than a dictionary key: it reads the same in
 * every locale, and the NAME itself is still deferred (ADR-0018), so this is
 * the one place that changes when the product is finally named.
 */
const WORDMARK = "DOTACOACH";

export interface ShellProps {
  /** The page's own name — the rail's mono label and the document's only h1. */
  screenName: string;
  context?: string;
  chips?: ShellChip[];
  /** Absent on a page that is not a surface, e.g. the curriculum. */
  currentSurfaceId?: SurfaceId;
  views?: ShellNavItem[];
  currentViewId?: string;
  /**
   * A SECOND level of views and the controls pinned beside them (founder
   * ruling 2026-09-11) — the match page`s three detail matrices under
   * «Подробиці». Absent everywhere else, which is why nothing about the
   * other surfaces changes.
   */
  subViews?: ShellNavItem[];
  currentSubViewId?: MatchViewId;
  pinned?: ReactNode;
  children: ReactNode;
}

/**
 * The app's side of the shell: it knows the three surfaces, the dictionary and
 * the locale toggle; `packages/ui` knows how a rail is drawn and nothing else.
 *
 * The surface row is CONSTANT, signed in or out. A navigation that appears and
 * disappears with a session teaches a visitor that the product changes shape;
 * a constant one whose surfaces explain their own signed-out state does not.
 */
export function Shell({
  screenName,
  context,
  chips,
  currentSurfaceId,
  views,
  currentViewId,
  subViews,
  currentSubViewId,
  pinned,
  children,
}: ShellProps) {
  const t = useUiStrings();
  const surfaces: ShellNavItem[] = [
    { id: "matches", label: t.surfaceMatches, href: "#/" },
    { id: "progress", label: t.surfaceProgress, href: "#/progress" },
    {
      id: "subscription",
      label: t.surfaceSubscription,
      href: "#/subscription",
    },
  ];
  const actions = (
    <span className="flex flex-wrap items-center gap-3">
      {/* The curriculum is a link, not a surface: it is the only thing on this
          app a signed-out visitor can actually use (SPEC-0016). */}
      <a href="#/learn" className="text-sm text-accent hover:text-accent-hover">
        {t.learnNav}
      </a>
      <LocaleToggle />
      <ThemeToggle />
    </span>
  );

  const viewProps =
    views === undefined || views.length === 0
      ? ({} as const)
      : ({
          views,
          currentViewId: currentViewId ?? views[0]!.id,
          viewsLabel: t.navMatchViews,
        } as const);

  // Same union discipline one level down: a sub-row arrives with its own
  // accessible name or it does not arrive. Two unlabelled navigations on one
  // page are indistinguishable to a screen reader, and this page would have
  // three.
  const subViewProps =
    subViews === undefined || subViews.length === 0
      ? ({} as const)
      : ({
          subViews,
          currentSubViewId: currentSubViewId ?? subViews[0]!.id,
          subViewsLabel: t.navMatchDetailViews,
        } as const);

  return (
    <AppShell
      wordmark={WORDMARK}
      screenName={screenName}
      context={context}
      chips={chips}
      surfaces={surfaces}
      currentSurfaceId={currentSurfaceId}
      surfacesLabel={t.navSurfaces}
      actions={actions}
      pinned={pinned}
      {...viewProps}
      {...subViewProps}
    >
      {children}
    </AppShell>
  );
}
