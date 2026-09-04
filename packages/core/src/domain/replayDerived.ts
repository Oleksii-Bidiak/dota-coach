import type { MatchPlayback, PlayerPlayback, PositionSample } from "./playback";

/**
 * Our own parser's output, mapped into the SAME vocabulary the vendor playback
 * produces (SPEC-0037 ⚠ Q2).
 *
 * That sameness is the whole point of the decision, not a convenience: a
 * detector must not be able to tell which source it read. If it could, every
 * detector would eventually grow a branch per source, the §E fire-rate
 * comparison would be measuring two different programs, and the parser would
 * be a parallel universe rather than a replacement.
 *
 * Lives in `core` rather than beside `mapStratzPlayback` in `dota-client`
 * because this is not a vendor payload — it is ours. Plain data in, plain data
 * out, no validation: narrowing the stored jsonb is the caller's job at the
 * edge, since `core` carries no runtime dependencies and therefore no zod.
 */

/** One line of the Go parser's JSONL output, already on the STRATZ grid. */
export interface DerivedPositionSample {
  timeSeconds: number;
  heroId: number;
  x: number;
  y: number;
}

/**
 * One hero-credited unit death from the replay's combat log (SPEC-0037 §F).
 *
 * `target` is Valve's own unit key (`npc_dota_creep_badguys_melee`) — the thing
 * STRATZ's `csEvents.npcId` is an opaque int for, and the reason §F can decode
 * that int at all.
 *
 * **`value` is deliberately NOT called gold.** The spec assumed it was, and the
 * §F pre-flight measured otherwise: on 1,415 aligned events it equals STRATZ's
 * gold 1.1% of the time, and it varies from 4 to 111 on the SAME unit whose
 * vendor bounty is a steady 38. Whatever it is, it is not a bounty, so it keeps
 * the wire's own name and no consumer may read it as money.
 */
/**
 * What killed a hero. A closed set, and every member is decided by a field
 * Valve already sends — `attacker_team` separates a WILD neutral (team 4) from
 * a dominated one carrying the identical name, and Valve's own
 * `npc_dota_neutral_` prefix separates a dominated camp creep from a hero's
 * summon. No hardcoded list of unit names anywhere (SPEC-0041 Q1).
 */
export type KillerKind =
  | "hero"
  | "dominated-neutral"
  | "summon"
  | "wild-neutral"
  | "lane-creep"
  | "tower"
  | "other";

/**
 * One hero death with its killer, from our own parse (SPEC-0041).
 *
 * The gap it fills: `DeathEvent.killerHeroId` is simply ABSENT whenever a hero
 * was not killed by a hero, so `attributeDeaths` cannot tell "killed by the
 * jungle" from "killer unknown" and stays silent for both. Measured over the
 * banked corpus: **3,532 of 121,087 deaths (2.92%)** carry no killer, and 245
 * of the founder's 1,119 matches with deaths hold at least one of his own.
 */
/**
 * SPEC-0086 Task 3 (01.3-09). The 31 fields Task 1's parser change added,
 * every one `.optional()` — the read edge reads the BANK, which holds 473
 * `heroDeaths`-carrying rows past ADR-0013's <57-day window that can never
 * gain a field a re-parse would otherwise add. Each field mirrors its Go
 * struct tag in `herodeaths.go` name for name; the three standing refusals
 * from that file's own doc comment travel here unchanged: `value` is NOT
 * gold (`docs/DATA-VERDICTS.md`, 1.1% agreement on 1,415 aligned events),
 * `networth` is NOT unspent gold (the same mistake in its third costume,
 * SPEC-0067), and `eventLocation` is the combat log's own location field —
 * MEASURED (01.7-06, `pnpm probe:event-location`) and still `undecidable`:
 * of 2,213,276 placeable events, only 3.6% sit on a camp-tight value, 18.9%
 * on a clean single-region value, 77.5% on neither, and the raw value does
 * not correlate with x/y either. Still never a lane, a region or a
 * coordinate — now because a content test tried and could not name one,
 * not because nothing tried.
 * `damageType`/`damageCategory` stay opaque on SPEC-0056's record, on
 * `DerivedDamageEvent`'s own precedent above.
 */

export interface DerivedHeroDeath {
  /** Match clock, 0:00 = the horn — same convention as every other stream. */
  timeSeconds: number;
  clockSeconds: number;
  victimHeroId: number;
  killerKind: KillerKind;
  killerTeam: number;
  /** Valve's own key for the killing unit, as the combat log spells it. */
  killerUnit: string;
  /**
   * The hero when the killer IS one, and the OWNER when the killer is a unit a
   * hero controls — resolved through the same audited join the creep stream
   * uses (99.269% over 1,166 matches, re-audited 2026-08-15).
   *
   * **Absent is a claim, not a gap**: a wild neutral and a lane creep belong to
   * nobody, and reporting hero 0 would be the fabricated attribution the creep
   * stream already refuses to make.
   */
  killerHeroId?: number;
  /** target_name — the combat log's own spelling of the victim. */
  victimUnit?: string;
  victimTeam?: number;
  /** is_target_hero — the flag this stream's own branch already tests. */
  victimIsHero?: boolean;
  victimIsIllusion?: boolean;
  /** Banked as data on a stream that already excludes buildings by branch. */
  victimIsBuilding?: boolean;
  /** is_attacker_hero — promoted from a working-only field in the parser. */
  killerIsHero?: boolean;
  killerIsIllusion?: boolean;
  /** A self-inflicted death — the hero died to their own damage. */
  targetIsSelf?: boolean;
  /** Which unit's damage — hero, summon, building — actually killed this hero. */
  damageSource?: string;
  targetSource?: string;
  /** The ability or item that delivered the killing blow, when one applies. */
  inflictor?: string;
  /** NOT gold — see this interface's own comment above. */
  value?: number;
  /** The victim's health at the entry, as the wire carries it. */
  health?: number;
  /** NOT unspent gold — see this interface's own comment above. */
  networth?: number;
  /** The killing unit's running last-hit count at this entry. */
  lastHits?: number;
  /** Opaque — see this interface's own comment above. Named nowhere. */
  damageType?: number;
  /** Opaque, like `damageType`. 382 distinct values measured (SPEC-0056). */
  damageCategory?: number;
  /**
   * The combat log's own location field. MEASURED (01.7-06,
   * `pnpm probe:event-location`) and still `undecidable` — a content test
   * across every stream carrying it (this one and `DerivedCreepDeath`)
   * found no single shape (camp, region or coordinate encoding) that
   * explains a majority of events. Never a lane, a region or a coordinate.
   */
  eventLocation?: number;
  atNightTime?: boolean;
  attackerHasScepter?: boolean;
  /** Whether Aegis/Reincarnation will bring the hero back from this death. */
  willReincarnate?: boolean;
  isUltimateAbility?: boolean;
  spellGeneratedAttack?: boolean;
  /** A positioning-failure signature distinct from a close-range trade. */
  longRangeKill?: boolean;
  /** Fog, per side, at the instant of the death. */
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
  neutralCampTeam?: number;
  neutralCampType?: number;
  /** Opaque, like `DerivedDamageEvent.buildingType`. */
  buildingType?: number;
  /** How many units, not just the hero, died in this same event. */
  totalUnitDeathCount?: number;
  /** The combat log's own unadjusted timestamp, beside the horn-adjusted clock. */
  timestampRaw?: number;
}

export interface DerivedCreepDeath {
  /**
   * Match clock, 0:00 = the horn — the same convention as the samples above,
   * taken from the combat log's own timestamp.
   */
  timeSeconds: number;
  /**
   * The extractor's pause-corrected clock at the same event.
   *
   * Carried NEXT TO `timeSeconds` because which one is the match clock is a
   * measurement. **Corpus result (2026-08-05, 124 matches): max divergence
   * exactly 1.00 s**, which is flooring — `timeSeconds` is a float and this is
   * an integer second — so on this corpus the two agree.
   *
   * Both stay anyway, and the reason is a gap the measurement cannot close:
   * the log's timestamp is server time while this one subtracts paused ticks,
   * so they can only disagree during a PAUSE — and SPEC-0037 §D reports the
   * pause branch as UNVALIDATED because no corpus match was found to exercise
   * it. Dropping either field would settle by assumption a question the data
   * has not been able to ask. Revisit when a paused match is banked.
   */
  clockSeconds: number;
  target: string;
  attackerHeroId: number;
  attackerIsIllusion: boolean;
  /** True when attacker and target shared a team: a deny. */
  isDeny: boolean;
  value: number;
  /** Valve's running last-hit counter for the attacker at this event. */
  lastHits: number;
  eventLocation: number;
  neutralCampType: number;
  /**
   * The combat log's name for the killer when it was NOT the hero but a unit
   * they own — `npc_dota_lone_druid_bear1`, `npc_dota_wraith_king_skeleton_warrior`,
   * or a dominated `npc_dota_neutral_*`. Absent on the ordinary case.
   *
   * Kept rather than flattened away because "hero 80 last-hit this creep" and
   * "hero 80's bear last-hit this creep while hero 80 was elsewhere" are
   * different facts, and the second one is the interesting one: a positional
   * finder that reads this stream would otherwise place a hero at a kill they
   * never attended. On the two matches measured it is 22% and 6% of the
   * stream, so it is not a rare footnote.
   */
  attackerUnit?: string;
}

