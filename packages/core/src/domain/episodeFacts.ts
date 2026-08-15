/**
 * Death-episode FACTS (SPEC-0068) — the report's atom, facts only.
 *
 * ADR-0020 made the episode the unit the report is built from: v1 episodes are
 * deaths, and this module is their VOCABULARY. No verdicts live here — a
 * verdict is a knowledge-base rule firing on these facts (SPEC-0069), and the
 * two are separated so that a fact can be banked once and re-judged forever.
 *
 * **Every factor is independently optional, and absence is a claim.** A
 * missing stream produces an ABSENT factor, never a fabricated value — the
 * same contract every banked stream in `replayDerived.ts` keeps. An episode
 * whose factor set is incomplete says so through `partial`, computed from the
 * factors themselves so it can never drift from them.
 *
 * Types only, no extraction: computing these from banked rows requires the
 * probe helpers (`disableIntervals`, `disableCrowd`, `saveItemWindow`) that
 * live in `apps/api` until something in the product reads them at request
 * time. The extraction is `apps/api/src/corpus/episodeFacts.ts`; what reaches
 * a report later is the BANKED facts, read through these types.
 */

import type { MapRegion } from "../analysis/regions";

/**
 * Version stamped on every banked payload. Bumping it makes a recompute a
 * VISIBLE re-bank (`parserVersion`'s reasoning, applied to a derived store):
 * facts computed under different rules must never sit in one table looking
 * interchangeable.
 */
export const EPISODE_FACTS_VERSION = 2;

/**
 * Control state in the victim's final seconds — SPEC-0049's union semantics,
 * reproduced rather than re-invented (the acceptance bar is equality against
 * its published numbers on its own reference population).
 */
export interface EpisodeControlFactor {
  /** Union disable-seconds inside the pre-death window. */
  unionDisabledSeconds: number;
  /** Disable intervals that overlap the window. */
  disableCount: number;
  /** Distinct disable kinds seen (the wire's own flags: stun/root/silence/motion). */
  kinds: string[];
}

export interface EpisodePositioningFactor {
  /** Victim position at the death instant (living sample — never a corpse's). */
  x: number;
  y: number;
  region: MapRegion;
  /** Distance to the nearest LIVING ally, in grid units. Absent when no ally
   * had a living sample at the instant — OR when any ally carries no position
   * stream at all: a minimum over partial coverage could only overstate how
   * alone the victim was, so it is never computed (the presence factor's
   * completeness contract, applied to a distance). */
  nearestAllyDistance?: number;
}

/**
 * Who was actually there — with the SPEC-0057 corpse rejection applied: a
 * fresh position sample is NOT an alive test, and a slot dead at the instant
 * is rejected, counted, and never co-present.
 */
export interface EpisodePresenceFactor {
  /** Living enemies in the victim's `regionAt` region. */
  enemiesSameRegion: number;
  /** Living allies in the same region (the victim excluded). */
  alliesSameRegion: number;
  /** Enemy slots whose sample was fresh but who were already dead — the
   * measured size of the corpse correction on this episode. */
  enemyCorpsesRejected: number;
  /** Enemies with a living sample at the instant, region regardless. */
  enemiesSampled: number;
}

/**
 * Whether the victim's own combat events just before the killing burst were
 * visible to the enemy side (fog fields, SPEC-0045 — post-match use is Green
 * under the founder's own test, `.claude/rules/fair-play.md` 2026-08-11).
 *
 * **Stated over the victim's ENTRIES, not over the victim** — deliberately:
 * whose visibility an entry's flag describes (the event, the attacker, the
 * target) is an unmeasured wire semantic, logged as an open question in
 * `docs/DATA-VERDICTS.md`. Until a probe settles it, this factor claims
 * exactly what it reads and nothing more; the corpus-wide base rate is high
 * (~98% visible), so any rule built on «unseen» must respect both caveats.
 *
 * The wire never sends `false`: on an entry, an absent flag IS «not visible»
 * (`docs/DATA-VERDICTS.md`). So `visible: false` here means «entries existed
 * in the pre-window and none carried the flag», which is the wire's own way of
 * saying unseen — while NO entries in the window make the factor absent, never
 * a fabricated no.
 */
export interface EpisodeSurpriseFactor {
  /** Whether any of the victim's own pre-burst entries carried the enemy
   * side's visibility flag. */
  visibleToEnemy: boolean;
  /** Entries the answer was read from — the denominator that makes it a
   * measurement instead of an impression. */
  entriesRead: number;
}

