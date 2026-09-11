import type { ReactNode } from "react";

import { Chip, type ChipTone } from "./Chip";

export interface ShellChip {
  label: string;
  tone: ChipTone;
}

/**
 * One destination in the shell's navigation.
 *
 * `href` is a LOCATION, not a tag name. The rule this package lives under bans
 * `as="li"` because an element name means nothing off the web — a destination
 * does, and a React Native port maps it onto its navigator instead of dropping
 * it. The shell decides how a destination is drawn; the caller never does.
 */
export interface ShellNavItem {
  /** Stable id. What it means is the caller's business — a surface, a view. */
  id: string;
  label: string;
  href: string;
}

interface AppShellBaseProps {
  /**
   * The product mark. A prop rather than a constant because the name is
   * deferred (ADR-0018), and a prop rather than a dictionary key because a
   * wordmark is not language — it reads the same in every locale.
   */
  wordmark: string;
  /** This page's own name. Rendered as the document's only `h1`. */
  screenName: string;
  /**
   * Right-aligned mono line — an account, or a match and its clock, role and
   * bracket. Most surfaces have none.
   */
  context?: string;
  chips?: ShellChip[];
  /** The app's top-level surfaces. */
  surfaces: ShellNavItem[];
  /**
   * Absent on a page that is not a surface — then nothing is marked current,
   * which is the truth rather than an arbitrary highlight.
   */
  currentSurfaceId?: string;
  /** Accessible name of the surface nav. A prop: this package holds no dictionary. */
  surfacesLabel: string;
  /** Chrome the shell must not know about — the locale toggle, a link, later a theme toggle. */
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * Views arrive as a complete set or not at all.
 *
 * The union is what makes "a shell with no views" the DEFAULT shape — three of
 * the app's surfaces have none — while still forcing an accessible name on the
 * second navigation when views do exist. Two unlabelled `nav` landmarks on one
 * page are indistinguishable to a screen reader, and this makes that a compile
 * error rather than something a review has to remember.
 */
type AppShellViewProps =
  | { views?: undefined; currentViewId?: undefined; viewsLabel?: undefined }
  | { views: ShellNavItem[]; currentViewId: string; viewsLabel: string };

/**
 * A SECOND level of views, and the controls that belong with them, in one
 * band that stays on screen (founder ruling 2026-09-11).
 *
 * The match page's views used to be one flat row of six, mixing three kinds
 * of thing: a summary («Табло»), a text («Звіт»), a time axis
 * («Хронологія») and three matrices over three streams. His own structure:
 * the first three stay at the top and the three matrices move inside a
 * fourth entry, «Подробиці». That is a view of a view — the same
 * surface/view distinction this component already enforces, applied one
 * level down.
 *
 * **`pinned` rides in the SAME sticky wrapper as this row**, and that is the
 * whole reason the slot exists rather than the caller pinning its own
 * controls: two `position: sticky` boxes at the same offset in one scroll
 * context land on top of each other, so «the tabs and the lens stay together»
 * can only mean «they are one box». The caller decides WHAT stays — this
 * component has no opinion about a hero rail or a time window and takes no
 * prop naming one.
 *
 * Same union discipline as `views`: a sub-row arrives with its accessible
 * name or it does not compile. `pinned` alone, with no sub-views, is
 * deliberately allowed — a screen can pin controls without having a second
 * navigation.
 */
type AppShellSubViewProps =
  | {
      subViews?: undefined;
      currentSubViewId?: undefined;
      subViewsLabel?: undefined;
    }
  | {
      subViews: ShellNavItem[];
      currentSubViewId: string;
      subViewsLabel: string;
    };

export type AppShellProps = AppShellBaseProps &
  AppShellViewProps &
  AppShellSubViewProps & {
    /** Controls that stay on screen beside the sub-view row — the caller's own node. */
    pinned?: ReactNode;
  };

const RAIL_ROW = "mx-auto flex w-full max-w-[1080px] flex-wrap items-center";

function NavRow({
  label,
  items,
  currentId,
  emphasis,
}: {
  label: string;
  items: ShellNavItem[];
  currentId?: string;
  /** Surfaces read as the app's spine; views are a quieter row beneath it. */
  emphasis: "surface" | "view";
}) {
  // 07.1-06.7 (founder, 2026-09-10: «вони тупо не такі, як на макеті») — the
  // two rows now carry the approved canvas's own two treatments instead of
  // both being a row of coloured words.
  //
  // A SURFACE is a place you are in, so it is a filled block with an accent
  // edge on its leading side. A VIEW is a way of looking at what you already
  // have, so it is underlined by the accent and sits flush on the header's
  // own bottom hairline. Neither uses the accent as INK for the current
  // item: `packages/ui/CLAUDE.md` — the accent is a button, a link, a focus
  // ring or a glow, and it was doing the job of «you are here», which is
  // what a mark is for.
  const isSurface = emphasis === "surface";
  return (
    <nav
      aria-label={label}
      className={`flex flex-wrap ${isSurface ? "gap-0.5" : "gap-6"}`}
    >
      {items.map((item) => {
        const isCurrent = item.id === currentId;
        const mark = isSurface
          ? `border-l-2 px-2.5 py-1 ${
              isCurrent
                ? "border-accent bg-raised text-hi"
                : "border-transparent text-dim hover:text-hi"
            }`
          : // The tab's own bottom border lands ON the header's hairline: the
            // row is padded at the top only, so `pb-2.5` here reaches it.
            `border-b-2 pb-2.5 ${
              isCurrent
                ? "border-accent text-hi"
                : "border-transparent text-dim hover:text-hi"
            }`;
        return (
          <a
            key={item.id}
            href={item.href}
            aria-current={isCurrent ? "page" : undefined}
            className={`font-mono ${
              isSurface
                ? "text-label tracking-label"
                : "text-label-sm tracking-label-sm"
            } uppercase transition-colors ${mark}`}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}

/**
 * The shell every product screen shares (SPEC-0060): a mono rail, a row of app
 * surfaces, optionally a row of views on this page's subject, and a 1080
 * container whose panels are separated by a hairline rather than a gap.
 *
 * **Surfaces and views are different things, and the shell is where that is
 * enforced.** A surface is a place in the app; a view is a way of looking at
 * one subject. Collapsing them is what makes a navigation grow by one entry
 * every time a data layer is added — which is the whole reason this component
 * exists rather than a second row of links in a header.
 */
export function AppShell(props: AppShellProps) {
  // The view props are read off `props` rather than destructured: destructuring
  // splits the discriminated union into three independent `| undefined` values,
  // and the compile-time guarantee that a view row carries a label goes with it.
  const {
    wordmark,
    screenName,
    context,
    chips = [],
    surfaces,
    currentSurfaceId,
    surfacesLabel,
    actions,
    children,
  } = props;
  // Read off `props` for the same reason the view props are: destructuring
  // splits the union into independent `| undefined` values and the guarantee
  // that a sub-row carries a label goes with it.
  const hasSubViews = props.subViews !== undefined && props.subViews.length > 0;
  return (
    <div className="dc-grain flex min-h-screen flex-col text-body">
      <header className="border-b border-hairline bg-panel">
        <div className={`${RAIL_ROW} gap-5 px-4 py-3.5 sm:px-8`}>
          <span className="font-mono text-label font-bold tracking-label text-hi">
            {wordmark}
          </span>
          <h1 className="font-mono text-label tracking-label-sm text-body uppercase">
            {screenName}
          </h1>
          {context !== undefined && (
            <span className="flex-1 text-right font-mono text-label tracking-label-sm text-dim">
              {context}
            </span>
          )}
          {chips.map((chip) => (
            <Chip key={chip.label} tone={chip.tone}>
              {chip.label}
            </Chip>
          ))}
          {actions !== undefined && (
            <span className={context === undefined ? "ml-auto" : undefined}>
              {actions}
            </span>
          )}
        </div>
        <div
          className={`${RAIL_ROW} border-t border-hairline px-4 py-2 sm:px-8`}
        >
          <NavRow
            label={surfacesLabel}
            items={surfaces}
            currentId={currentSurfaceId}
            emphasis="surface"
          />
        </div>
        {/* No views ⇒ no second row at all. An empty labelled landmark would be
            a promise of navigation that is not there. */}
        {props.views !== undefined && props.views.length > 0 && (
          <div
            className={`${RAIL_ROW} border-t border-hairline px-4 pt-2.5 sm:px-8`}
          >
            <NavRow
              label={props.viewsLabel}
              items={props.views}
              currentId={props.currentViewId}
              emphasis="view"
            />
          </div>
        )}
      </header>
      {/* The band that stays (founder ruling 2026-09-11). Deliberately OUTSIDE
          the header: the header scrolls away — a wordmark and a row of
          surfaces are not what a reader needs while reading a long table —
          and this band takes its place at the top. `dc-grain` rather than a
          flat fill, or an opaque patch inside a grained page reads as a box
          floating over it; the hairline is the only edge it draws, exactly as
          the approved canvas does.

          Rendered only when there is something to put in it, so a screen with
          neither sub-views nor pinned controls is byte-identical to before. */}
      {(hasSubViews || props.pinned !== undefined) && (
        <div className="dc-grain sticky top-0 z-10 border-b border-hairline">
          <div className={`${RAIL_ROW} gap-x-8 gap-y-3 px-4 py-2.5 sm:px-8`}>
            {hasSubViews && (
              <NavRow
                label={props.subViewsLabel}
                items={props.subViews}
                currentId={props.currentSubViewId}
                emphasis="view"
              />
            )}
            {props.pinned !== undefined && (
              <div className="min-w-0 flex-1">{props.pinned}</div>
            )}
          </div>
        </div>
      )}
      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col gap-8 px-4 pt-6 pb-30 sm:px-8">
        {children}
      </main>
    </div>
  );
}