/**
 * One class of non-hero unit a hero controlled during the match, as the ENTITY
 * stream saw it (SPEC-0037, hero-owned units).
 *
 * Banked because a replay expires inside 57 days and this is the cheapest
 * durable answer to a family of questions already queued: who dominated what
 * (Chen, Enchantress, Helm of the Dominator), whose summons were on the map,
 * and — measured on the first match this ran against — that Rubick had 20
 * Serpent Wards of his own after stealing the ultimate, which no roster or
 * draft field anywhere says.
 *
 * **The unit's `npc_dota_*` key is deliberately absent**: it is on no entity
 * property and in no string table of the replay (all 20 checked, 2026-08-05).
 * `class` and `label` are what the wire actually states a unit is.
 */
export interface DerivedOwnedUnit {
  /** Source 2 entity class, e.g. `CDOTA_Unit_SpiritBear`. */
  class: string;
  /** The wire's own word — `spirit_bear`, `courier`. Often empty. */
  label?: string;
  ownerHeroId: number;
  /** Distinct entities of this class the hero owned across the match. */
  instances: number;
}

/**
 * One hero-second of TIME-AWARE ownership (SPEC-0086 Task 2, 01.3-09) — the
 * sibling `DerivedOwnedUnit` above cannot answer: that interface says «across
 * the whole match», this says «at this second», and neither supersedes the
 * other — both are banked.
 *
 * Emitted from the same per-second flush loop as `DerivedPositionSample` and
 * the resource stream, inside the same corpse-rejection guard, so a dead
 * hero never carries a row. The ABSENCE of a row for a hero-second means
 * that hero owned nothing at that second, and is readable only against the
 * positional row of the same second — a dead hero has neither.
 *
 * `unitId` is stable WITHIN one parse only — it is the parser's entity
 * index shifted left 32 bits with the serial in the low bits, and Source 2
 * recycles an index once an entity is destroyed. It is meaningless across
 * two different parses of the same replay, let alone across replays.
 */
export interface DerivedOwnedUnitSample {
  /** Match clock, 0:00 = the horn — the same integer second the positions carry. */
  timeSeconds: number;
  ownerHeroId: number;
  /** Source 2 entity class, on `DerivedOwnedUnit.class`'s own terms. */
  class: string;
  /** The wire's own word for the unit, on `DerivedOwnedUnit.label`'s own terms. */
  label?: string;
  /** Stable within this parse only — see the type comment above. */
  unitId: number;
}

/**
 * One `DOTA_COMBATLOG_PURCHASE` entry (SPEC-0042 §A).
 *
 * `item` is Valve's own key and never a number, because the log's `value` is
 * an index into THAT replay's name table and is not STRATZ's item id — replay
 * 43 is `item_branches` where STRATZ 43 is the sentry ward. Joining the two
 * therefore goes through the NAME (`data/mechanics-snapshot.json`, Valve's
 * datafeed), which was verified 6 of 6 on match 8934399513.
 */
export interface DerivedItemPurchase {
  timeSeconds: number;
  /**
   * NEGATIVE before the horn, and those records are kept: the strategy-window
   * buy IS the starting-item decision. Measured against STRATZ on 8934399513 —
   * agreement within one second on every purchase of the checked slot.
   */
  clockSeconds: number;
  /** e.g. `item_quelling_blade`. */
  item: string;
  buyerHeroId: number;
}

/**
 * One `DOTA_COMBATLOG_ITEM` entry — an item being USED (SPEC-0044 §A).
 *
 * **A purchase count is not a possession count, and this stream is what
 * measured that.** `items.tp-discipline` fired on «zero TP purchases in a
 * ≥30:00 game» and was withdrawn: across the 16 replays on disk, 56 hero-slots
 * that own no travel boots bought zero scrolls and used 411 between them,
 * median 7 each. Scrolls arrive without being bought, repeatedly, for every
 * role — so no amount of care with the purchase stream could have said whether
 * a player had one.
 *
 * The wire fields are the MIRROR of a purchase: the item is `inflictor_name`
 * and is already a name, the user is `attacker_name`. A purchase puts its buyer
 * in `target_name` and its item in `value`. Read off a dump, not assumed by
 * analogy.
 */
export interface DerivedItemUse {
  timeSeconds: number;
  /** Negative before the horn, on the same convention as the purchase stream —
   * one clock is what lets the two ever be joined. */
  clockSeconds: number;
  /** e.g. `item_tpscroll`. */
  item: string;
  /** The hero that used it. Non-hero users (couriers, summons) never reach
   * here: they resolve to nobody in the parser and are dropped, counted. */
  userHeroId: number;
}

/**
 * One `DOTA_COMBATLOG_DAMAGE` entry, verbatim (SPEC-0045 §A.1).
 *
 * The largest family in the log — 28,098 entries on the measured match — and
 * every one is banked, creep-on-creep included: the target's `health` after each
 * hit is the wave-state reconstruction nothing else reaches, and a `.dem`
 * expires in under 57 days.
 *
 * **Absence of a hero id is a claim.** A side the name map cannot place keeps
 * its unit NAME and has no id at all, never 0 — so a summon's damage stays
 * attributable when ownership becomes time-aware, instead of being credited to
 * nobody or, worse, to hero 0.
 *
 * **A false flag and an absent flag are different answers.** The booleans the
 * wire sets on every entry are absent when false; the ones it sets on a subset
 * are present as `false` when it says false and absent when it says nothing.
 * `visibleToRadiant` is why that distinction is kept — it is the fog signal.
 */
export interface DerivedDamageEvent {
  timeSeconds: number;
  /** Negative before the horn, on the item streams' clock convention. */
  clockSeconds: number;
  attackerUnit: string;
  targetUnit: string;
  /** Absent when the unit is not a hero of this match. Never 0. */
  attackerHeroId?: number;
  targetHeroId?: number;
  attackerTeam: number;
  targetTeam: number;
  /**
   * What the entry reports. NOT to be described as «the damage that landed»
   * until the agreement against `m_flHeroDamage` is measured — this parser has
   * read a field as the thing its name suggested and been wrong before.
   */
  value: number;
  /** The target's health AFTER the entry. */
  health: number;
  /**
   * Opaque integers, and they stay opaque: bare `*uint32` in manta's protos
   * with no enum type, so naming them would be the `gold_reason` guess
   * (ADR-0015). A «damage by type» label needs a decode this repo accepts.
   *
   * **The decode was attempted and it FAILED** — SPEC-0056, 2026-08-13,
   * `pnpm probe:damage-enum` over 6,236,597 banked entries. The plain-attack
   * referee put `damageType` 1 on 98.00% and `damageCategory` 1 on 97.38%,
   * both under the spec's pre-committed 99% bar, and BKB granted resistance
   * rather than immunity on 7.41e so nothing vanished to bind. REPLAY-INVENTORY
   * carries the rates. So these are not «undecoded because nobody tried»,
   * which is `gold_reason`'s situation — they are measured and still numbers,
   * and a future attempt needs a referee that is not a subset of «attacks».
   */
  damageType: number;
  /**
   * See above — and note this one is not even a small enum: 382 distinct
   * values across the corpus, two of which cover 99.79%.
   */
  damageCategory: number;
  networth: number;
  lastHits: number;
  damageSource: string;
  targetSource: string;
  /** The ability or item; absent on a plain attack (18,608 of 28,098 carry it). */
  inflictor?: string;
  attackerIsHero?: boolean;
  attackerIsIllusion?: boolean;
  attackerHasScepter?: boolean;
  targetIsHero?: boolean;
  targetIsIllusion?: boolean;
  targetIsBuilding?: boolean;
  targetIsSelf?: boolean;
  atNightTime?: boolean;
  isUltimateAbility?: boolean;
  spellGeneratedAttack?: boolean;
  /** Fog, per side, at the instant of the entry. */
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
  /** Opaque, like the two damage enums. */
  buildingType?: number;
  spellEvaded?: boolean;
  longRangeKill?: boolean;
}

/**
 * One `MODIFIER_ADD` / `MODIFIER_REMOVE` / `MODIFIER_STACK_EVENT` entry
 * (SPEC-0045 §A.2), discriminated by `event`.
 *
 * **`bearerUnit` is the entry's `target_name` and `sourceUnit` its
 * `attacker_name`** — measured with `--census-combatlog`, not assumed from the
 * damage entry, because this log spells one fact in opposite fields on sibling
 * types (a purchase's buyer is `target_name`; an item use's user is
 * `attacker_name`).
 *
 * This is the state vocabulary — stunned, silenced, rooted, invisible, and for
 * how long — that makes «what state were you in when you died» answerable at
 * all.
 */
export interface DerivedModifierEvent {
  timeSeconds: number;
  clockSeconds: number;
  event: "add" | "remove" | "stack";
  /** The modifier itself, e.g. `modifier_lich_frost_nova_slow`. */
  modifier: string;
  bearerUnit: string;
  sourceUnit: string;
  /** Absent when the unit is not a hero of this match. Never 0. */
  bearerHeroId?: number;
  sourceHeroId?: number;
  bearerTeam: number;
  sourceTeam: number;
  /** The bearer's health at the entry. */
  health: number;
  stackCount: number;
  bearerIsHero?: boolean;
  bearerIsIllusion?: boolean;
  bearerIsSelf?: boolean;
  sourceIsHero?: boolean;
  sourceIsIllusion?: boolean;
  /** Two distinct wire fields. Neither is decoded. */
  hiddenModifier?: boolean;
  modifierHidden?: boolean;
  modifierAbility?: string;
  damageSource?: string;
  /**
   * `-1` appears here and in `slowDuration`. Whatever it encodes, nothing may
   * treat it as a length.
   */
  modifierDuration?: number;
  stunDuration?: number;
  slowDuration?: number;
  /**
   * How long the modifier actually lasted — set on every `remove` entry, so a
   * disable's length comes off the wire rather than out of an add→remove join.
   */
  modifierElapsedDuration?: number;
  /** Dispelled rather than expired, plus what dispelled it. */
  modifierPurged?: boolean;
  modifierPurgeAbility?: string;
  modifierPurgeNpc?: string;
  modifierPurgedDuration?: number;
  silenceModifier?: boolean;
  rootModifier?: boolean;
  invisibilityModifier?: boolean;
  armorDebuffModifier?: boolean;
  motionControllerModifier?: boolean;
  auraModifier?: boolean;
  noPhysicalDamageModifier?: boolean;
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
  neutralCampTeam?: number;
  neutralCampType?: number;
  /**
   * Opaque in a second, worse way: it may be an index into THAT replay's name
   * table, which would make it replay-local. Banked because a `.dem` gives no
   * second chance; do not consume it before that is measured.
   */
  unitStatusLabel?: number;
}

