/**
 * Tier-3 playback vocabulary (SPEC-0027): what a captured `playbackData`
 * payload becomes once it crosses the vendor edge. Pure data — the mapper
 * lives in `packages/dota-client`, aggregation (lane inference, distances,
 * freeze-frames) belongs to detectors in later waves.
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
 * `attacker` and `npcId` are the vendor's fields under the vendor's names and
 * their SEMANTICS ARE UNVERIFIED against live data — no detector may consume
 * them until a probe settles what they mean (SPEC-0027 non-goal).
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
 * dropped. Downstream decides completeness: a 10-player freeze-frame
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
