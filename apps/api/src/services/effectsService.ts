import {
  computeCoveragePair,
  defaultMatchWindow,
  summariseControlDurations,
  summariseEffectMatrix,
  type AbilityMatrix,
  type ControlDurationEntry,
  type MatchWindow,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";

/**
 * The match effects view (Phase 7, 07-06) — declared-vs-actual control
 * durations, hero→hero, for BOTH teams (`1.5 D-10`, `D-14`). On
 * `mitigationService.ts`'s template, same hard contract: **ZERO vendor
 * calls**. The match comes from the Postgres cache, the control-duration
 * entries from `match_replay_derived`'s `modifiers` column, and the absence
 * of either is a `coverage` answer rather than a fetch.
 *
 * `no-modifier-stream` is this endpoint's OWN union member, even though the
 * stream key it reads is the same one `mitigationService.ts` reads. A shared
 * type would make one endpoint's coverage answer silently govern the
 * other's — `controlDurations.ts` and `mitigationSummary.ts` already read
 * the same `modifiers` stream through two different, non-overlapping
 * questions, and their two services stay equally separate.
 *
 * **`unverified` passes through to the wire unchanged.** `controlDurations.ts`'s
 * own module comment explains why: ROADMAP criterion 5 requires the flag to
 * be STRUCTURAL, so a future referee flips `CONTROL_DURATION_UNVERIFIED` in
 * exactly one place and the number opens everywhere. This service must not
 * strip it, default it, or rename it — doing so here would create a SECOND
 * place criterion 5's promise would have to hold, defeating the single
 * assignment site `unverifiedFence.test.ts` proves.
 *
 * **No delta between declared and actual is computed here.** `1.5 D-12`: the
 * difference is the one thing no Valve tab shows, and the reader is the one
 * who sees it by comparing the two numbers side by side — not a number this
 * service invents.
 *
 * `disableKind()` (the datafeed classification `controlDurations.ts` reads
 * through) is NOT rewritten by this plan — `1.5 D-22` is a Phase 1.9 decision
 * left in place; rewriting it would move SPEC-0049's and SPEC-0057's
 * published numbers, which no criterion of this phase asks for.
 *
 * **`matrix` (Phase 7.1, 07.1-01) rides the SAME `parsed.modifiers` read.**
 * `summariseEffectMatrix` is a sibling pipeline over the one narrow
 * `getStreams(matchId, ["modifiers"])` call above — no second stream read,
 * no second vendor call. A `coverage !== "ok"` answer returns
 * {@link EMPTY_MATRIX}: empty rows, empty hero ids, three zeroed
 * `CoveragePair` holes (07.1-03, D-06), never a partially-built matrix.
 *
 * **`window` (07.1-04, D-07, criterion 8) reaches ONLY `matrix`.** The
 * `entries`/`summariseControlDurations` half of this response stays
 * whole-match, on purpose — «Табло»'s own column is not windowed by any
 * criterion of this phase, and neither is this route's declared-vs-actual
 * table. A half-given window (`fromSeconds` or `toSeconds` alone) fills the
 * missing side from {@link defaultMatchWindow} — the match's own observed
 * bounds — rather than an unbounded `±Infinity`, so a caller that narrows
 * only one handle still gets a real, printable bound on the other.
 *
 * **`roster` (07.1-06.2 Task 2, founder ruling 2026-09-05) names a DEFAULT
 * for a client-side hero selector — it is NOT a filter.** The response still
 * carries all ten players' worth of matrix data, exactly the contract
 * `effects.ts`'s own doc comment already states; `roster` only marks which
 * hero the selector should stand on before the reader chooses another. Built
 * from `match.players` in the SAME map that produces `heroIds`, so the
 * roster and the matrix's own column order agree BY CONSTRUCTION rather than
 * by two independent passes that could drift apart.
 */

export type EffectsCoverage =
  "ok" | "no-match" | "no-parse" | "no-modifier-stream";

const zeroPair = (stream: string) =>
  computeCoveragePair({ stream, banked: 0, bankedAny: 0, population: 0 });

/** Never partially built — every `none(...)` branch returns exactly this. */
const EMPTY_MATRIX: AbilityMatrix = {
  rows: [],
  heroIds: [],
  population: 0,
  unnamed: zeroPair("unnamedAbility"),
  illusion: zeroPair("illusionBearer"),
  noSource: zeroPair("noHeroSource"),
  typedFlag: zeroPair("typedEffectFlag"),
};

/**
 * One roster entry the client's hero selector reads for its default
 * selection (07.1-06.2 Task 2). See the module comment for why this is a
 * default, never a filter.
 */
export interface EffectsRosterEntry {
  heroId: number;
  isRadiant: boolean;
  /** `true` for exactly one entry when the requesting account played in this match; `true` for none when it did not. */
  isViewer: boolean;
}

export interface MatchEffectsResult {
  coverage: EffectsCoverage;
  entries: ControlDurationEntry[];
  matrix: AbilityMatrix;
  roster: EffectsRosterEntry[];
  /**
   * The stream's OWN bounds — `defaultMatchWindow` over the same
   * `modifiers` this response is built from, which is precisely what an
   * untouched (windowless) request already means server-side.
   *
   * **It is returned because the client was inventing its own** (founder,
   * 2026-09-06: «0:00 — це гонг, а гра починається раніше»).
   * `MatchPage.tsx` fed the slider `{ fromSeconds: 0, toSeconds:
   * durationSeconds }` — one typed-in constant and one vendor number — and
   * both ends were wrong against this match's banked data. Measured on
   * 8978267656: `modifiers` runs from **−89.9 s** (the pre-horn strategy
   * window; `item_purchases` agrees at −89.87, which is the starting-items
   * buy) to 2993.6, while the slider offered 0 to ~2847.
   *
   * That made merely TOUCHING the slider narrow the data: untouched, the
   * server read the whole stream; nudged and returned, the client sent
   * 0…durationSeconds and the same screen answered with different numbers.
   * One definition of «the whole match», computed once, in one place, ends
   * that — and it is derived from the events, never typed in, which is what
   * `defaultMatchWindow`'s own doc comment already demanded.
   *
   * Absent when there is no stream to read bounds from — the same «nothing
   * to measure» the empty-coverage cases already report.
   */
  bounds?: MatchWindow;
}

export async function buildMatchEffects(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
  /**
   * The requesting account's own steam id (07.1-06.2 Task 2) — REQUIRED,
   * not optional: an optional parameter would silently mark every roster
   * entry as not-the-viewer, the client's selector would then default to
   * whichever hero happens to be first, and nothing anywhere would fail.
   * Marks `roster`'s `isViewer` entry; never filters the response.
   */
  viewerSteamAccountId: number,
  /** D-07/criterion 8 (07.1-04). Absent means «the whole match» — reaches only `matrix`, see the module comment above. */
  window?: { fromSeconds?: number; toSeconds?: number },
): Promise<MatchEffectsResult> {
  const none = (coverage: EffectsCoverage): MatchEffectsResult => ({
    coverage,
    entries: [],
    matrix: EMPTY_MATRIX,
    // Never partially built, beside EMPTY_MATRIX (07.1-06.2 Task 2).
    roster: [],
  });

  const rawMatch = await deps.cache.getMatch(matchId);
  if (rawMatch === undefined || rawMatch === null) return none("no-match");
  const match = mapStratzMatch(rawMatch);

  if (deps.replays === undefined) return none("no-parse");
  // `getStreams` — a narrow SELECT of the one column this service reads,
  // never the composed payload that OOM-killed Postgres on a fully-banked
  // row (STATE.md, 2026-08-29).
  const raw = await deps.replays.getStreams(matchId, ["modifiers"]);
  if (raw === undefined) return none("no-parse");

  // One shared door into a stored row, so this service and the report path
  // cannot disagree about what a row carries.
  const parsed = readParsedReplay(raw, match);
  if (parsed?.modifiers === undefined) return none("no-modifier-stream");

  // The roster and `heroIds` are built from the SAME map (07.1-06.2 Task 2)
  // so the roster's hero order and the matrix's own column order agree by
  // construction, never by two independent passes that could drift.
  const roster: EffectsRosterEntry[] = match.players.map((player) => ({
    heroId: player.heroId,
    isRadiant: player.isRadiant,
    isViewer: player.steamAccountId === viewerSteamAccountId,
  }));
  const heroIds = roster.map((entry) => entry.heroId);
  const summary = summariseControlDurations(parsed.modifiers, heroIds);
  // Computed ONCE, and now also returned: the client's slider must span the
  // same seconds an untouched request already covers, or touching it changes
  // the answer. See `MatchEffectsResult.bounds`.
  const bounds = defaultMatchWindow(parsed.modifiers);
  const resolvedWindow =
    window === undefined
      ? undefined
      : {
          fromSeconds: window.fromSeconds ?? bounds.fromSeconds,
          toSeconds: window.toSeconds ?? bounds.toSeconds,
        };
  const matrix = summariseEffectMatrix(
    parsed.modifiers,
    heroIds,
    resolvedWindow,
  );
  return {
    coverage: "ok",
    // Entries carry both teams unchanged — `summariseControlDurations`
    // already keys hero→hero against the full roster, never filtered to
    // the viewer's own side (`1.5 D-10`).
    entries: [...summary.entries],
    matrix,
    roster,
    bounds,
  };
}