/**
 * One slot of the replay's own `m_vecPlayerData`, carrying that player's rank
 * (SPEC-0050 §A — ADR-0019 gate 2).
 *
 * The replay states the rank the client shows on a profile, in the SAME
 * medal×10 + stars encoding `bracketFromRankTier` already accepts from OpenDota
 * and STRATZ. Today every report's bracket instead comes from STRATZ's
 * lobby-AVERAGE `rank`, and gate 2 opens only when the two are measured against
 * each other per bracket. **Nothing consumes this stream** until that number
 * exists and the founder acts on it.
 *
 * Two shapes of absence, and they are different answers:
 *
 * - `rankTier: 0` — the wire says this player has **no rank on record**. It
 *   happens to REAL players, not only to the empty slot (measured on match
 *   8916184747, index `0006`), and `bracketFromRankTier` already answers
 *   `undefined` for it. Never an error.
 * - **no row for a slot** — the wire never named it. Not the same as 0, and
 *   nothing may turn one into the other.
 */
export interface DerivedPlayerRank {
  /**
   * Index into `m_vecPlayerData`, which has **eleven** slots (0–10), not ten.
   * Slot 10 exists on every replay swept and reads 0.
   *
   * It is deliberately NOT joined to a hero or an account here: that join runs
   * through `m_vecPlayerTeamData`, a different array, and nothing has measured
   * that the two are index-aligned.
   */
  slot: number;
  /** Valve's medal×10 + stars, verbatim. `0` = no rank on record. */
  rankTier: number;
}

/**
 * One POSITIVE step of a player's `m_iGoldLostToDeath` — Valve's own accounting
 * for what a death cost beyond the death itself (SPEC-0067 §A).
 *
 * **The wire's steps are banked, never the per-death deltas.** The delta is the
 * product, but pairing a step to a death is a judgement with a ±5 s tolerance
 * (§A.1), and a judgement baked into a bank cannot be re-derived: `.dem` files
 * die in under 57 days and cannot be re-requested (ADR-0013), so a window we
 * later wanted to change would be unfixable on every row already banked. The
 * join is `pairGoldLostSteps`, at the read edge, and stays revisable forever.
 *
 * **`networth` is not this and may never proxy it** — it is the whole player,
 * gold *plus* the value of everything in the inventory, so a player who just
 * spent 4,000 on a BKB has the same net worth a second later and an empty
 * pocket. This counter is the only source, which is why the extraction exists.
 *
 * Two shapes of absence, and they are different answers:
 *
 * - **no step at a death** — the player lost nothing, i.e. died with an empty
 *   pocket. That is the other tail of the very quantity being measured, never a
 *   join failure, and the bar in §A.1 deliberately runs in one direction only.
 * - **no row at all for a slot** — the wire never named it.
 */
export interface DerivedGoldLostStep {
  /**
   * 0–9 under the seating the parser banks: `CDOTA_DataRadiant` index 0–4,
   * `CDOTA_DataDire` 5–9.
   *
   * `m_vecDataTeam` is a per-TEAM array of five, so a team→slot join is
   * unavoidable and only its direction was ever in question. **It is a
   * hypothesis the pairing rate falsifies**, not an assumption inherited from
   * `censusExclusionProbe.ts`: a wrong seating cannot make a player's gold
   * steps land on that same player's deaths.
   */
  slot: number;
  /**
   * The hero seated at `slot`. **`0` means the slot never resolved to a hero** —
   * banked rather than dropped, and excluded by the probe as outside the paired
   * population rather than counted as an orphan (the SPEC-0049 trap: 82,306
   * reported against a real 11).
   */
  heroId: number;
  /** Match clock, 0:00 = the horn. Negative before it, like every stream. */
  timeSeconds: number;
  clockSeconds: number;
  /** The counter before the step. `0` is a real reading, never a missing one. */
  from: number;
  /** The counter after it. `to - from` is what the death cost. */
  to: number;
}

/**
 * One hero-second of RESOURCE state — what a hero had LEFT, beside the
 * `DerivedPositionSample` that says where they stood (Phase 1.1 Tier A).
 *
 * The THIRD stream read off entity state rather than the combat log, and the
 * first of the three that rides the POSITION stream's own cadence: one row per
 * ALIVE hero per integer second of match clock, emitted from the same flush
 * loop. Two consequences a reader must not re-derive:
 *
 * - **corpse rejection is free.** A dead hero never reaches the emit line, so
 *   no consumer needs the `SAMPLE_MAX_AGE_SECONDS` staleness rule the
 *   combat-log streams need (`apps/api/src/corpus/disableCrowd.ts`).
 * - **a slot with no observed resources emits no row**, rather than a row of
 *   zeroes. Absence is omission here, never a fabricated reading — and the
 *   mirror of that rule is that `health: 0` IS a real reading: it is what
 *   dying looks like.
 *
 * **These four keys are read but not yet MEASURED.** No row in
 * `docs/DATA-VERDICTS.md` says what they are worth, and this repo has twice
 * read a field as the thing its name suggested and been wrong. Nothing may
 * consume this stream until that verdict exists;
 * `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` is what makes the
 * ordering enforceable rather than remembered.
 */
export interface DerivedResourceSample {
  /** Match clock, 0:00 = the horn — the same integer second the positions carry. */
  timeSeconds: number;
  /** The hero this second belongs to. Never 0: the emit gate skips unresolved slots. */
  heroId: number;
  /** `m_iHealth` as the wire states it. `0` is a real reading, not a missing one. */
  health: number;
  /** `m_iMaxHealth` — the denominator without which `health` is not a fraction. */
  maxHealth: number;
  /** `m_flMana`, `float32` on the wire. `0` is a real reading, not a missing one. */
  mana: number;
  /** `m_flMaxMana` — the denominator, on the same terms as `maxHealth`. */
  maxMana: number;
  /**
   * `m_iCurrentLevel` — the hero's level, 1…30 (Phase 1.1 swing two).
   *
   * **`undefined` means «banked before the parser read this», never «level
   * zero»**, and the two are far apart: a hero below level 1 does not exist.
   * The parser always writes it (`contract.json` `required`), so absence is a
   * statement about the ROW's age. A `.dem` dies in under 57 days and cannot be
   * re-requested (ADR-0013), so a row banked before 2026-08-22 whose replay has
   * expired stays six-key forever — this is not a transient state that a
   * re-parse will finish clearing.
   *
   * Measured on 8916184747 at the bump: 0 of 25,778 NEW rows carry `0`, so the
   * entity baseline supplies it before the first emit.
   */
  level?: number;
  /**
   * `m_iCurrentXP` — cumulative experience. `0` is a real reading: it is what
   * every hero carries at 0:00, and the 25,778-row parse of 8916184747 has it.
   * `undefined` is the row-age statement above, on the same terms.
   */
  xp?: number;
  /**
   * `m_iAbilityPoints` — points EARNED and not yet SPENT.
   *
   * The one field in this group that is a CHOICE rather than a proxy for match
   * state, which is why SPEC-0080 §D4 reads it on its own line whatever the
   * pooled reading says. `0` is the reading «every point spent»; `undefined` is
   * the row-age statement above. A consumer that conflates them turns an old
   * row into a disciplined player.
   */
  abilityPoints?: number;
  /**
   * `m_iHeroFacetKey` as the decimal DIGITS of a `uint64`, never a number.
   *
   * The parser formats rather than widens because the wire type is `uint64`;
   * the ten sampled values sit inside JavaScript's safe-integer range today and
   * the next one need not. SPEC-0066 §A paid for this lesson once with the
   * `behavior` bitmask. `""` means the property never arrived on this hero;
   * `"0"` would be a wire reading of zero.
   *
   * **Nothing here turns this key into a facet NAME.** The datafeed at 7.41e
   * carries no `special_bonus_*` entries and the dump's twelve
   * `CDOTA_Ability_Special_Bonus_*` classes are all generic, so no
   * correspondence exists to write down — and a hand-written table is banned
   * (D-17, SPEC-0035, ADR-0015). `apps/api/src/corpus/talentsAreNeverNamed.test.ts`
   * is the enforcement.
   *
   * Three levels of absence, and they are three different statements:
   * `undefined` is «banked before the parser read this» (the row's age),
   * `""` is «the parser looked and the wire said nothing on this hero», and
   * `"0"` would be a wire reading of zero.
   */
  facetKey?: string;
  /**
   * `m_flPhysicalArmorValue` as the wire states it (Plan 04, 01.3-04). No unit
   * is claimed, no percentage-versus-fraction reading, nothing about what a
   * sampled `-1` is — this repo has twice read a field as the thing its name
   * suggested and been wrong, on the same terms `value` above states.
   *
   * `undefined` is «banked before the parser read this» (the row's age); a
   * wire `0` would be a real reading and must survive as itself. Present in
   * `contract.json` `required` (a statement about the PARSER); optional here
   * because this type also describes rows the BANK holds from every earlier
   * parser version, and a `.dem` past ADR-0013's window can never be re-parsed
   * to gain the key.
   */
  physicalArmor?: number;
  /**
   * `m_flMagicalResistanceValue`, the same treatment one property over. No
   * unit, no meaning claimed for a sampled `25`. Same three-way absence
   * contract as `physicalArmor`.
   */
  magicalResistance?: number;
}

