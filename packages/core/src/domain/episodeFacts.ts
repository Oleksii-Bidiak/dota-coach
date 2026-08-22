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
 *
 * - **2** — SPEC-0068's eight factors.
 * - **3** (2026-08-22, Phase 1.1) — adds `resources` and `availability`, the
 *   first two factors read off per-second ENTITY state rather than off the
 *   combat log. A version-2 row cannot be told from a version-3 row by looking
 *   at its factors, because an absent factor is a legitimate version-3 answer;
 *   the column is the only thing that can tell them apart, which is the whole
 *   reason it exists.
 */
export const EPISODE_FACTS_VERSION = 3;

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

/**
 * What the victim had LEFT at the death instant — Phase 1.1 Tier A, read off
 * the per-second hero-resource stream rather than off the combat log.
 *
 * **Fractions of the hero's OWN maximum, never absolute points.** A comparison
 * self-normalises when Valve moves a hero's base health or a patch re-prices
 * strength; an absolute «died under 400 HP» is a hardcoded number that rots
 * silently and nothing in the code would notice
 * (`.claude/rules/analysis-quality.md` § Relative beats absolute, category 1
 * against category 2). Both fields land together or the factor is ABSENT: the
 * denominator is the reading, so a sample this module cannot divide is not a
 * partial answer, it is no answer.
 */
export interface EpisodeResourceFactor {
  /**
   * `m_iHealth / m_iMaxHealth` at the death instant, clamped to `[0, 1]`.
   * VERIFIED as a death-state signal — SPEC-0080 §B2 separated a death from a
   * random ALIVE second of the SAME hero in the SAME match by 88.0 pp ±1.1 pp
   * against a 20 pp bar, with a seeded placebo.
   */
  healthFraction: number;
  /**
   * `m_flMana / m_flMaxMana` at the death instant, clamped to `[0, 1]`.
   *
   * **Banked as a fact; NO rule condition reads it, deliberately.** SPEC-0080
   * §B4 measured `m_flMana` against a KNOWN expenditure at 64.8% (1,962/3,026)
   * on a 0.75 bar and banked it as a corpse for the referee job, and the
   * spec's frozen licensing line reads «NOT licensed: anything resting on
   * `m_flMana`». So it may be observed and it may not be judged on: there is
   * no `manaFraction` knob in `EpisodeRuleConditions`, and re-opening one
   * needs what the corpse row licenses — a per-key-verified datafeed or a
   * sub-second resource stream — never a lower bar.
   */
  manaFraction: number;
}

/**
 * One thing the victim HELD that the vocabulary is allowed to call an option,
 * with every leg of the availability question it can prove and none it cannot.
 *
 * **Three non-optional fields, and that is the mechanism rather than a style
 * choice.** «He had a stun» teaches nothing without «and it was up»
 * (AVAIL-04). An option whose legs cannot ALL be read is DROPPED by the
 * extraction and counted, never emitted with a hole — so a partial
 * availability read is unconstructible rather than merely discouraged.
 *
 * **ITEMS ONLY, and the exclusion of abilities is structural.** An option is
 * built only from a slot whose entity independently names its own owner
 * (`m_iPlayerOwnerID`), which every real inventory class carries and NO
 * ability class carries — 0 of 170, searched exhaustively. «This hero owned
 * this ability» is banked UNFALSIFIED in `docs/DATA-VERDICTS.md`: the handle
 * resolves (100.0%, 537,028/537,028) but nothing corroborates OWNERSHIP and
 * nothing can. An ability therefore cannot become an option at all, which is
 * what that verdict requires of a consumer.
 */
export interface EpisodeAvailabilityOption {
  /**
   * The entity's class VERBATIM, as the wire spells it —
   * `CDOTA_Item_BlinkDagger`. **Never a resolved Valve item key**: a
   * hand-written class-to-key table is banned (ADR-0015, SPEC-0035), and the
   * measured correspondence lives at the parser's read edge, not here.
   */
  className: string;
  /** The inventory slot the handle came from — the possession leg's own
   * coordinate, on a join with two independent derivations (99.8%). */
  slot: number;
  /**
   * `m_fCooldown` at the death instant — seconds REMAINING, VERIFIED
   * (SPEC-0080 §A4: 96.6%, with the ready-tick and elapsed readings at exactly
   * 0/2,696 each). `0` means ready now.
   *
   * `m_flCooldownLength` is deliberately NOT carried: its wire `0` is a
   * reading rather than «no cooldown» (98.5% of §A2b's ceiling misses sat
   * against one), so a length here would be an invitation to the one mistake
   * that field is known for.
   */
  cooldownSecondsRemaining: number;
}

/**
 * What the victim could and could not still have used — Phase 1.1 Tier B.
 *
 * **This is a possession ∧ readiness factor, and it is named for that.** The
 * third leg of the full availability shape — «and he had the mana» — is CLOSED
 * by SPEC-0080 §B4, so nothing here counts «outs» or claims one existed. The
 * counted quantity is the one both surviving legs answer between them: how
 * much of what the victim was carrying was, at that instant, still running its
 * cooldown.
 *
 * The two skip counters are not bookkeeping: «he held nothing» and «he held
 * things this stream could not read» are different answers, and a factor that
 * merged them would be the partial-availability problem wearing a zero.
 */
export interface EpisodeAvailabilityFactor {
  /** Every item slot whose legs ALL read, ascending by slot. Empty is a real
   * answer: the stream spoke and the hero was carrying nothing readable. */
  options: EpisodeAvailabilityOption[];
  /** Options whose cooldown was still RUNNING (`> 0`) at the death instant.
   * `0` is a real answer — everything he had was off cooldown. */
  onCooldownCount: number;
  /** Item candidates dropped because a leg did not read (no cooldown on the
   * wire, or no second ownership derivation). */
  unreadableCandidates: number;
  /** Ability slots seen and never turned into options — the UNFALSIFIED
   * ownership claim, counted rather than silently filtered. */
  abilityCandidatesExcluded: number;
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
  resources?: EpisodeResourceFactor;
  availability?: EpisodeAvailabilityFactor;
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
