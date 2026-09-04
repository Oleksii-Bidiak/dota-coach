import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  MATCH_VIEW_IDS,
  matchHref,
  parseHashRoute,
  roomHref,
  useScrollResetOnRoute,
  type MatchViewId,
  type Route,
} from "./routing";

const MATCHES = { name: "surface", surface: "matches" };

describe("parseHashRoute", () => {
  it("resolves an empty fragment to the default surface", () => {
    expect(parseHashRoute("")).toEqual(MATCHES);
    expect(parseHashRoute("#/")).toEqual(MATCHES);
  });

  it("accepts both spellings of the operator console", () => {
    // `#admin` is documented in SPEC-0011 and the RUNBOOK and sits in the
    // operator's bookmarks; `#/admin` is the shape every later route uses.
    expect(parseHashRoute("#admin")).toEqual({ name: "admin" });
    expect(parseHashRoute("#/admin")).toEqual({ name: "admin" });
  });

  it("resolves the curriculum index and a topic", () => {
    expect(parseHashRoute("#/learn")).toEqual({ name: "learn" });
    expect(parseHashRoute("#/learn/towers")).toEqual({
      name: "topic",
      topicId: "towers",
    });
  });

  it("treats a Steam sign-in code as the default surface, never as a route", () => {
    // The fragment is a credential transport. Rendering a 404 here would put
    // an error page in the middle of a successful sign-in.
    expect(parseHashRoute("#code=abc123")).toEqual(MATCHES);
  });

  it("falls back to the default surface for anything unrecognised — no 404", () => {
    expect(parseHashRoute("#nonsense")).toEqual(MATCHES);
    expect(parseHashRoute("#/learn/")).toEqual(MATCHES);
    expect(parseHashRoute("#/learn/towers/extra")).toEqual(MATCHES);
  });

  it("rejects a topic id outside the allowed shape", () => {
    // Ids come from committed content, so anything else is a typo or a probe;
    // the index screen is a better answer than a blank topic.
    expect(parseHashRoute("#/learn/Towers")).toEqual(MATCHES);
    expect(parseHashRoute("#/learn/../secrets")).toEqual(MATCHES);
  });
});

describe("parseHashRoute — the surfaces (SPEC-0060)", () => {
  it("resolves the three surfaces", () => {
    expect(parseHashRoute("#/progress")).toEqual({
      name: "surface",
      surface: "progress",
    });
    expect(parseHashRoute("#/subscription")).toEqual({
      name: "surface",
      surface: "subscription",
    });
  });

  it("lands the old focus bookmark on the surface that now contains it", () => {
    // A resolution, not a redirect: no history entry, no flash, and the URL
    // still lands on the content it named.
    expect(parseHashRoute("#/focus")).toEqual({
      name: "surface",
      surface: "progress",
    });
  });
});

describe("parseHashRoute — the match page (SPEC-0060)", () => {
  it("defaults a bare match id to the report view", () => {
    expect(parseHashRoute("#/match/8865035960")).toEqual({
      name: "match",
      matchId: 8865035960,
      viewId: "report",
    });
  });

  it("accepts a named view", () => {
    expect(parseHashRoute("#/match/8865035960/report")).toEqual({
      name: "match",
      matchId: 8865035960,
      viewId: "report",
    });
  });

  it("resolves an unknown view to the report — the no-404 rule, one level down", () => {
    expect(parseHashRoute("#/match/8865035960/nonsense")).toEqual({
      name: "match",
      matchId: 8865035960,
      viewId: "report",
    });
  });

  it("refuses a match id that cannot survive the round trip", () => {
    // A thirty-digit fragment parses to a finite number that is not the one in
    // the URL, and it would reach a query key and an API call unchallenged.
    expect(parseHashRoute("#/match/abc")).toEqual(MATCHES);
    expect(parseHashRoute("#/match/999999999999999999999999999999")).toEqual(
      MATCHES,
    );
    expect(parseHashRoute("#/match/0")).toEqual(MATCHES);
  });

  it("builds the fragment it parses", () => {
    expect(parseHashRoute(matchHref(8865035960, "report"))).toEqual({
      name: "match",
      matchId: 8865035960,
      viewId: "report",
    });
  });
});

describe("parseHashRoute — the room page (SPEC-0073)", () => {
  // What our mint actually emits: 32 random bytes as base64url, 43 chars.
  const TOKEN = "a".repeat(43);

  it("resolves a room link — an addressed page, not a surface or a view", () => {
    expect(parseHashRoute(`#/room/${TOKEN}`)).toEqual({
      name: "room",
      token: TOKEN,
    });
  });

  it("builds the fragment it parses", () => {
    expect(parseHashRoute(roomHref(TOKEN))).toEqual({
      name: "room",
      token: TOKEN,
    });
  });

  it("falls back to the default surface when the token fails the shape", () => {
    // A malformed fragment is not a room. A WELL-FORMED but revoked token is
    // the page's business — it renders the API's 404 in-page instead.
    expect(parseHashRoute("#/room/short")).toEqual(MATCHES);
    expect(parseHashRoute("#/room/has spaces in it aaaaaaaaaa")).toEqual(
      MATCHES,
    );
    expect(parseHashRoute(`#/room/${TOKEN}/extra`)).toEqual(MATCHES);
    expect(parseHashRoute("#/room/")).toEqual(MATCHES);
  });
});