/**
 * One OCCUPIED slot of a hero's two handle arrays, resolved to the entity that
 * slot's handle points at and carrying that entity's own state (Phase 1.1
 * Tier B).
 *
 * **`null` and `0` are different answers on every state field here, and the
 * difference is load-bearing rather than tidy.** `null` is «the wire said
 * nothing»; `0` is a reading. The case that makes it matter is
 * `cooldownLength`: SPEC-0080 §A2b measured that a literal wire `0` is common
 * and that 98.5% of its ceiling misses sat against one, and the shipped parse
 * of match 8916184747 found 64 slot-seconds carrying `cooldownLength: 0` while
 * `cooldown` was above 50 s. **A `cooldownLength` of `0` therefore never means
 * «this has no cooldown».** Anything reading it that way is wrong about an item
 * that was, at that instant, more than fifty seconds from being usable.
 */
export interface DerivedSlotState {
  /** `"item"` or `"ability"` — which of the two arrays this slot came from. */
  kind: string;
  /** The array index: 0…24 for items, 0…25 for abilities. */
  slot: number;
  /**
   * The entity's class VERBATIM, as the wire spells it —
   * `CDOTA_Item_BlinkDagger`, `CDOTA_Ability_Pudge_Dismember`. Never a resolved
   * Valve item key: a hand-written class-to-key table is banned (ADR-0015,
   * SPEC-0035), and what that correspondence is worth is a measurement taken at
   * the read edge, not a mapping typed here.
   */
  className: string;
  /**
   * `m_fCooldown` — VERIFIED as seconds REMAINING (SPEC-0080 §A4: 96.6%
   * agreement, with the ready-tick and elapsed-seconds readings at exactly
   * 0/2,696 each). `null` when the wire said nothing.
   */
  cooldown: number | null;
  /**
   * `m_flCooldownLength` — NOT verified, and its wire `0` is a READING. See the
   * interface comment: this is the one field in the stream whose obvious
   * reading is measurably wrong.
   */
  cooldownLength: number | null;
  /** `m_iLevel` as the wire states it. */
  level: number | null;
  /** `m_iManaCost` as the wire states it — the entity's own, not the datafeed's. */
  manaCost: number | null;
  /** `m_bFrozenCooldown`. `false` is a reading; `null` is not. */
  frozenCooldown: boolean | null;
  /** `m_bInIndefiniteCooldown`, on the same terms. */
  indefiniteCooldown: boolean | null;
  /**
   * `m_iPlayerOwnerID` — the item leg's SECOND, independent owner derivation,
   * and **`null` on every ability slot, always**. No ability entity carries an
   * owner property of any kind: an exhaustive search across all 170
   * `CDOTA_Ability_*` classes in `docs/generated/replay-schema.json` returns
   * nothing. That `null` is the ability leg's missing derivation made visible
   * in the data rather than only in prose.
   */
  playerOwnerId: number | null;
}

/**
 * One ALIVE hero-second of POSSESSION state — what a hero HAD, beside the
 * `DerivedResourceSample` that says what they had LEFT and the
 * `DerivedPositionSample` that says where they stood (Phase 1.1 Tier B).
 *
 * The FOURTH stream read off entity state and the second that rides the
 * position stream's cadence, so the same two consequences hold and must not be
 * re-derived: corpse rejection is free (a dead hero never reaches the emit
 * line), and a hero whose slot arrays the wire never showed emits NO ROW rather
 * than an empty one. A hero who genuinely holds nothing emits a row with an
 * empty `slots` — a true statement, and a different one.
 *
 * **The two legs of this join are NOT equally proven, and a consumer may not
 * treat them as if they were.**
 *
 * - **Items — two independent derivations.** The hero's own `m_hItems` handle,
 *   and that item entity's own `m_iPlayerOwnerID`. Measured on match
 *   8916184747: 99.8% agreement (137,284/137,556) against a measured
 *   one-to-one slot-to-owner mapping.
 * - **Abilities — one.** The handle alone. What exists in its place is a
 *   RESOLUTION check, not an ownership check: a Source 2 handle carries the
 *   entity's serial in the bits above the index mask, resolution uses only the
 *   index, and comparing the two agreed 100.0% (537,028/537,028). That proves
 *   the handle named the entity the wire said it named. It does NOT prove that
 *   a hero's ability array is a statement of OWNERSHIP — nothing in the replay
 *   carries that second claim, and none can be manufactured.
 *
 * **These keys are read but not yet MEASURED as a coaching signal.** The JOIN
 * carries a verdict in `docs/DATA-VERDICTS.md`; what the fields are WORTH does
 * not. Nothing may consume this stream until that second verdict exists —
 * `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` enforces the
 * ordering rather than leaving it remembered.
 *
 * **Since SPEC-0085 (01.3-06) the WIRE and the STORED payload no longer carry
 * this shape directly.** The parser splits a slot's STATIC fields (kind, slot,
 * className, level, manaCost, cooldownLength, playerOwnerId) into a per-match
 * descriptor table, minted once per distinct tuple, and carries only the
 * VOLATILE fields (cooldown, frozenCooldown, indefiniteCooldown) plus a `ref`
 * on each tick. This interface is the RE-JOINED view `readDerivedItemStates`
 * (`apps/api/src/corpus/readDerivedPlayback.ts`) produces from the two — so a
 * reader grepping the stored jsonb for `className` inside `itemStates.slots`
 * will not find it there any more, and that is the encoding, not a gap. No
 * field on this interface changed: the re-encoding is a wire and storage
 * change only.
 */
export interface DerivedItemStateSample {
  /** Match clock, 0:00 = the horn — the same integer second the positions carry. */
  timeSeconds: number;
  /** The hero this second belongs to. Never 0: the emit gate skips unresolved slots. */
  heroId: number;
  /** Every OCCUPIED slot, items first then abilities, each in array order. */
  slots: DerivedSlotState[];
}

/**
 * SPEC-0086, D-13 part 1 (01.3-08). The eleven observed-but-unread combat-log
 * types that were the read gap's largest single closure — the eleven
 * interfaces below and the `heals`…`gameStates` keys on `DerivedReplay`.
 *
 * Every field mirrors its Go struct in `combatlogfloor.go` field for field,
 * optional exactly where the Go tag carries `omitempty` — the SAME measured
 * rule `DerivedDamageEvent` states: a field the wire sets on every entry of
 * its type is required and one it sets on a subset is optional, so an
 * explicit `false`/`0` stays distinct from «the wire said nothing». `value`
 * is banked opaque on every type that carries it — the `DerivedCreepDeath`
 * precedent («NOT gold», 1.1% agreement) and the `damageType`/
 * `damageCategory` precedent (opaque, named nowhere) apply here too, on a
 * field that carries a DIFFERENT fact on each of these eleven types.
 */

/**
 * One `HEAL` entry — 9,755 on the probe replay, 83% of the floor's measured
 * +16.0% payload cost (D-13). Which heal SOURCE — lifesteal, regen, an
 * active — kept this hero alive, and how much did each contribute? Separates
 * `healFromLifesteal` from `healFromRegen` as distinct fields — the healing
 * matrix Dota Plus sells, done finer.
 */
export interface DerivedHealEvent {
  timeSeconds: number;
  clockSeconds: number;
  /** Absent on a heal with no attributed source (e.g. pure regen). */
  attackerUnit?: string;
  /** Absent when the unit is not a hero of this match. Never 0. */
  attackerHeroId?: number;
  attackerTeam?: number;
  isAttackerHero?: boolean;
  isAttackerIllusion?: boolean;
  /** The healed unit — always present. */
  targetUnit: string;
  targetHeroId?: number;
  targetTeam: number;
  isTargetHero?: boolean;
  isTargetIllusion?: boolean;
  isTargetBuilding?: boolean;
  targetIsSelf?: boolean;
  /** The unit the heal is credited through — always present. */
  targetSource: string;
  damageSource?: string;
  /** The heal ability or item, when one applies. */
  inflictor?: string;
  healFromLifesteal?: boolean;
  healFromRegen?: boolean;
  /** Opaque — see the module comment above on `value`. */
  value: number;
  /** The target's health AFTER the heal, as the wire carries it. */
  health: number;
  lastHits: number;
  networth: number;
  isUltimateAbility?: boolean;
  /** Opaque, like `DerivedDamageEvent.buildingType`. */
  buildingType?: number;
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
}

/**
 * One `ABILITY` entry — 1,459 on the probe replay. What did this hero
 * actually DO with an ability or item — which one, at what level, toggled on
 * or off, spending a charge — as distinct from what they merely bought? The
 * foundation for microcontrol.
 */
