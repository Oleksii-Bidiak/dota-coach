import {
  heroName,
  summariseMitigation,
  type ProtectionWindow,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";
import type { DerivedReplayReader } from "../corpus/derivedReplayReader";
import { readParsedReplay } from "../corpus/readDerivedPlayback";

/**
 * The match mitigation view (Phase 7, 07-06) — on `healingService.ts`'s
 * template, same hard contract: **ZERO vendor calls**. The match comes from
 * the Postgres cache, the protection windows from `match_replay_derived`'s
 * `modifiers` column, and the absence of either is a `coverage` answer
 * rather than a fetch.
 *
 * **This ships as protection WINDOWS, with no amount field — a measured
 * fact, not a judgement call.** `1.5 D-15` pre-authorised a fallback: "If it
 * does not reproduce: only the WHY ships — protection windows via
 * `modifier_ability` and the target's items — and the amount stays a named
 * hole." That branch is the LIVE one, because the event a mitigation AMOUNT
 * would be computed from — `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` — is
 * `declared: true, observed: null, read: false` in
 * `docs/generated/replay-inventory-combatlog.json`: it appears in NO replay
 * at all. Re-check with:
 *
 * ```
 * node -e "const t=require('./docs/generated/replay-inventory-combatlog.json').types; const e=Object.entries(t).map(([k,v])=>({name:k,...v})).find(x=>x.name.includes('PHYSICAL_DAMAGE_PREVENTED')); if(e.observed!==null) throw new Error('now OBSERVED - the no-amount shape must be revisited'); console.log('declared-only holds');"
 * ```
 *
 * If that command ever exits non-zero because the field became observed,
 * that is the signal to re-open the amount — see `mitigationSummary.ts`'s
 * own module comment, which carries the same command and the same warning.
 * This service must never add an amount field back on the way out: not
 * `amount: null`, not `amount: 0` — no key at all.
 */

export type MitigationCoverage =
  "ok" | "no-match" | "no-parse" | "no-modifier-stream";

/** A protection window with the hero's display name attached, so the web stays thin. */
export interface MitigationResponseWindow extends ProtectionWindow {
  heroName: string;
}

export interface MatchMitigationResult {
  coverage: MitigationCoverage;
  windows: MitigationResponseWindow[];
}

export async function buildMatchMitigation(
  deps: { cache: VendorCache; replays?: DerivedReplayReader },
  matchId: number,
): Promise<MatchMitigationResult> {
  const none = (coverage: MitigationCoverage): MatchMitigationResult => ({
    coverage,
    windows: [],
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

  const summary = summariseMitigation(
    parsed.modifiers,
    match.players.map((player) => player.heroId),
  );
  return {
    coverage: "ok",
    windows: summary.entries.map((entry) => ({
      ...entry,
      heroName: heroName(entry.heroId),
    })),
  };
}
