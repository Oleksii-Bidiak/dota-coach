/**
 * Tier-3 playback vocabulary (SPEC-0027): what a captured `playbackData`
 * payload becomes once it crosses the vendor edge. Pure data — the mapper
 * lives in `packages/dota-client`, aggregation (lane inference, distances,
 * episode reconstructions) belongs to detectors in later waves.
 *
 * Every event array is sorted ascending by `timeSeconds` — the mapper
 * guarantees it, so no consumer re-sorts.
 */

/** One map-position sample, ~every 1.5 s of match clock (the tier-3 core). */
export interface PositionSample {
  timeSeconds: number;
  x: number;
  y: number;
}

/**
 * One creep-kill event — farm ROUTING, which the durable per-minute CS series
 * cannot express (it says how many, never where).
 *
 * Semantics settled by SPEC-0030's probe (2026-08-01, 255,537 corpus
 * events): the stream is THE OWNER'S OWN creep kills, where they stood —
 * `attacker` is the owning player's heroId in 100.0% of events and the
 * event position sits at the owner (≤10 grid units in 99.7%), so counts,
 * gold and positions are consumable by detectors.
 *
 * `npcId` (small creep-type ints) STAYS BANNED — now a PROBED ban, which is
 * stronger than the unprobed one it replaces (SPEC-0035, 2026-08-04, 283,009
 * corpus events). The classification gate admitted 3 ids carrying 0.2% of
 * events and verified 0 classes, so no meaning is established and none may be
 * assumed. Both choices the spec left open — the agreement tolerance and the
 * median convention — were swept rather than picked, because picking the other
 * median would have classified two ids off a tie-break.
 *
 * Read the ban correctly, because the probe found the opposite of what a bare
 * "unverified" implies: the ints ARE cross-match identities — 154 of them,
 * ~80 per match, 150/150 recurring ids carry exactly ONE value of
 * `isCreep`/`isNeutral`/`isAncient` corpus-wide. What failed is the gate,
 * because it compares per-match median gold, which tracks match DURATION
 * (r 0.61–0.85) the way Dota creep bounty does. The ban stands not because
 * the ints are meaningless but because nothing here has established WHICH
 * creep type each int is — and consuming an id whose meaning we inferred is
 * the ADR-0015 failure.
 *
 * Nothing is lost by obeying it: `isNeutral` already gives the lane/neutral
 * split perfectly on every event, and region geometry already says where.
 * What npcId would ADD (siege, ancient tiers, per-camp identity) is exactly
 * the split geometry cannot verify. Lifting the ban needs a consumer, then
 * an external decode table or the amended H0 in SPEC-0035's queue question.
 *
 * **BAN LIFTED for decoded ids — 2026-08-05, SPEC-0037 §F.** Neither of the
 * two routes above is what happened: the replay's own combat log names the
 * unit that died, so identity is READ from Valve's file rather than inferred
 * from an id's behaviour. Do not read this field directly even so — call
 * `csEventClass(npcId)`, which returns Valve's unit key for a decoded id and
 * `undefined` for every other, because the ban is lifted per id and not
 * wholesale. An id outside that table is in exactly the state this comment
 * describes and must still be treated that way.
 */
export interface CsEvent {
  timeSeconds: number;
  npcId: number;
  attacker: number;
  /** Absent on ~7% of real events — omitted, never zeroed. */
  gold?: number;
  xp?: number;
  x?: number;
  y?: number;
  isCreep: boolean;
  isNeutral: boolean;
  isAncient: boolean;
  /** Vendor enum string, e.g. "MID_LANE" — passed through untranslated. */
  mapLocation: string;
}

/** One rune interaction. `rune`/`action` are vendor enum strings. */
export interface RuneEvent {
  timeSeconds: number;
  rune: string;
  action: string;
  x: number;
  y: number;
}

/** One buyback. The player is implicit — the stream is per-player. */
export interface BuybackEvent {
  timeSeconds: number;
  deathTimeRemainingSeconds: number;
  cost: number;
}

/** One item purchase from the playback stream. */
export interface ItemPurchase {
  timeSeconds: number;
  itemId: number;
}

/**
 * One player's playback streams. The five streams are all absent together
 * when the vendor served `playbackData: null` for this player (partial
 * coverage is stored as returned — SPEC-0026); the player itself is never
 * dropped. Downstream decides completeness: a 10-player reconstruction
 * requires all ten to carry `positions`.
 */
export interface PlayerPlayback {
  steamAccountId: number;
  heroId: number;
  isRadiant: boolean;
  positions?: PositionSample[];
  csEvents?: CsEvent[];
  runeEvents?: RuneEvent[];
  buybackEvents?: BuybackEvent[];
  itemPurchases?: ItemPurchase[];
}

/** A whole match's captured playback, players in payload order. */
export interface MatchPlayback {
  matchId: number;
  durationSeconds: number;
  players: PlayerPlayback[];
}