export interface DerivedAbilityCast {
  timeSeconds: number;
  clockSeconds: number;
  /** The caster — always present. */
  attackerUnit: string;
  attackerHeroId?: number;
  isAttackerHero?: boolean;
  isAttackerIllusion?: boolean;
  /** Absent on a no-target cast (a toggle, a buff). */
  targetUnit?: string;
  targetHeroId?: number;
  isTargetHero?: boolean;
  isTargetIllusion?: boolean;
  targetIsSelf?: boolean;
  /** The ability or item cast — always present. */
  inflictor: string;
  abilityLevel: number;
  /** Present only on a toggle entry. */
  isAbilityToggleOn?: boolean;
  isAbilityToggleOff?: boolean;
  /** Present only on a charge-based item or ability. */
  usesCharges?: boolean;
  /** The target's health after the cast, when there was a target. */
  health?: number;
  lastHits: number;
  /** Opaque — see the module comment above on `value`. */
  value?: number;
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
}

/**
 * One `ABILITY_TRIGGER` entry — 12 on the probe replay, the rarest of the
 * eleven besides `firstBlood`. Which passive or triggered effect fired, and
 * when — the procs a build's real power depends on, which a cast list alone
 * never shows?
 */
export interface DerivedAbilityTrigger {
  timeSeconds: number;
  clockSeconds: number;
  attackerUnit: string;
  attackerHeroId?: number;
  isAttackerHero?: boolean;
  isAttackerIllusion?: boolean;
  targetUnit?: string;
  targetHeroId?: number;
  isTargetHero?: boolean;
  isTargetIllusion?: boolean;
  targetIsSelf?: boolean;
  /** The passive or triggered effect — always present. */
  inflictor: string;
  abilityLevel: number;
  health?: number;
  lastHits: number;
  /** Opaque — see the module comment above on `value`. */
  value: number;
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
}

/**
 * One `CRITICAL_DAMAGE` entry — 71 on the probe replay, the only one of the
 * eleven where every field is set on every entry (measured: no optional wire
 * field at all besides the two DERIVED hero-id columns). How much of this
 * hero's damage output came from crits, and from which source
 * (`damageSource`)?
 */
export interface DerivedCriticalDamage {
  timeSeconds: number;
  clockSeconds: number;
  attackerUnit: string;
  attackerHeroId?: number;
  attackerTeam: number;
  isAttackerHero?: boolean;
  isAttackerIllusion?: boolean;
  targetUnit: string;
  targetHeroId?: number;
  targetTeam: number;
  isTargetHero?: boolean;
  isTargetIllusion?: boolean;
  isTargetBuilding?: boolean;
  /** The attack the crit rode. */
  damageSource: string;
  targetSource: string;
  health: number;
  /** Opaque — see the module comment above on `value`. The crit's amount. */
  value: number;
}

/**
 * One `PLAYERSTATS` entry. How long was this hero disabled — stunned,
 * slowed — and how many observer wards did they place? The raw source
 * behind Dota Plus's ЕФЕКТИ tab.
 *
 * **`attackerHeroId` is frequently absent on real matches — the "315 on the
 * probe replay, every field set on every entry" claim this comment used to
 * make does not generalise.** Measured 2026-09-03 on a 10-match probe:
 * 65.8% of rows lack `attackerHeroId`, and 30% of a match's players get it
 * on zero rows. The mechanism: the parser resolves `attackerHeroId` by pure
 * string equality between `attackerUnit` (the wire's `attacker_name`) and
 * the ten rostered heroes' class names (`heroIDOrNil`,
 * `services/replay-parser/internal/parse/damage.go`, called from
 * `resolveEvents` in `combatlogfloor.go`) — and `attacker_name` routinely
 * holds an ability, item or modifier name instead of a hero's own class
 * name (`lina_dragon_slave`, `modifier_eul_cyclone`), which never matches.
 * `damageSource`/`targetSource` carry an `npc_dota_hero_*` string on 55.3%
 * of the resulting unattributed rows — the fallback recovering them lives
 * in `apps/api/src/corpus/` (`playerStatsAttribution.ts`), not here: this
 * stream is one of the pins `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts`
 * measures, and the pin's own doc comment names `apps/api/src/corpus/` as
 * the boundary a fallback reading it may live inside.
 */
export interface DerivedPlayerStatsEvent {
  timeSeconds: number;
  clockSeconds: number;
  /** The player this snapshot is about. */
  attackerUnit: string;
  attackerHeroId?: number;
  damageSource: string;
  targetUnit: string;
  targetHeroId?: number;
  targetSource: string;
  lastHits: number;
  networth: number;
  obsWardsPlaced: number;
  slowDuration: number;
  stunDuration: number;
  /** Opaque — see the module comment above on `value`. */
  value: number;
}

/**
 * One `TEAM_BUILDING_KILL` entry — 26 on the probe replay. No `attacker_name`
 * field exists on this type at all (measured), so no attacker unit or hero
 * id is carried — only the attacking TEAM. Which objective fell, when, and
 * how many units died taking it (`totalUnitDeathCount`) — the scale of the
 * fight around an objective, not just its outcome?
 */
export interface DerivedTeamBuildingKill {
  timeSeconds: number;
  clockSeconds: number;
  attackerTeam: number;
  /** The building — always present. */
  targetUnit: string;
  targetHeroId?: number;
  targetTeam: number;
  /** Absent when the building fell alone. */
  totalUnitDeathCount?: number;
  /** Opaque — see the module comment above on `value`. */
  value: number;
}

/**
 * One `KILLSTREAK` entry — 42 on the probe replay. Did this hero go on, or
 * break, a kill streak, and when — a momentum signal `DEATH` alone does not
 * carry?
 */
export interface DerivedKillStreak {
  timeSeconds: number;
  clockSeconds: number;
  attackerUnit: string;
  attackerHeroId?: number;
  targetUnit: string;
  targetHeroId?: number;
  targetSource?: string;
  /** Opaque — see the module comment above on `value`. The streak length. */
  value: number;
}

/**
 * One `MULTIKILL` entry — 14 on the probe replay, the same shape as
 * `DerivedKillStreak`. Did this hero score a multikill, and how many kills
 * did it carry — a teamfight-execution signal distinct from a raw kill
 * count?
 */
export interface DerivedMultiKill {
  timeSeconds: number;
  clockSeconds: number;
  attackerUnit: string;
  attackerHeroId?: number;
  targetUnit: string;
  targetHeroId?: number;
  targetSource?: string;
  /** Opaque — see the module comment above on `value`. The multikill count. */
  value: number;
}

/**
 * One `BUYBACK` entry — 3 on the probe replay, and the sparsest of the
 * eleven: the dump records no attacker/target name field at all for this
 * type, so no unit or hero id is carried. When did this hero buy back, and
 * at what timing cost — a real macro decision with a real gold and tempo
 * cost, currently invisible?
 */
export interface DerivedBuyback {
  timeSeconds: number;
  clockSeconds: number;
  /**
   * Opaque — see the module comment above on `value`. No measurement here
   * says whether this is a player slot, a gold cost or something else.
   */
  value: number;
}

/**
 * One `FIRST_BLOOD` entry — 1 on the probe replay (every match has exactly
 * one). Only `attackerTeam` is observed for this type; no `value` and no
 * unit-name field appears in the dump at all. Who drew first blood and
 * when — the one opening tempo swing every game has exactly once?
 */
export interface DerivedFirstBlood {
  timeSeconds: number;
  clockSeconds: number;
  attackerTeam: number;
}

/**
 * One `GAME_STATE` entry — 10 on the probe replay. Only `value` is observed
 * for this type — the game-state code itself, banked opaque, no enum decode
 * claimed. What phase transition did the game just make, and when — the
 * clock anchor every other stream's timestamp needs to be read against
 * correctly?
 */
export interface DerivedGameStateEvent {
  timeSeconds: number;
  clockSeconds: number;
  /** Opaque — see the module comment above on `value`. */
  value: number;
}

/**
 * Phase 1.5, 01.5-02/01.5-03 (D-01/D-04). One entry of a player's own
 * `kills` list — how many times THIS player killed a given victim slot,
 * across the whole match. Distinct from `metadata.teams.kills` (the
 * team-wide kill feed, out of scope — not part of `players[*]`).
 */
export interface DerivedMatchMetadataKillEntry {
  victimSlot?: number;
  count?: number;
}

/**
 * One entry of a player's own `items` list — an item bought and when, as
 * the SCOREBOARD itself recorded it. Distinct from the combat-log-derived
 * `DerivedItemPurchase` stream this parser already emits.
 */
export interface DerivedMatchMetadataItemPurchase {
  itemId?: number;
  purchaseTime?: number;
}

/**
 * One entry of a player's own `inventory_snapshot` list — a full inventory
 * + stat reading at one `game_time`. Only the nine leaf fields the message
 * census actually observed are carried; `backpackItemId`/`neutralItemId`/
 * `neutralEnhancementId` are declared on the proto but never observed under
 * this callback and are not decoded.
 */
export interface DerivedMatchMetadataInventorySnapshot {
  itemId?: number[];
  gameTime?: number;
  kills?: number;
  deaths?: number;
  assists?: number;
  level?: number;
  /**
   * THE NAMED COLLISION. A whole-match reading AS OF this snapshot's own
   * `gameTime`, a DIFFERENT quantity from the combat log's per-event
   * last-hit increments. The two may never inherit each other's meaning.
   */
  lastHits?: number;
  denies?: number;
  flags?: number;
}

/** One entry of a player's own `auto_style_criteria` list. */
export interface DerivedMatchMetadataAutoStyleCriterion {
  nameToken?: number;
  /**
   * THE NAMED COLLISION. A per-player, per-criterion reading, a DIFFERENT
   * quantity from the combat log's own per-event `value` carried by every
   * combat-log entry type. The two may never inherit each other's meaning.
   */
  value?: number;
}

/** One entry of a player's own `contract_progress` list. */
export interface DerivedMatchMetadataContractProgress {
  guildId?: number;
  eventId?: number;
  challengeInstanceId?: number;
  challengeParameter?: number;
  contractStars?: number;
  contractSlot?: number;
  completed?: boolean;
}