describe("MATCH_VIEW_IDS — the view row (SPEC-0061, renamed by 01.5-06, «Табло» added by Phase 7 D-07, filled to seven by 07-08, «mitigation» retired by 07.1-05)", () => {
  it("names exactly the six views shipped so far", () => {
    // Named rather than counted, and «room» is the reason. It was the one
    // view the founder drew and deliberately left out — and when its spec
    // landed (SPEC-0073) it arrived as an ADDRESSED PAGE, `#/room/<token>`,
    // not as a view: a room link must work for a guest who has no match page
    // to stand on. The pin now guards that it never becomes a view.
    expect(MATCH_VIEW_IDS).toEqual([
      "scoreboard",
      "report",
      "timeline",
      "damage",
      "healing",
      "effects",
    ]);
    expect(MATCH_VIEW_IDS).not.toContain("room");
    // Retired 07.1-05 (D-08/D-10) — see the case below for the round-trip
    // an old bookmark still gets.
    expect(MATCH_VIEW_IDS).not.toContain("mitigation");
  });

  it("puts «Табло» first — D-07's «first in the row»", () => {
    // Asserted as an index rather than the whole-array equality above, so a
    // later plan adding an eighth id does not have to touch this line too.
    expect(MATCH_VIEW_IDS[0]).toBe("scoreboard");
  });

  it("ships the Phase-1.9 finder views now that they have content (Phase 7, 07-08)", () => {
    // Until 07-08, D-20's other three ids were deliberately absent — the
    // same shape this file uses for «room» — because a shipped tab with no
    // screen behind it is noise. 07-08 built `HealingSection.tsx` and
    // `EffectsSection.tsx` plus their view wrappers, so this case is now the
    // INVERSE of what it asserted before: each id is present, and
    // round-trips through `matchHref`/`parseHashRoute` like every other
    // view. The third, «mitigation», shipped alongside them and was retired
    // eleven days later (07.1-05) — see the case below for its own
    // round-trip, now to the report rather than to itself.
    for (const nowShipped of ["healing", "effects"] as const) {
      expect(MATCH_VIEW_IDS).toContain(nowShipped);
      expect(parseHashRoute(matchHref(8865035960, nowShipped))).toEqual({
        name: "match",
        matchId: 8865035960,
        viewId: nowShipped,
      });
    }
  });

  it("resolves the retired «mitigation» id to the report — the same fallback the other two retired ids already use (07.1-05, D-08/D-10)", () => {
    // Not a redirect: the fragment `matchHref` would have built for this id
    // before the retirement round-trips through the SAME `?? "report"`
    // fallback every unnamed id already uses — no 404, no special case.
    expect(parseHashRoute("#/match/8865035960/mitigation")).toEqual({
      name: "match",
      matchId: 8865035960,
      viewId: "report",
    });
  });

  it("resolves «Табло» at the founder's own probe match", () => {
    expect(parseHashRoute("#/match/8978267656/scoreboard")).toEqual({
      name: "match",
      matchId: 8978267656,
      viewId: "scoreboard",
    });
  });

  it("round-trips every view through its own address", () => {
    for (const viewId of MATCH_VIEW_IDS) {
      expect(parseHashRoute(matchHref(8865035960, viewId))).toEqual({
        name: "match",
        matchId: 8865035960,
        viewId,
      });
    }
  });

  it("still lands «Кімната» on the report rather than on a 404", () => {
    // The no-404 rule, one level down: an unknown view is the report. The
    // room lives at `#/room/<token>` (SPEC-0073), so `#/match/<id>/room`
    // remains an address that names nothing — and keeps landing somewhere.
    expect(parseHashRoute("#/match/8865035960/room")).toEqual({
      name: "match",
      matchId: 8865035960,
      viewId: "report",
    });
  });
});

describe("useScrollResetOnRoute (SPEC-0083, REPORT-04)", () => {
  const matchRoute = (viewId: MatchViewId): Route => ({
    name: "match",
    matchId: 8865035960,
    viewId,
  });
  const surfaceRoute = (surface: "matches" | "progress"): Route => ({
    name: "surface",
    surface,
  });

  beforeEach(() => {
    // jsdom does not implement layout, so nothing genuinely scrolls — this
    // stubs the call itself rather than pretending a real scroll happened.
    window.scrollTo = vi.fn();
  });

  it("does not scroll on the very first render — there is nothing to reset on arrival", () => {
    renderHook(({ route }) => useScrollResetOnRoute(route), {
      initialProps: { route: matchRoute("report") },
    });
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("scrolls to the top on a route identity change", () => {
    const { rerender } = renderHook(
      ({ route }) => useScrollResetOnRoute(route),
      { initialProps: { route: matchRoute("report") } },
    );
    rerender({ route: matchRoute("timeline") });
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("does not scroll when the fragment changes without the identity changing", () => {
    const { rerender } = renderHook(
      ({ route }) => useScrollResetOnRoute(route),
      { initialProps: { route: matchRoute("report") } },
    );
    // A fresh object with the same matchId/viewId — the identity a route
    // change actually names, not the object reference (`useHashRoute`'s own
    // comment: the sign-in exchange rewrites the fragment via `replaceState`
    // without the place changing).
    rerender({ route: matchRoute("report") });
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("scrolls on a surface change and stays quiet across a same-surface rerender", () => {
    const { rerender } = renderHook(
      ({ route }) => useScrollResetOnRoute(route),
      { initialProps: { route: surfaceRoute("matches") } },
    );
    rerender({ route: surfaceRoute("matches") });
    expect(window.scrollTo).not.toHaveBeenCalled();
    rerender({ route: surfaceRoute("progress") });
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(window.scrollTo).toHaveBeenCalledTimes(1);
  });
});
