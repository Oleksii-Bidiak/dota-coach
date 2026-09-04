import { useEffect, useRef, useState } from "react";

/**
 * The views a match page offers. ~~«Звіт», «Хронологія», «Подробиці»
 * (SPEC-0060, appended by SPEC-0061; «Стоп-кадри» left with SPEC-0072). The
 * URL grammar did not move when they landed or left, which is the property
 * that made both cheap.~~ **Superseded 2026-09-02 (Phase 1.5, D-20).** The
 * struck paragraph above was true from SPEC-0061 until this phase, and is
 * kept in place — struck, not deleted — so the change is recorded rather
 * than drifted.
 *
 * **The target set is now SIX** (D-20): «Звіт», «Хронологія», «Шкода»,
 * «Мітигація», «Хіл», «Ефекти». CONTEXT.md's D-20 spelled the third one
 * «Урон» (Valve's own tab name) — the visible label is «Шкода» instead,
 * because `glossary.test.ts` (SPEC-0075, founder correction 2026-08-18)
 * already governs that exact word for user-facing text; see `i18n.tsx`'s
 * `viewDamage` for the full reasoning. «Подробиці» BECOMES this view (the
 * SAME damage table, renamed — SPEC-0046's view already was this table).
 * ~~Only THREE ship here — «Мітигація», «Хіл» and «Ефекти» arrive in Phase
 * 1.9 with the finders they render — because this file's own «Кімната»
 * precedent forbids shipping a tab with no screen behind it: «a shipped tab
 * that does nothing is noise for however long that spec takes».
 * `routing.test.ts` asserts the three ids below AND asserts the three
 * Phase-1.9 ids are absent, so they cannot arrive by accident before their
 * content does — the same shape this file already used for `"room"`.~~
 * **Superseded 2026-09-04 (Phase 7, 07-08).** The three finders now have
 * content (`MitigationSection.tsx`, `HealingSection.tsx`,
 * `EffectsSection.tsx` plus their view wrappers) and ship in the same plan
 * as the routing edit — see the block below `MATCH_VIEW_IDS` for the current
 * state. The struck paragraph is kept in place, not deleted, so the wait it
 * describes is recorded rather than drifted.
 *
 * **«Мітигація» is RETIRED (07.1-05, D-08/D-10, founder ruling 2026-09-04).**
 * The target-set paragraph above named it as one of D-20's six — it shipped,
 * then was deleted eleven days later, on the founder's own reading of the
 * screen it produced (a stun landing ON a hero, called a protection window).
 * See the block below `MATCH_VIEW_IDS` for the retirement itself; this note
 * exists so the paragraph above is not read as still-current.
 *
 * **«Кімната» is deliberately absent** (founder, 2026-08-13). The room is a
 * large spec of its own and this row appends with no URL migration, so waiting
 * costs nothing. A `proposal` chip is honest inside Design; in a product
 * it is not. _The spec arrived (SPEC-0073, 2026-08-18): the room landed as an
 * ADDRESSED PAGE — `#/room/<token>` below — not a match view, exactly because
 * a room link must work for a guest who has no match page to stand on._
 */