/**
 * One entry of a player's own `event_data` list. Only the eleven scalar
 * leaves plus the two repeated-message leaves the message census actually
 * observed are carried — `eventData` declares 27 fields on the proto; the
 * fifteen never observed under this callback are left undecoded.
 */
export interface DerivedMatchMetadataEventData {
  eventId?: number;
  eventPoints?: number;
  challengeInstanceId?: number;
  challengeQuestId?: number;
  challengeQuestChallengeId?: number;
  challengeCompleted?: boolean;
  challengeRankCompleted?: number;
  challengeRankPreviouslyCompleted?: number;
  eventOwned?: boolean;
  periodicPointAdjustments?: number;
  activeSeasonId?: number;
  /**
   * Observed by the message census as a repeated MESSAGE field but never
   * walked past its own child fields (the census's own nesting-depth
   * bound). Carried as an element COUNT rather than a fabricated
   * sub-struct — this repo does not decode a shape the census never
   * actually saw.
   */
  actionsGrantedCount: number;
  /** Same census-depth limit as `actionsGrantedCount` above. */
  periodicResourcesCount: number;
}

/** One entry of a player's own `victory_prediction` list. */
export interface DerivedMatchMetadataVictoryPrediction {
  itemId?: number;
  itemDefIndex?: number;
  startingValue?: number;
  isVictory?: boolean;
}

/**
 * A player's own `overworld_rewards` — singular on the proto, unlike every
 * other nested structure above, which are repeated lists.
 */
export interface DerivedMatchMetadataOverworldRewards {
  overworldId?: number;
  /**
   * Observed by the message census as a singular MESSAGE field but never
   * walked past its own `token_counts` list, for the identical
   * census-depth reason `DerivedMatchMetadataEventData.actionsGrantedCount`
   * states. Carried as an element count of `token_counts`, never a
   * fabricated sub-struct.
   */
  tokenCount: number;
}

/**
 * Phase 1.5, 01.5-02/01.5-03 (D-01/D-04). One row of
 * `OnCDOTAMatchMetadataFile`'s `metadata.teams.players[*]` — the Dota
 * client's own post-match scoreboard, ten rows per replay (two teams of
 * five), keyed by `matchId`/`teamNumber`/`playerSlot`. Mirrors
 * `services/replay-parser/internal/parse/metadatafile.go`'s
 * `MatchMetadataPlayer` field for field, never guessed from a name.
 *
 * **Every field below is OPTIONAL** except the three join keys — this
 * decoder has no population yet to apply `combatlogfloor.go`'s measured
 * plain/pointer rule to (set on EVERY entry of its type => required; set
 * on a SUBSET => optional). 01.5-05's wider pass is what earns
 * `setOn`/`entries` pairs; until then, optional is the honest state.
 *
 * **The four-way name-collision clause** (mandatory,
 * `docs/REPLAY-FIELD-BARS.md` § "The message-layer bar"). Four leaf names
 * collide with a combat-log field's bare name, none observed under
 * `OnCMsgDOTACombatLogEntry` — a scoreboard's whole-match per-player total
 * may never inherit a combat-log field's per-event meaning:
 * `stunDuration` (this interface, the NAMED case — see its own doc
 * comment), `value` (nested, `autoStyleCriteria[].value`), `lastHits`
 * (nested, `inventorySnapshot[].lastHits`), and `type`
 * (`metadata.mvp_data.mvps.accolades.type`, OUT OF SCOPE — not part of
 * `metadata.teams.players[*]` and not decoded anywhere in this parser).
 *
 * **`*X16` fields are carried EXACTLY as the wire sends them**, never
 * divided by sixteen — the suffix is a scaling CLAIM read off a name,
 * never a fact; its rung-1 tie is recorded UNBUILDABLE in
 * `docs/REPLAY-FIELD-BARS.md`. 01.5-07 is where an agreement number, if
 * any, gets computed.
 */
export interface DerivedMatchMetadataPlayer {
  // --- Join keys — always present: a row nobody can join to anything else
  // is not worth carrying. ---
  matchId: number;
  teamNumber: number;
  playerSlot: number;

  // --- The per-player score family. ---
  farmScore?: number;
  fightScore?: number;
  pushScore?: number;
  supportScore?: number;

  // --- The per-player counters family. ---
  campsStacked?: number;
  wardsDewarded?: number;
  couriersKilled?: number;
  rapiersPurchased?: number;
  aegisSnatched?: number;
  rampages?: number;
  tripleKills?: number;
  observerWardsPlaced?: number;
  sentryWardsPlaced?: number;
  supportGoldSpent?: number;
  winStreak?: number;
  bestWinStreak?: number;
  /** Raw bitmask, banked opaque and undecoded here. */
  laneSelectionFlags?: number;
  /** `EDOTAMMRBoostType` enum, carried as its raw integer — no decode claimed. */
  rankMmrBoostType?: number;
  heroXp?: number;
  featuredHeroStickerIndex?: number;
  featuredHeroStickerQuality?: number;
  /** Which slot within its team — distinct from the `teamNumber` join key. */
  teamSlot?: number;
  gamePlayerId?: number;

  // --- The ranking family. `*X16` fields are carried EXACTLY as the wire
  // sends them — see this interface's own doc comment. ---
  netWorthRank?: number;
  avgGpmX16?: number;
  avgXpmX16?: number;
  avgKillsX16?: number;
  avgAssistsX16?: number;
  avgDeathsX16?: number;
  bestGpmX16?: number;
  bestXpmX16?: number;
  bestKillsX16?: number;
  bestAssistsX16?: number;
  avgStatsCalibrated?: boolean;

  /**
   * THE NAMED COLLISION. A per-player, whole-match total, a DIFFERENT
   * quantity from the combat log's per-event
   * `DerivedPlayerStatsEvent.stunDuration`. The two may never inherit
   * each other's meaning; 01.5-07 measures their agreement, never
   * assumes it.
   */
  stunDuration?: number;

  // --- The residual: repeated scalars, then the nested structures. ---
  abilityUpgrades?: number[];
  graphHeroDamage?: number[];
  graphNetWorth?: number[];
  guildIds?: number[];
  levelUpTimes?: number[];

  /** Carries the named `value` collision (see this field's own type). */
  autoStyleCriteria?: DerivedMatchMetadataAutoStyleCriterion[];
  contractProgress?: DerivedMatchMetadataContractProgress[];
  eventData?: DerivedMatchMetadataEventData[];
  /** Carries the named `lastHits` collision (see this field's own type). */
  inventorySnapshot?: DerivedMatchMetadataInventorySnapshot[];
  items?: DerivedMatchMetadataItemPurchase[];
  /** This player's own kill breakdown — distinct from the team-wide kill feed. */
  kills?: DerivedMatchMetadataKillEntry[];
  /** Singular, not a list. */
  overworldRewards?: DerivedMatchMetadataOverworldRewards;
  victoryPrediction?: DerivedMatchMetadataVictoryPrediction[];
}

/**
 * Phase 1.5, 01.5-04 (D-02). One `CMsgSource1LegacyGameEvent` fire, resolved
 * to a NAMED key bag through the replay's OWN runtime descriptor table
 * (`CMsgSource1LegacyGameEventList`) — 364 event names declared per replay,
 * none of them known to a compiled proto. Mirrors
 * `services/replay-parser/internal/parse/gameevents.go`'s `GameEvent`
 * field for field.
 *
 * **`keys` is a dynamic bag, not a fixed field list** — its member names are
 * whatever THIS event's own descriptor declares, which is why
 * `readDerivedPlayback.ts`'s schema validates it with `z.record`, never
 * `z.object` (a fixed object schema would silently strip every key it does
 * not name and bank an empty bag with no error anywhere).
 *
 * **No name in this layer has a referee yet**
 * (`docs/REPLAY-FIELD-BARS.md` § "The game-events bar") — this stream is
 * banked as evidence and interpreted by nothing;
 * `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` pins that no
 * route, service or analyzer reads it yet.
 */
export interface DerivedGameEvent {
  /** Continuous match-clock seconds — the same convention every other per-event stream uses. */
  timeSeconds: number;
  /** The whole, pause-adjusted second of the match this event fired in. */
  clockSeconds: number;
  /** Resolved through the replay's own descriptor table, never guessed from the fire's numeric id alone. */
  name: string;
  /**
   * The fire's own key bag, keyed by the descriptor's declared key NAMES —
   * a bare scalar per key (string, number or boolean), never a
   * `{wireType, value}` wrapper: the Go decoder's `MarshalJSON` drops the
   * wire type at serialisation, which is what lets this reach `z.record` on
   * the TS side as a plain value.
   */
  keys: Record<string, string | number | boolean>;
}

