import { useEffect, useState } from "react";

/**
 * The views a match page offers — «Звіт», «Хронологія», «Розгортка»
 * (SPEC-0060, appended by SPEC-0061; «Стоп-кадри» left with SPEC-0072). The
 * URL grammar did not move when they landed or left, which is the property
 * that made both cheap.
 *
 * **«Кімната» is deliberately absent** (founder, 2026-08-13). The room is a
 * large spec of its own and this row appends with no URL migration, so waiting
 * costs nothing — while a shipped tab that does nothing is noise for however
 * long that spec takes. A `proposal` chip is honest inside Design; in a product
 * it is not. `routing.test.ts` names these three so the room cannot arrive by
 * accident before its spec does. _The spec arrived (SPEC-0073, 2026-08-18):
 * the room landed as an ADDRESSED PAGE — `#/room/<token>` below — not a match
 * view, exactly because a room link must work for a guest who has no match
 * page to stand on. The three-view pin stays._
 */
// «frames» died with the freeze-frames layer (SPEC-0072): the reconstruction
// lives inside the report's episode cards, not as a view of its own. An old
// `#/match/<id>/frames` bookmark resolves to the report, like any unknown id.
export const MATCH_VIEW_IDS = ["report", "timeline", "breakdown"] as const;
export type MatchViewId = (typeof MATCH_VIEW_IDS)[number];

/**
 * The app's top-level places. Surfaces only — everything about ONE match is a
 * VIEW on the match page, never a sibling of these (founder, 2026-08-13). The
 * curriculum is deliberately absent: it is a rail link, not a surface, because
 * it is the one thing a signed-out visitor uses.
 */
export type SurfaceId = "matches" | "progress" | "subscription";

/**
 * Where the app is (SPEC-0016 §A, rebuilt by SPEC-0060). A hash router rather
 * than a dependency: the alternative was a third ternary in `App.tsx`, which is
 * how a router gets written by accident.
 */
export type Route =
  | { name: "surface"; surface: SurfaceId }
  | { name: "match"; matchId: number; viewId: MatchViewId }
  | { name: "room"; token: string }
  | { name: "admin" }
  | { name: "learn" }
  | { name: "topic"; topicId: string }
  | { name: "design" };

const TOPIC_PATTERN = /^#\/learn\/([a-z0-9-]+)$/;
const MATCH_PATTERN = /^#\/match\/(\d+)(?:\/([a-z-]+))?$/;
// Our tokens are 43 chars of base64url; the bounds leave room, not meaning. A
// fragment that fails the shape is not a room and falls through to the
// default surface (the no-404 rule below) — a WELL-FORMED but revoked token
// must reach the page and render the API's 404 in-page instead.
const ROOM_PATTERN = /^#\/room\/([A-Za-z0-9_-]{20,64})$/;

const MATCHES: Route = { name: "surface", surface: "matches" };

/**
 * `#/design` renders the Claude Design mockups inside the real app, on real
 * tokens, with a frozen real report — so a layout can be judged at real widths
 * and in the real language before it becomes a spec.
 *
 * **Dev builds only.** The preview is the one place in the app where numbers do
 * not come from a live report, and a preview route that shipped would be the
 * most plausible way a mockup figure ever reached a user. In production the
 * fragment resolves to the default route, exactly like any other unknown hash,
 * and `App.tsx` guards the lazy import on this same constant so Rollup folds
 * the whole `design/` tree out of the bundle rather than merely stranding it
 * there — measured against `dist`, not assumed.
 */
export const DESIGN_PREVIEW_ENABLED = import.meta.env.DEV;

/**
 * Resolve a fragment to a route. Pure — the hook below owns the subscription.
 *
 * **An unrecognised fragment is the default surface, and there is no 404.** The
 * fragment is a credential transport, not only a location: a Steam sign-in
 * comes back as `#code=<…>`, which `AccountProvider` exchanges and then erases.
 * A router that rendered "unknown route" would put an error page in the middle
 * of a *successful* sign-in. **The same sentence decides the view fallback one
 * level down** — an unknown view on a real match is the report, not a 404 — and
 * the two are written together so a later reader cannot fix one and leave the
 * other looking like an oversight.
 *
 * `#admin` keeps its legacy spelling alongside `#/admin`: it is documented in
 * SPEC-0011 and `docs/RUNBOOK.md` and lives in the operator's bookmarks. The
 * hash is still not a security boundary — `OPERATOR_TOKEN` is.
 *
 * `#/focus` RESOLVES to the progress surface rather than redirecting to it: the
 * focus catalogue is a section of that surface now, so the old bookmark still
 * lands on the content it named, with no history entry and no flash.
 */
export function parseHashRoute(hash: string): Route {
  if (hash === "#admin" || hash === "#/admin") return { name: "admin" };
  if (hash === "#/learn") return { name: "learn" };
  if (hash === "#/progress" || hash === "#/focus")
    return { name: "surface", surface: "progress" };
  if (hash === "#/subscription")
    return { name: "surface", surface: "subscription" };
  if (hash === "#/design" && DESIGN_PREVIEW_ENABLED) return { name: "design" };

  const match = MATCH_PATTERN.exec(hash);
  if (match !== null) {
    const matchId = Number(match[1]);
    // A thirty-digit fragment parses to a finite-looking number that is not the
    // one in the URL, and it would travel into a query key and an API call
    // unchallenged. Anything that cannot survive the round trip is not a match.
    if (Number.isSafeInteger(matchId) && matchId > 0) {
      const requested = match[2];
      const viewId = MATCH_VIEW_IDS.find((id) => id === requested) ?? "report";
      return { name: "match", matchId, viewId };
    }
    return MATCHES;
  }

  const roomToken = ROOM_PATTERN.exec(hash)?.[1];
  if (roomToken !== undefined) return { name: "room", token: roomToken };

  const topicId = TOPIC_PATTERN.exec(hash)?.[1];
  if (topicId !== undefined) return { name: "topic", topicId };
  return MATCHES;
}

/** The fragment for a match view — one place, so links and tests cannot drift. */
export function matchHref(matchId: number, viewId: MatchViewId): string {
  return `#/match/${matchId}/${viewId}`;
}

/** The room link (SPEC-0073) — the same one-place rule as `matchHref`. */
export function roomHref(token: string): string {
  return `#/room/${token}`;
}

/**
 * The current route, kept in step with the address bar.
 *
 * Subscribing to `hashchange` is a deliberate behaviour change to the shipped
 * operator screen (SPEC-0016 §A): `App()` used to read the hash during render,
 * so editing the fragment did nothing until a reload.
 */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() =>
    parseHashRoute(typeof window === "undefined" ? "" : window.location.hash),
  );
  useEffect(() => {
    const sync = () => setRoute(parseHashRoute(window.location.hash));
    window.addEventListener("hashchange", sync);
    // The fragment can change between first render and this effect running —
    // the sign-in exchange erases `#code=` with replaceState, which fires no
    // hashchange event.
    sync();
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return route;
}