// «frames» died with the freeze-frames layer (SPEC-0072): the reconstruction
// lives inside the report's episode cards, not as a view of its own. An old
// `#/match/<id>/frames` bookmark resolves to the report, like any unknown id.
//
// «breakdown» is RENAMED to «damage» (01.5-06, D-20): the same view, the
// Valve-tab spelling. `#/match/<id>/breakdown` is retired and resolves to the
// report via the `?? "report"` fallback below, unchanged — no redirect, no
// URL migration, exactly like an old `frames` bookmark.
//
// **«scoreboard» is ADDED, and goes FIRST** (Phase 7, D-07) — «Табло», the
// Dota-client parity floor. `1.5 D-20`'s six-view target plus this one is
// seven. The `?? "report"` fallback below needs no change: an id this array
// does not name still resolves to the report, on the same no-404 rule.
//
// **«mitigation», «healing» and «effects» are ADDED (Phase 7, 07-08).** The
// three finders relocated verbatim from the dissolved Phase 1.9 (`1.5
// D-06`…`D-18`) now have their own sections (`MitigationSection.tsx`,
// `HealingSection.tsx`, `EffectsSection.tsx`) and view wrappers
// (`MatchMitigationView.tsx`, `MatchHealingView.tsx`, `MatchEffectsView.tsx`)
// — the content this file's own «Кімната» precedent required before their
// ids could ship. `MATCH_VIEW_IDS` is now the full SEVEN — `1.5 D-20`'s six
// plus «Табло» — and `routing.test.ts`'s own «keeps the Phase-1.9 views out
// until they have content» case is the exact test 07-08 makes true rather
// than deletes.
//
// **«mitigation» is RETIRED (07.1-05, D-08/D-10, founder ruling 2026-09-04):**
// the same shape as «frames» and «breakdown» above — the id is removed from
// the array below, not renamed. The screen it named listed a stun landing ON
// a hero as a protection window (`lion_impale` on Doom, 0:14–0:16, while Doom
// was the one stunned); a name was not the defect, the number was not the
// thing. `summariseMitigation` (`packages/core`) survives as the effects
// matrix's raw material — only the VIEW, the section, the route and the
// scoreboard column are gone. An old `#/match/<id>/mitigation` bookmark
// resolves to the report via the same `?? "report"` fallback below, unchanged
// — no redirect, no URL migration, exactly like the other two retired ids.
export const MATCH_VIEW_IDS = [
  "scoreboard",
  "report",
  "timeline",
  "damage",
  "healing",
  "effects",
] as const;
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

/**
 * A route's IDENTITY — the fields that name a genuinely different place to
 * be, as opposed to the same place reached by a different fragment spelling.
 * `useHashRoute`'s own comment already records that the fragment can change
 * without the place changing (the sign-in exchange's `replaceState`), which
 * is exactly the case `useScrollResetOnRoute` below must not fire on.
 */
function routeIdentity(route: Route): string {
  switch (route.name) {
    case "surface":
      return `surface:${route.surface}`;
    case "match":
      return `match:${route.matchId}:${route.viewId}`;
    case "room":
      return `room:${route.token}`;
    case "topic":
      return `topic:${route.topicId}`;
    case "admin":
    case "learn":
    case "design":
      return route.name;
  }
}

/**
 * Scrolls to the top on a change of the route's IDENTITY (SPEC-0083,
 * REPORT-04) — a different `name`, `surface`, `matchId`, `viewId`, `token` or
 * `topicId`. This is the structural fix for the founder's «розгортка
 * відкривається в КІНЦІ сторінки» complaint's other half: expand-in-place
 * (`ReportView.tsx`'s `<details>` rows) removes the in-page scroll entirely;
 * this hook handles the other case — switching between a match's views
 * (`#/match/<id>/report` ↔ `.../timeline` ↔ `.../breakdown`) used to leave the
 * reader wherever the previous view's scroll position happened to be.
 *
 * Not keyed on every `hashchange`: the sign-in exchange rewrites the fragment
 * with `replaceState` (see `useHashRoute`'s own comment), and scrolling on
 * that would fight a flow that never asked to move. The very FIRST render is
 * skipped entirely — there is nothing to reset on arrival, and scrolling on
 * mount would fight a deep link a reader followed on purpose.
 *
 * **Known limitation, by design, not an oversight: browser back/forward is
 * NOT handled.** The browser already restores scroll position on a history
 * pop, and overriding that would trade one navigation annoyance for a worse
 * one. Distinguishing a push from a pop needs a `popstate` listener, which is
 * a bigger change than this complaint justifies — recorded as an open line in
 * `docs/specs/0083-report-information-architecture.md` § Non-goals.
 */
export function useScrollResetOnRoute(route: Route): void {
  const identity = routeIdentity(route);
  const previousIdentity = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (
      previousIdentity.current !== undefined &&
      previousIdentity.current !== identity
    ) {
      window.scrollTo({ top: 0 });
    }
    previousIdentity.current = identity;
  }, [identity]);
}