/** The `match_replay_derived` payload as our parser writes it. */
export interface DerivedReplay {
  positions: DerivedPositionSample[];
  /**
   * Absent on rows written before SPEC-0037 §F taught the parser the combat
   * log, and on matches where the stream could not be attributed (see
   * `creepDeathsUnavailable`). Optional rather than defaulted to `[]`: an empty
   * array would claim the parser looked and found no creep died, which is false
   * and unfalsifiable.
   */
  creepDeaths?: DerivedCreepDeath[];
  /**
   * Hero deaths with their killer NAMED, including when the killer is not a
   * hero (SPEC-0041). Absent on every row parsed before that spec — data, not
   * error, the way `creepDeaths` is absent on pre-§F rows.
   */
  heroDeaths?: DerivedHeroDeath[];
  /**
   * Why `creepDeaths` is absent although this parser did look — an attacker
   * the combat log calls a hero that `PlayerResource` never lists, and that
   * the owner rules could not pin to exactly one hero either (see
   * `DerivedOwnedUnit`). The Lone Druid bear was the first such case and is no
   * longer one; what remains here is genuine ambiguity.
   *
   * The distinction is load-bearing in two directions. Downstream it separates
   * "this parser had no creep support" from "it had support and refused",
   * which is the difference between re-parsing the match and not bothering.
   * Upstream it is why the positions survive at all: an unresolvable creep
   * ATTACKER says nothing about hero positions, so failing the whole match
   * would discard the tier-3 data this spec exists for over a stream that is a
   * side effect of it — on a match whose replay expires inside 57 days.
   */
  creepDeathsUnavailable?: string;
  /**
   * Absent on rows written before the parser learned hero-owned units. An
   * EMPTY array is a real answer — no hero controlled a non-hero unit — and is
   * why this is not defaulted: the two states differ, and only one of them
   * means "nobody looked".
   */
  ownedUnits?: DerivedOwnedUnit[];
  /**
   * Item purchases read from the replay's own combat log (SPEC-0042). Absent
   * on every row parsed before it, the way `heroDeaths` is absent on pre-0041
   * rows — and NOT backfilled, deliberately: `hasDerived` was left unextended
   * so no banked row is re-queued for a re-download it does not need.
   *
   * The stream exists because the vendor route is closed, not because the
   * replay is a nicer source. STRATZ serves `stats.itemPurchases` only for
   * matches it has itself parsed — 5 of 521 public-cohort matches, measured
   * 2026-08-09 — and a rank-stratified sample is the only thing a bracket
   * comparison can be built on.
   */
  itemPurchases?: DerivedItemPurchase[];
  /**
   * Item USES (SPEC-0044), absent on every row parsed before it and NOT
   * backfilled — `hasDerived` stays unextended, so coverage grows forward from
   * the next acquisition rather than by re-downloading replays that already
   * gave us what they had.
   */
  itemUses?: DerivedItemUse[];
  /**
   * Damage and modifier events (SPEC-0045), on the same forward-only terms as
   * the two streams above. By far the largest of them — ~28,000 and ~15,900
   * entries a match — and the only pair that can say what STATE a hero was in
   * when damage landed, which is the half Valve's own damage screens do not
   * ship.
   */
  damage?: DerivedDamageEvent[];
  modifiers?: DerivedModifierEvent[];
  /**
   * Per-slot rank tiers (SPEC-0050), on the same forward-only terms as the four
   * streams above — absent on every row parsed before it, and `hasDerived` is
   * not extended, so no banked row is re-queued for a download it does not need.
   * The `.dem` files still on disk get it through `pnpm replay:reparse-local`,
   * which costs 0 vendor calls.
   */
  playerRanks?: DerivedPlayerRank[];
  /**
   * Gold-lost steps (SPEC-0067), on the same forward-only terms as the five
   * streams above. **Reachable only from a `.dem`** — it is entity state, so no
   * banked combat-log stream can recover it — which makes the population
   * exactly the replays still on disk plus every future acquisition, and makes
   * `pnpm replay:reparse-local` (0 vendor calls, replays kept) the only door to
   * the ones we already hold.
   */
  goldLostSteps?: DerivedGoldLostStep[];
  /**
   * Per-second hero resources (Phase 1.1 Tier A), on the same forward-only
   * terms as the six streams above — absent on every row parsed before it, and
   * `hasDerived` is not extended, so no banked row is re-queued for a download
   * it does not need. Like the gold-lost steps it is ENTITY state, so no banked
   * combat-log stream can recover it: the population is exactly the `.dem`
   * still on disk plus every future acquisition, and
   * `pnpm replay:reparse-local` is the only door to the first group.
   */
  resourceSamples?: DerivedResourceSample[];
  /**
   * Per-second hero POSSESSION and cooldown state (Phase 1.1 Tier B), on the
   * same forward-only terms as the seven streams above — absent on every row
   * parsed before it, and `hasDerived` is not extended, so no banked row is
   * re-queued for a download it does not need. Entity state again, so no banked
   * combat-log stream can recover it: the population is exactly the `.dem`
   * still on disk plus every future acquisition, and `pnpm
   * replay:reparse-local` is the only door to the first group.
   *
   * **It is by far the widest stream this parser writes.** A row carries every
   * occupied slot of BOTH handle arrays, so its size tracks match length AND
   * inventory depth: match 8916184747 produced 25,778 rows holding 537,028 slot
   * entries — 105.7 MB of JSONL, roughly two orders of magnitude past its
   * siblings. Measured on 2026-08-22, not estimated, and stated in the type
   * because that is where an operator meets it before a disk alert does.
   */
  itemStates?: DerivedItemStateSample[];
  /**
   * SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor streams, on the
   * same forward-only terms as every stream above — absent on every row
   * parsed before this version, NOT backfilled, `hasDerived` deliberately
   * unextended, and `pnpm replay:reparse-local` is the door to the replays
   * still on disk. Absent means "this row was banked before the parser
   * learned this stream"; an empty array is a real answer (e.g. `buyback`
   * on a match nobody bought back in) and the two must not collapse.
   */
  heals?: DerivedHealEvent[];
  abilityCasts?: DerivedAbilityCast[];
  abilityTriggers?: DerivedAbilityTrigger[];
  criticalDamage?: DerivedCriticalDamage[];
  playerStats?: DerivedPlayerStatsEvent[];
  teamBuildingKills?: DerivedTeamBuildingKill[];
  killStreaks?: DerivedKillStreak[];
  multiKills?: DerivedMultiKill[];
  buybacks?: DerivedBuyback[];
  firstBloods?: DerivedFirstBlood[];
  gameStates?: DerivedGameStateEvent[];
  /**
   * SPEC-0086 Task 2 (01.3-09). The time-aware sibling of `ownedUnits`, on
   * `itemStates`'s own forward-only terms — absent on every row parsed
   * before this version, NOT backfilled, `hasDerived` deliberately
   * unextended. An empty array is a real answer (a hero who owned nothing
   * at every observed second), distinct from a parse that never looked.
   */
  ownedUnitSamples?: DerivedOwnedUnitSample[];
  /**
   * Phase 1.5, 01.5-03 (D-01/D-04). The Dota client's own post-match
   * scoreboard, ten rows per replay, keyed by match and player — absent on
   * every row parsed before this version, NOT backfilled, `hasDerived`
   * deliberately unextended, and `pnpm replay:reparse-local` is the door to
   * the replays still on disk. Absent means "this row was banked before the
   * parser learned this stream"; an empty array is a real answer (a
   * scoreboard the message census still saw despite zero real per-player
   * rows) and the two must not collapse.
   */
  matchMetadataPlayers?: DerivedMatchMetadataPlayer[];
  /**
   * Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag, on
   * `matchMetadataPlayers`'s own forward-only terms — absent on every row
   * parsed before this version, NOT backfilled, `hasDerived` deliberately
   * unextended, and `pnpm replay:reparse-local` is the door to the replays
   * still on disk. Absent means "this row was banked before the parser
   * learned this stream"; an empty array is a real answer (a replay whose
   * descriptor table declared events but never fired one this parser could
   * resolve) and the two must not collapse.
   */
  gameEvents?: DerivedGameEvent[];
}

/**
 * The two streams of one parse, together — what a detector needs when it
 * reads material only our parser has (SPEC-0039).
 *
 * They travel as a pair because neither answers alone: the combat log says
 * WHAT died and to whom, and its own `location_x/y` are 0.0 on current
 * builds, so the only thing that can place an event on the map is the hero
 * position stream from the SAME parse. Splitting them across two inputs would
 * let a caller pass a vendor playback next to our combat log, which is two
 * clocks and two coverages pretending to be one source.
 */