/** One source's share of the killing window's damage. */
export interface EpisodeDamageBySource {
  /** The owning hero when the wire names one (`damageSource` semantics,
   * SPEC-0058); absent for unowned sources (towers, wild neutrals). */
  heroId?: number;
  /** The wire's own source name. */
  source: string;
  total: number;
}

/**
 * The killing window: SPEC-0066 §B.2's backward burst (voting gap 2.0 s,
 * cap 10 s), anchored on the death — reused, not re-derived.
 */
export interface EpisodeDamageFactor {
  burstStartSeconds: number;
  burstLengthSeconds: number;
  /** Damage the victim TOOK inside the burst, by source, descending. */
  takenBySource: EpisodeDamageBySource[];
  takenTotal: number;
  /** Damage the victim DEALT inside the same window. */
  dealtTotal: number;
}

/**
 * Items around the death — the HONEST subset only. No inventory claim: a
 * purchase count does not measure possession (`docs/DATA-VERDICTS.md`, the
 * SPEC-0043 corpse), and «owned it and did not press it» has no variance to
 * separate (SPEC-0066). What survives is what the wire states directly.
 */
export interface EpisodeItemsFactor {
  /** Valve item keys the victim had PURCHASED before the death, ascending by
   * purchase time. A fact about purchases, never about the bag. */
  purchasedBefore: string[];
  /** Of those, the ones the `behavior` bitmask calls activatable (SPEC-0066
   * §A, 96.3%). Absent entries mean the key was not in the datafeed set the
   * caller supplied. */
  activatablePurchased?: string[];
  /** Item keys the victim ACTIVATED inside the killing window. */
  activatedInWindow: string[];
}

/**
 * What the death cost — the player's own numbers, no bracket anywhere
 * (ADR-0020 §3).
 */
export interface EpisodePriceFactor {
  /** `m_iGoldLostToDeath` step paired to this death (SPEC-0067's join, 99.2%).
   * Absent = no step paired, which includes the honest «empty pocket». */
  goldLost?: number;
  /**
   * MEASURED downtime: the gap from the death to the victim's next position
   * sample. The parser emits samples only for ALIVE heroes, so the gap is the
   * respawn wait as the replay recorded it — capped at the match end so a
   * final death does not read the post-game recording tail as downtime.
   */
  downtimeSeconds?: number;
  /**
   * `downtimeSeconds × own GPM / 60` — an ESTIMATE and labelled one: what the
   * player's own farm rate says the dead time was worth. Never a fact.
   */
  unfarmedGoldEstimate?: number;
}

/**
 * Match-relative phase (ADR-0020 §3: no global minute constants). Computed
 * only when the knowledge base (SPEC-0069) supplies the victim's hero a spike
 * definition; absent until then.
 */
export interface EpisodePhaseFactor {
  /** `before-spike` | `after-spike`, relative to the victim's own timing. */
  label: "before-spike" | "after-spike";
  /**
   * The purchase that defines the spike, and when it happened. BOTH absent
   * when the hero has a spike definition and NEVER bought any listed item —
   * the whole game was honestly `before-spike`, and inventing a timestamp
   * for a purchase that never happened would be the fabrication this file
   * exists against.
   */
  spikeItem?: string;
  spikeAtSeconds?: number;
}

/** One death, with every factor the banked streams could honestly state. */
export interface EpisodeFacts {
  /** Ordinal of this death among the victim's deaths, from 0, ascending. */
  deathIndex: number;
  victimHeroId: number;
  /** Roster slot (index into the cached match's players array). */
  slot: number;
  timeSeconds: number;
  clockSeconds: number;
  /** True when the death happened before the horn — kept and flagged. */
  preHorn: boolean;
  /** Killer identity as the death stream states it; absent fields stay
   * absent (a wild neutral belongs to nobody). */
  killer?: { kind: string; unit?: string; heroId?: number };
  control?: EpisodeControlFactor;
  positioning?: EpisodePositioningFactor;
  presence?: EpisodePresenceFactor;
  surprise?: EpisodeSurpriseFactor;
  damage?: EpisodeDamageFactor;
  items?: EpisodeItemsFactor;
  price?: EpisodePriceFactor;
  phase?: EpisodePhaseFactor;
  /** True when at least one factor group is absent — derived from the factors
   * at construction so it cannot drift from them. */
  partial: boolean;
}

/** The banked per-match payload — one row in `match_episode_facts`. */
export interface MatchEpisodes {
  matchId: number;
  episodeVersion: number;
  /** Which death anchor the extraction had: our parse's hero-death stream, or
   * the cached match's `deathEvents`. Named so a consumer can weigh killer
   * attribution accordingly. */
  deathSource: "derived" | "cached-match";
  episodes: EpisodeFacts[];
}