export interface ParsedReplay {
  creepDeaths: readonly DerivedCreepDeath[];
  /** Hero positions from this same parse, in the vendor's vocabulary. */
  playback: MatchPlayback;
  /**
   * Hero deaths with their killer named (SPEC-0041). Optional because rows
   * banked before that spec do not carry the stream, and their replays are
   * mostly past the 57-day window — an absence no re-parse can fill.
   */
  heroDeaths?: readonly DerivedHeroDeath[];
  /**
   * Item purchases (SPEC-0042/0043), mirroring `heroDeaths`: absent on rows
   * banked before the stream existed, and absence must stay distinct from
   * "the parser looked and nobody bought" — an empty array is that second,
   * real answer.
   */
  itemPurchases?: readonly DerivedItemPurchase[];
  /**
   * Item uses (SPEC-0044), on the same absence terms as the two above. A
   * consumer that reads this next to `itemPurchases` is holding the only pair
   * that can say whether a player HAD an item, rather than whether they paid
   * for one — and the difference is not small: the surplus is ≥2 on 129 of 137
   * measured hero-slots.
   */
  itemUses?: readonly DerivedItemUse[];
  /**
   * Damage and modifier events (SPEC-0045), on the same absence terms. Read
   * together they are the state-at-death input; read alone, `damage` is an
   * accounting screen Valve already ships, which is why no detector reads
   * either until the §C probe has found a mechanism.
   */
  damage?: readonly DerivedDamageEvent[];
  modifiers?: readonly DerivedModifierEvent[];
  /**
   * Per-slot rank tiers (SPEC-0050), on the same absence terms. Surfaced here
   * because the agreement measurement reads a parse the way a detector would —
   * but **no detector, report, benchmark or cohort label may read it** until
   * ADR-0019 gate 2 is opened on a measured number, and gate 6's mixing rule
   * stands either way. A test pins that nothing does.
   */
  playerRanks?: readonly DerivedPlayerRank[];
  /**
   * Gold-lost steps (SPEC-0067), on the same absence terms. Surfaced here so the
   * measurement probe reads a parse the way a detector would — but **no
   * detector, report or benchmark may read it** until §B has measured the
   * alignment and the bracket comparison. A test pins that nothing does.
   */
  goldLostSteps?: readonly DerivedGoldLostStep[];
  /**
   * Per-second hero resources (Phase 1.1 Tier A), on the same absence terms as
   * every stream above: absent when the parse never looked, `[]` when it looked
   * and the wire named no slot — and the two must stay distinct, because a
   * fabricated «the parser saw full health» is exactly the shape that withdrew
   * `items.tp-discipline`. **No detector, report or benchmark may read it**
   * until the four keys carry a corpus-scale verdict in
   * `docs/DATA-VERDICTS.md`. A test pins that nothing does.
   */
  resourceSamples?: readonly DerivedResourceSample[];
  /**
   * Per-second hero possession and cooldown state (Phase 1.1 Tier B), on the
   * same absence terms as every stream above: absent when the parse never
   * looked, `[]` when it looked and the wire named no slot — and the two must
   * stay distinct, because a fabricated «the parser saw an empty inventory» is
   * exactly the shape that withdrew `items.tp-discipline`.
   *
   * **No detector, report or benchmark may read it.** The JOIN carries a
   * verdict in `docs/DATA-VERDICTS.md`; what the fields are worth as a coaching
   * signal does not, and the ability leg's OWNERSHIP claim has no falsifier at
   * all. A test pins that nothing reads this.
   */
  itemStates?: readonly DerivedItemStateSample[];
  /**
   * Time-aware ownership (SPEC-0086 Task 2, 01.3-09), on `itemStates`'s own
   * absence terms: absent when the parse never looked, `[]` when it looked
   * and the hero owned nothing at any observed second. **No detector, report
   * or benchmark may read it** — the named consumers (dominated-creep
   * impact, the damage/mitigation matrix) are deferred by CONTEXT.md until
   * the read floor is complete. A test pins that nothing does.
   */
  ownedUnitSamples?: readonly DerivedOwnedUnitSample[];
  /**
   * Phase 1.5, 01.5-03 (D-01/D-04). The Dota client's own post-match
   * scoreboard, on the same absence terms as every stream above: absent
   * when the parse never looked, `[]` when it looked and named no player
   * row — and the two must stay distinct on the same "this parse never
   * looked" principle the streams above already state. Unlike the streams
   * this parser stopped wiring into `ParsedReplay` (abilityCasts, ...),
   * this ONE reaches the analyzer's own type — a scoreboard row is
   * the eventual dialogue-evidence input this plan's objective names,
   * not a read-floor stream with no consumer yet.
   */
  matchMetadataPlayers?: readonly DerivedMatchMetadataPlayer[];
  /**
   * Phase 1.5, 01.5-04 (D-02). The dynamic game-events key bag, on the same
   * absence terms as every stream above: absent when the parse never
   * looked, `[]` when it looked and resolved no fire against the
   * descriptor table. **No detector, report, service or route may read
   * it** — no name in this layer has a referee yet
   * (`docs/REPLAY-FIELD-BARS.md` § "The game-events bar"), unlike
   * `matchMetadataPlayers` beside it, which already has a named consumer.
   * `apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts` pins that
   * nothing does.
   */
  gameEvents?: readonly DerivedGameEvent[];
  /**
   * Phase 7, 07-06. The `HEAL` stream, on the same absence terms as every
   * stream above: absent when the parse never looked, `[]` when it looked
   * and resolved no heal at all — and the two must stay distinct on the
   * same "this parse never looked" principle. Unlike its read-floor
   * siblings (`abilityCasts`, `playerStats`, ...), this ONE now reaches the
   * analyzer's own type: `healingService.ts`'s `buildMatchHealing` is its
   * named consumer, reading it through {@link summariseMatchHealing}.
   *
   * `resourceSampleHasNoConsumer.test.ts`'s heal-stream row is intentionally
   * NOT deleted here: its own doc comment ties retirement to a verdict
   * landing in `docs/DATA-VERDICTS.md`, and the 2026-09-03 doc quarantine
   * moved that file to `docs/archive/registries/DATA-VERDICTS.md` — archived,
   * non-normative, not a place to land a new verdict. This field's own
   * consumer stays outside that pin's reach without any change there: the
   * pin's route/service check scans for the reader function name
   * (`readDerivedHeals`), which `healingService.ts` never spells — it reads
   * this composed field instead, the same way `damageService.ts` never
   * spells `readDerivedDamage`.
   */
  heals?: readonly DerivedHealEvent[];
}

/**
 * Who played which hero. The replay identifies heroes; only the cached match
 * payload knows the people behind them, and detectors address players by
 * `steamAccountId`.
 */
export interface ReplayRosterEntry {
  steamAccountId: number;
  heroId: number;
  isRadiant: boolean;
}

export interface MapReplayDerivedInput {
  matchId: number;
  durationSeconds: number;
  derived: DerivedReplay;
  /** Players in payload order — the mapped output keeps that order. */
  roster: readonly ReplayRosterEntry[];
}

/**
 * Builds a `MatchPlayback` from parser output.
 *
 * **Only `positions` is populated, and the other four streams stay absent.**
 * This is a combination the vendor never produces — STRATZ serves all five
 * streams together or none — so it is worth stating why it is honest rather
 * than lossy: absent means "this source does not carry it", which is exactly
 * true here, and every detector already treats an absent stream as a reason to
 * stay silent (`.claude/rules/analysis-quality.md`: missing data ⇒ the
 * detector is silent and the gap is reported, never estimated).
 *
 * **All three shipped finders now tolerate that, and the corpus measurement
 * is what forced the third one to.** `findDeadMapDeaths` and
 * `findRotationDeaths` read `positions` and guard on it alone.
 * `findSpaceCreationRuns` also reads `csEvents`, and used to do so through
 * `?? []` — so on a positions-only source it did not stay silent, it reported
 * `selfCsCount: 0 / alliedCsCount: 0 / alliedCsGold: 0`. Those zeros were
 * FABRICATED, which is the one thing `.claude/rules/analysis-quality.md`
 * forbids outright, and no caller could tell them from a real zero.
 *
 * **Closed 2026-08-10** (founder decision, branch (b)): an absent viewer
 * stream silences the finder, and an absent ALLY stream omits the `alliedFarm`
 * group instead of summing zeros — so pointing a detector at this source now
 * costs the farm clause, not the truth. Recorded here because the next person
 * to wire a detector to parser output will read this file first.
 *
 * **Silence has a value since 2026-08-11**: `findSpaceCreationRuns` and
 * `findRotationDeaths` return `undefined` for a match they could not judge and
 * `[]` only for one they judged. A positions-only source therefore answers
 * `undefined` to the first of them — which SPEC-0032's C4 renders as «not
 * covered» rather than as a measured «you never held a lane alone».
 *
 * A roster hero with no samples gets NO `positions` array rather than an empty
 * one — an empty array would claim the parser looked and found the hero
 * nowhere, which is a different (and false) statement.
 *
 * **The two sources do not cover the same clock, at either end** (measured
 * corpus-wide, SPEC-0037 §E):
 *
 * | source | first sample | last sample |
 * | ------ | ------------ | ----------- |
 * | STRATZ | −89 s (pre-horn strategy window) | exactly `durationSeconds` |
 * | ours   | 0 s (the horn)                   | `durationSeconds + 145` |
 *
 * The tail is 144–145 s on 147 of 149 corpus matches, at durations spanning
 * 2.5×, which is a fixed post-game recording period rather than data. Two
 * matches deviate (141 s, 135 s) and are being investigated under §D, since a
 * drifting clock offset is what a broken pause accounting would look like.
 *
 * It is genuinely post-game, and the check was direct rather than arithmetic
 * because both readings fit the endpoints: at t = 600 both sources put the
 * same hero within 0.4 grid units of each other, so the clocks are aligned
 * and the extra seconds are at the end.
 *
 * **Nothing is trimmed here.** Making two sources look identical by
 * destroying data one of them has is the wrong direction, and §E measured the
 * cost of leaving it: trimming both to the shared span moves the overall
 * finding-flip rate from 4.66% to 4.58%. Both asymmetries are real and both
 * are nearly irrelevant to findings.
 */
export function mapReplayDerived(input: MapReplayDerivedInput): MatchPlayback {
  const byHero = new Map<number, PositionSample[]>();
  for (const sample of input.derived.positions) {
    const samples = byHero.get(sample.heroId);
    const mapped: PositionSample = {
      timeSeconds: sample.timeSeconds,
      x: sample.x,
      y: sample.y,
    };
    if (samples === undefined) byHero.set(sample.heroId, [mapped]);
    else samples.push(mapped);
  }

  return {
    matchId: input.matchId,
    durationSeconds: input.durationSeconds,
    players: input.roster.map((entry): PlayerPlayback => {
      const player: PlayerPlayback = {
        steamAccountId: entry.steamAccountId,
        heroId: entry.heroId,
        isRadiant: entry.isRadiant,
      };
      const samples = byHero.get(entry.heroId);
      if (samples !== undefined) {
        // Sorted here for the same reason the vendor mapper sorts: the type's
        // contract promises ascending time so that no consumer re-sorts.
        player.positions = [...samples].sort(
          (a, b) => a.timeSeconds - b.timeSeconds,
        );
      }
      return player;
    }),
  };
}
