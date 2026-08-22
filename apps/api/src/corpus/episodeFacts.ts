import {
  HERO_SPIKES,
  heroNamesFromStream,
  pairGoldLostSteps,
  regionAt,
  EPISODE_FACTS_VERSION,
  type DeathEvent,
  type DerivedDamageEvent,
  type DerivedGoldLostStep,
  type DerivedHeroDeath,
  type DerivedItemPurchase,
  type DerivedItemStateSample,
  type DerivedItemUse,
  type DerivedModifierEvent,
  type DerivedResourceSample,
  type EpisodeAvailabilityFactor,
  type EpisodeAvailabilityOption,
  type EpisodeControlFactor,
  type EpisodeDamageFactor,
  type EpisodeFacts,
  type EpisodeItemsFactor,
  type EpisodePhaseFactor,
  type EpisodePositioningFactor,
  type EpisodePresenceFactor,
  type EpisodePriceFactor,
  type EpisodeResourceFactor,
  type EpisodeSurpriseFactor,
  type GoldLostPair,
  type HeroSpike,
  type Match,
  type MatchEpisodes,
  type MatchPlayback,
  type ParsedReplay,
  type PositionSample,
  spikeFor,
} from "@dotacoach/core";

import {
  buildDisableIntervals,
  clipDisablesToWindow,
  emptyPairingAudit,
  unionDisabledSecondsBefore,
  type DisableInterval,
} from "./disableIntervals";
import {
  lastRowAtOrBefore,
  livingSampleAt,
  freshSampleAt,
  type FreshSample,
} from "./disableCrowd";
import { burstEndingAt } from "./saveItemWindow";

/**
 * SPEC-0068 — death-episode FACTS from banked streams. Pure: no I/O, no
 * database, no clock. The api owns storage and iteration; this module owns the
 * one implementation of «what is an episode's factor», so the probe, the bank
 * and any later reader cannot drift apart.
 *
 * Reuse over reinvention, per the spec's verification protocol: control comes
 * from `disableIntervals` (SPEC-0049's published union), the alive test from
 * `disableCrowd` (SPEC-0057's corpse rejection), the killing window from
 * `saveItemWindow.burstEndingAt` (SPEC-0066's voting values), the gold pairing
 * from `pairGoldLostSteps` (SPEC-0067, 99.2%), and source crediting from
 * `heroNamesFromStream` (SPEC-0058). A factor this module cannot compute from
 * those parts ships ABSENT.
 */

// ---------------------------------------------------------------------------
// Windows — every constant names its provenance (analysis-quality category 2/3)
// ---------------------------------------------------------------------------

/**
 * The pre-death union window for the control factor — SPEC-0049 §B.3's own 10 s
 * (`DISABLED_SECONDS_WINDOW` in both probes), NOT a fresh choice: the
 * acceptance bar is reproducing that spec's published union figures, and a
 * different window would measure a different quantity while printing the same
 * heading. _[The spec's «5 s precedent» line refers to SPEC-0045 §C's
 * began-within measure; the UNION the bar reproduces was always 10 s —
 * recorded as an implemented-as note in the spec.]_
 */
export const CONTROL_UNION_WINDOW_SECONDS = 10;

/** Printed by the probe's coverage mode, never voting. */
export const CONTROL_WINDOW_SWEEP = [5, 10, 15] as const;

/**
 * SPEC-0066 §B.2's killing window, voting values: consecutive incoming-damage
 * gaps ≤2.0 s, never starting more than 10 s before the anchor. Reused, not
 * re-derived — that spec swept 1.0/2.0/3.0 and 2.0 voted.
 */
export const EPISODE_BURST_GAP_SECONDS = 2.0;
export const EPISODE_BURST_CAP_SECONDS = 10;

/**
 * How far before the burst's first entry the surprise factor reads visibility.
 * Category 3 without a corpus-calibrated fire rate yet — it gates no claim
 * stronger than «seen/unseen just before the engagement», and the probe's
 * coverage mode prints the 3/5/10 sweep so the calibration debt is visible
 * rather than hidden.
 */
export const SURPRISE_PRE_WINDOW_SECONDS = 5;
export const SURPRISE_WINDOW_SWEEP = [3, 5, 10] as const;

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export interface EpisodeRosterEntry {
  heroId: number;
  isRadiant: boolean;
  /** From the cached match; feeds the unfarmed ESTIMATE only. */
  goldPerMinute?: number;
  /** Cached-match death clocks, ascending — the fallback anchor and the alive
   * test when our parse's death stream is absent. */
  deathTimes?: readonly number[];
  /** Cached-match per-death events — killer identity on the fallback path. */
  deathEvents?: readonly DeathEvent[];
}

export interface EpisodeExtractionInput {
  matchId: number;
  durationSeconds: number;
  /** Cached-match players in payload order — an entry's index IS its slot. */
  roster: readonly EpisodeRosterEntry[];
  /** Positions, from either source (vendor playback or our parse) — the two
   * are indistinguishable by construction (SPEC-0037 ⚠ Q2). */
  playback?: MatchPlayback;
  heroDeaths?: readonly DerivedHeroDeath[];
  damage?: readonly DerivedDamageEvent[];
  modifiers?: readonly DerivedModifierEvent[];
  itemPurchases?: readonly DerivedItemPurchase[];
  itemUses?: readonly DerivedItemUse[];
  goldLostSteps?: readonly DerivedGoldLostStep[];
  /**
   * Per-second hero RESOURCE state (Phase 1.1 Tier A). Absent ⇒ the
   * `resources` factor is absent on every episode of this match; it is never
   * defaulted to `[]`, which would claim the parse looked and found every hero
   * at nothing — the same distinction `goldLostSteps` and `itemUses` keep.
   */
  resourceSamples?: readonly DerivedResourceSample[];
  /**
   * Per-second hero POSSESSION state (Phase 1.1 Tier B), on the same absence
   * contract. ~105.7 MB per match: it is indexed once below and never scanned
   * inside the per-death loop.
   */
  itemStates?: readonly DerivedItemStateSample[];
  /** Valve keys the `behavior` bitmask calls activatable (SPEC-0066 §A) —
   * supplied by the caller because the datafeed snapshot is I/O. */
  activatableItems?: ReadonlySet<string>;
  /** The knowledge base's spike definitions (SPEC-0069) — the `phase`
   * factor's input. Absent ⇒ no episode carries a phase. */
  spikes?: readonly HeroSpike[];
}

// ---------------------------------------------------------------------------
// Extraction
// ---------------------------------------------------------------------------

interface DeathAnchor {
  victimHeroId: number;
  timeSeconds: number;
  clockSeconds: number;
  killer?: { kind: string; unit?: string; heroId?: number };
  /** The derived stream's row, when that is where the anchor came from — the
   * identity `pairGoldLostSteps` pairs against. */
  derived?: DerivedHeroDeath;
}

/**
 * Every death of every player in the match, one `EpisodeFacts` each.
 *
 * `undefined` when NO death anchor exists in any input — «this match cannot be
 * episoded», which the caller reports as a coverage note. A match whose anchors
 * exist but whose players never died returns an empty list: a real answer.
 */
export function computeMatchEpisodes(
  input: EpisodeExtractionInput,
): MatchEpisodes | undefined {
  const anchors = collectAnchors(input);
  if (anchors === undefined) return undefined;

  const positionsOf = new Map<number, readonly PositionSample[]>();
  for (const player of input.playback?.players ?? []) {
    if (player.positions !== undefined) {
      positionsOf.set(player.heroId, player.positions);
    }
  }

  // «Alive at this instant» is answered from the stream that knows (the
  // SPEC-0057 rule): derived death times when our parse looked, the cached
  // match's otherwise. Never mixed per hero — one source per match.
  const deathTimesOf = new Map<number, number[]>();
  for (const anchor of anchors.list) {
    const times = deathTimesOf.get(anchor.victimHeroId) ?? [];
    times.push(anchor.timeSeconds);
    deathTimesOf.set(anchor.victimHeroId, times);
  }
  for (const times of deathTimesOf.values()) times.sort((a, b) => a - b);

  const sideOf = new Map(
    input.roster.map((entry) => [entry.heroId, entry.isRadiant]),
  );
  const slotOf = new Map(
    input.roster.map((entry, index) => [entry.heroId, index]),
  );
  const gpmOf = new Map(
    input.roster.map((entry) => [entry.heroId, entry.goldPerMinute]),
  );

  // Indexed ONCE per match, never per death — the corpus-loop lesson every
  // recent probe carries.
  const disablesByBearer =
    input.modifiers === undefined
      ? undefined
      : buildDisableIntervals(input.modifiers, emptyPairingAudit());
  const incomingOf = groupIncoming(input.damage);
  const sourceOwners =
    input.damage === undefined ? undefined : heroNamesFromStream(input.damage);
  const ownedOf = groupOwned(input.damage, sourceOwners);
  const involvedOf = groupInvolved(input.damage, input.modifiers);
  const purchasesOf = groupBy(input.itemPurchases, (row) => row.buyerHeroId);
  const usesOf = groupBy(input.itemUses, (row) => row.userHeroId);
  // Both entity-state streams are indexed here too, for the same reason: the
  // possession stream alone carries ~537,000 slot entries per match, so a scan
  // per death would be a scan per death of the whole match.
  const resourcesOf = groupByTime(input.resourceSamples, (row) => row.heroId);
  const itemStatesOf = groupByTime(input.itemStates, (row) => row.heroId);
  const goldPairs = pairGold(input.goldLostSteps, input.heroDeaths);
  const spikeAtOf = computeSpikes(input, purchasesOf);

  const episodes: EpisodeFacts[] = [];
  const ordinalOf = new Map<number, number>();
  const ordered = [...anchors.list].sort(
    (a, b) => a.timeSeconds - b.timeSeconds,
  );

  for (const anchor of ordered) {
    const victim = anchor.victimHeroId;
    const slot = slotOf.get(victim);
    // A death of a hero the cached roster does not seat cannot be an episode:
    // no slot, no side, no enemies. Dropped and counted by the caller's
    // completeness line rather than banked half-identified.
    if (slot === undefined) continue;
    const deathIndex = ordinalOf.get(victim) ?? 0;
    ordinalOf.set(victim, deathIndex + 1);

    const at = anchor.timeSeconds;
    const victimIsRadiant = sideOf.get(victim) === true;

    // A covered match whose builder holds no entry for this hero means «never
    // disabled» — zeros, a real answer — while an absent modifier stream means
    // the factor cannot speak at all. The `?? []` is that distinction.
    const control = controlFactor(
      disablesByBearer === undefined
        ? undefined
        : (disablesByBearer.get(victim) ?? []),
      at,
    );
    const victimAt = livingSampleAt(
      positionsOf.get(victim),
      deathTimesOf.get(victim),
      at,
    );
    const positioning = positioningFactor(
      victimAt,
      input.roster,
      positionsOf,
      deathTimesOf,
      victim,
      victimIsRadiant,
      at,
    );
    const presence = presenceFactor(
      victimAt,
      input.roster,
      positionsOf,
      deathTimesOf,
      victim,
      victimIsRadiant,
      at,
    );

    const incoming = incomingOf?.get(victim) ?? [];
    const burst =
      input.damage === undefined
        ? undefined
        : burstEndingAt(
            incoming,
            at,
            EPISODE_BURST_GAP_SECONDS,
            EPISODE_BURST_CAP_SECONDS,
          );
    const damage =
      burst === undefined || sourceOwners === undefined
        ? undefined
        : damageFactor(
            incoming,
            ownedOf?.get(victim) ?? [],
            sourceOwners,
            burst.startSeconds,
            at,
          );
    const surprise =
      burst === undefined
        ? undefined
        : surpriseFactor(
            involvedOf?.get(victim) ?? [],
            victimIsRadiant,
            burst.startSeconds,
          );
    const items = itemsFactor(
      purchasesOf?.get(victim),
      usesOf?.get(victim),
      input.activatableItems,
      burst === undefined
        ? { start: at - EPISODE_BURST_CAP_SECONDS, end: at }
        : { start: burst.startSeconds, end: at },
      at,
      input.itemPurchases !== undefined,
      input.itemUses !== undefined,
    );
    const price = priceFactor(
      goldPairs?.get(anchor.derived),
      positionsOf.get(victim),
      gpmOf.get(victim),
      at,
      input.durationSeconds,
    );
    const phase = phaseFactor(spikeAtOf?.get(victim), at);
    // Same `?? []` distinction as `control` above, one layer down: an absent
    // STREAM means the factor cannot speak, while a present stream holding no
    // row for this hero at this instant means the hero was not being sampled
    // there — which for an alive-only per-second stream is itself an absence,
    // never a zero. Both paths return undefined, and the factors say why.
    const resources = resourceFactor(
      resourcesOf === undefined ? undefined : (resourcesOf.get(victim) ?? []),
      at,
    );
    const availability = availabilityFactor(
      itemStatesOf === undefined ? undefined : (itemStatesOf.get(victim) ?? []),
      at,
    );

    const episode: EpisodeFacts = {
      deathIndex,
      victimHeroId: victim,
      slot,
      timeSeconds: anchor.timeSeconds,
      clockSeconds: anchor.clockSeconds,
      preHorn: anchor.clockSeconds < 0,
      ...(anchor.killer === undefined ? {} : { killer: anchor.killer }),
      ...(control === undefined ? {} : { control }),
      ...(positioning === undefined ? {} : { positioning }),
      ...(presence === undefined ? {} : { presence }),
      ...(surprise === undefined ? {} : { surprise }),
      ...(damage === undefined ? {} : { damage }),
      ...(items === undefined ? {} : { items }),
      ...(price === undefined ? {} : { price }),
      ...(phase === undefined ? {} : { phase }),
      ...(resources === undefined ? {} : { resources }),
      ...(availability === undefined ? {} : { availability }),
      // `phase` is deliberately not part of this: its absence means the
      // knowledge base has no spike definition yet (SPEC-0069), not that a
      // stream was missing — folding it in would mark every v1 episode partial
      // for a reason no acquisition can fix.
      partial:
        control === undefined ||
        positioning === undefined ||
        presence === undefined ||
        surprise === undefined ||
        damage === undefined ||
        items === undefined ||
        price === undefined ||
        resources === undefined ||
        availability === undefined,
    };
    episodes.push(episode);
  }

  return {
    matchId: input.matchId,
    episodeVersion: EPISODE_FACTS_VERSION,
    deathSource: anchors.source,
    episodes,
  };
}

// ---------------------------------------------------------------------------
// Anchors
// ---------------------------------------------------------------------------

function collectAnchors(
  input: EpisodeExtractionInput,
): { source: MatchEpisodes["deathSource"]; list: DeathAnchor[] } | undefined {
  if (input.heroDeaths !== undefined) {
    return {
      source: "derived",
      list: input.heroDeaths.map((death) => ({
        victimHeroId: death.victimHeroId,
        timeSeconds: death.timeSeconds,
        clockSeconds: death.clockSeconds,
        killer: {
          kind: death.killerKind,
          unit: death.killerUnit,
          ...(death.killerHeroId === undefined
            ? {}
            : { heroId: death.killerHeroId }),
        },
        derived: death,
      })),
    };
  }

  const list: DeathAnchor[] = [];
  for (const entry of input.roster) {
    // `deathEvents` carries killer identity; `deathTimes` alone still anchors.
    // The cached payload's clock IS the match clock (0 = horn), so both fields
    // are the same number on this path.
    if (entry.deathEvents !== undefined) {
      for (const event of entry.deathEvents) {
        list.push({
          victimHeroId: entry.heroId,
          timeSeconds: event.timeSeconds,
          clockSeconds: event.timeSeconds,
          ...(event.killerHeroId === undefined
            ? {}
            : { killer: { kind: "hero", heroId: event.killerHeroId } }),
        });
      }
    } else if (entry.deathTimes !== undefined) {
      for (const time of entry.deathTimes) {
        list.push({
          victimHeroId: entry.heroId,
          timeSeconds: time,
          clockSeconds: time,
        });
      }
    }
  }
  if (list.length === 0) return undefined;
  return { source: "cached-match", list };
}

// ---------------------------------------------------------------------------
// Factors — each returns undefined when its stream cannot answer
// ---------------------------------------------------------------------------

function controlFactor(
  intervals: readonly DisableInterval[] | undefined,
  at: number,
): EpisodeControlFactor | undefined {
  // The stream absent ⇒ absent. The stream present and this hero never
  // disabled ⇒ zeros, which is the real answer «free to act».
  if (intervals === undefined) return undefined;
  // Inclusion is decided by the SAME clipping rule the union uses — one
  // interval at a time through `clipDisablesToWindow`, so `kinds` and
  // `disableCount` cannot disagree with `unionDisabledSeconds` at any
  // boundary (a hand-rolled overlap filter here included a zero-length
  // open-ended disable starting exactly at the death; review finding,
  // 2026-08-15).
  const inWindow = intervals.filter(
    (interval) =>
      clipDisablesToWindow([interval], at, CONTROL_UNION_WINDOW_SECONDS).clipped
        .length > 0,
  );
  return {
    unionDisabledSeconds: unionDisabledSecondsBefore(
      intervals,
      at,
      CONTROL_UNION_WINDOW_SECONDS,
    ),
    disableCount: inWindow.length,
    kinds: [...new Set(inWindow.map((interval) => interval.kind))],
  };
}

/**
 * What the victim had LEFT — Phase 1.1 Tier A.
 *
 * Same distinction `controlFactor` opens with, and it lands differently here.
 * The stream absent ⇒ absent. The stream present but this hero carrying no
 * FRESH row at the instant ⇒ also absent, because the parser emits one row per
 * ALIVE hero-second: a stale row is a hero who was not being sampled, and a
 * fraction computed off it would be a reading from another moment wearing this
 * one's timestamp. There is no «zeros are the real answer» path here — unlike
 * a disable count, a resource level has no honest default.
 */
function resourceFactor(
  rows: readonly DerivedResourceSample[] | undefined,
  at: number,
): EpisodeResourceFactor | undefined {
  if (rows === undefined) return undefined;
  const row = lastRowAtOrBefore(rows, at);
  if (row === undefined) return undefined;
  // A maximum of zero is not a denominator. Both fields land together or the
  // factor does not exist (the type has no optional field to hide it in).
  if (row.maxHealth <= 0 || row.maxMana <= 0) return undefined;
  const fraction = (value: number, max: number): number =>
    Math.min(1, Math.max(0, value / max));
  return {
    healthFraction: fraction(row.health, row.maxHealth),
    manaFraction: fraction(row.mana, row.maxMana),
  };
}

/**
 * What the victim could and could not still have used — Phase 1.1 Tier B.
 *
 * On the same absence terms as `resourceFactor`. Inside a fresh row, the
 * per-candidate rule is the one AVAIL-04 asks for: an option is CONSTRUCTED
 * only when every leg reads, and a candidate that fails any leg is dropped and
 * counted rather than emitted with a hole. The counters keep the two answers
 * apart — «he held nothing» and «he held things this stream could not read»
 * are different facts, and merging them is the partial-availability problem
 * wearing a zero.
 *
 * Three legs are checked and the third is the one worth explaining:
 *
 * 1. **kind** — an ability is never an option. Its ownership claim is banked
 *    UNFALSIFIED (`docs/DATA-VERDICTS.md`): 0 of 170 `CDOTA_Ability_*` classes
 *    carry an owner property, so «the hero owned this ability» rests on one
 *    derivation and has no falsifier. Counted apart from the unreadable ones,
 *    because this exclusion is a verdict rather than a gap in a payload.
 * 2. **ownership** — `m_iPlayerOwnerID` must be present: the item leg's
 *    SECOND, independent derivation (99.8%, 137,284/137,556).
 * 3. **readiness** — `m_fCooldown` must be present. VERIFIED as seconds
 *    remaining (§A4 96.6%). `m_flCooldownLength` is not consulted at all: its
 *    wire `0` is a reading and not «no cooldown», and the surest way not to
 *    make that mistake is not to read the field.
 *
 * `m_bFrozenCooldown` / `m_bInIndefiniteCooldown` are deliberately unread —
 * neither carries a verdict row, and the error they would fix runs in the safe
 * direction: an item frozen at `cooldown: 0` is counted as OFF cooldown, which
 * can only make a later «everything was down» rule quieter, never louder.
 */
function availabilityFactor(
  rows: readonly DerivedItemStateSample[] | undefined,
  at: number,
): EpisodeAvailabilityFactor | undefined {
  if (rows === undefined) return undefined;
  const row = lastRowAtOrBefore(rows, at);
  if (row === undefined) return undefined;

  const options: EpisodeAvailabilityOption[] = [];
  let unreadableCandidates = 0;
  let abilityCandidatesExcluded = 0;
  for (const slot of row.slots) {
    if (slot.kind !== "item") {
      abilityCandidatesExcluded += 1;
      continue;
    }
    if (slot.playerOwnerId === null || slot.cooldown === null) {
      unreadableCandidates += 1;
      continue;
    }
    options.push({
      className: slot.className,
      slot: slot.slot,
      cooldownSecondsRemaining: slot.cooldown,
    });
  }
  options.sort((a, b) => a.slot - b.slot);
  return {
    options,
    onCooldownCount: options.filter(
      (option) => option.cooldownSecondsRemaining > 0,
    ).length,
    unreadableCandidates,
    abilityCandidatesExcluded,
  };
}

function positioningFactor(
  victimAt: FreshSample | undefined,
  roster: readonly EpisodeRosterEntry[],
  positionsOf: ReadonlyMap<number, readonly PositionSample[]>,
  deathTimesOf: ReadonlyMap<number, readonly number[]>,
  victim: number,
  victimIsRadiant: boolean,
  at: number,
): EpisodePositioningFactor | undefined {
  if (victimAt === undefined) return undefined;
  // `nearestAllyDistance` inherits `presenceFactor`'s completeness contract
  // (review finding, 2026-08-15): an ally with NO stream at all makes the
  // minimum a lower bound of an unknown amount — the distance to whoever
  // happens to have data can only OVERSTATE how alone the victim was. Any
  // ally stream missing ⇒ the field is absent; an ally WITH a stream and no
  // living sample is a different answer — they were dead, and a dead ally is
  // correctly not the nearest living one.
  const allies = roster.filter(
    (entry) => entry.heroId !== victim && entry.isRadiant === victimIsRadiant,
  );
  let nearest: number | undefined;
  if (allies.every((entry) => positionsOf.has(entry.heroId))) {
    for (const entry of allies) {
      const ally = livingSampleAt(
        positionsOf.get(entry.heroId),
        deathTimesOf.get(entry.heroId),
        at,
      );
      if (ally === undefined) continue;
      const distance = Math.hypot(ally.x - victimAt.x, ally.y - victimAt.y);
      if (nearest === undefined || distance < nearest) nearest = distance;
    }
  }
  return {
    x: victimAt.x,
    y: victimAt.y,
    region: regionAt(victimAt.x, victimAt.y),
    ...(nearest === undefined ? {} : { nearestAllyDistance: nearest }),
  };
}

function presenceFactor(
  victimAt: FreshSample | undefined,
  roster: readonly EpisodeRosterEntry[],
  positionsOf: ReadonlyMap<number, readonly PositionSample[]>,
  deathTimesOf: ReadonlyMap<number, readonly number[]>,
  victim: number,
  victimIsRadiant: boolean,
  at: number,
): EpisodePresenceFactor | undefined {
  if (victimAt === undefined) return undefined;
  // Completeness (the SPEC-0027 freeze-frame rule): a co-presence count over
  // NINE others with any stream missing is a lower bound of an unknown amount
  // — absent, never under-counted. A hero WITH a stream and no living sample
  // is a different answer: they were dead, and correctly not co-present.
  const others = roster.filter((entry) => entry.heroId !== victim);
  if (others.some((entry) => !positionsOf.has(entry.heroId))) return undefined;

  const victimRegion = regionAt(victimAt.x, victimAt.y);
  let enemiesSameRegion = 0;
  let alliesSameRegion = 0;
  let enemiesSampled = 0;
  let enemyCorpsesRejected = 0;

  for (const entry of others) {
    const living = livingSampleAt(
      positionsOf.get(entry.heroId),
      deathTimesOf.get(entry.heroId),
      at,
    );
    const isEnemy = entry.isRadiant !== victimIsRadiant;
    if (living === undefined) {
      // The measured size of the corpse correction (SPEC-0057: 369 slots that
      // moved a headline) — a fresh sample of a hero who had already died.
      if (
        isEnemy &&
        freshSampleAt(positionsOf.get(entry.heroId), at) !== undefined
      ) {
        enemyCorpsesRejected += 1;
      }
      continue;
    }
    const sameRegion = regionAt(living.x, living.y) === victimRegion;
    if (isEnemy) {
      enemiesSampled += 1;
      if (sameRegion) enemiesSameRegion += 1;
    } else if (sameRegion) {
      alliesSameRegion += 1;
    }
  }

  return {
    enemiesSameRegion,
    alliesSameRegion,
    enemyCorpsesRejected,
    enemiesSampled,
  };
}

/** One victim-involved wire entry's visibility reading, pre-indexed. */
export interface InvolvedEntry {
  timeSeconds: number;
  visibleToRadiant?: boolean;
  visibleToDire?: boolean;
}

export function surpriseFactor(
  involved: readonly InvolvedEntry[],
  victimIsRadiant: boolean,
  burstStart: number,
  windowSeconds = SURPRISE_PRE_WINDOW_SECONDS,
): EpisodeSurpriseFactor | undefined {
  const from = burstStart - windowSeconds;
  let entriesRead = 0;
  let visible = false;
  // On an entry the wire never says `false` — an absent flag IS «not visible»
  // (docs/DATA-VERDICTS.md). So the answer is a disjunction over the victim's
  // own entries in the pre-window, and NO entries make the factor absent
  // rather than a fabricated «unseen».
  for (const entry of involved) {
    if (entry.timeSeconds < from) continue;
    if (entry.timeSeconds >= burstStart) break;
    entriesRead += 1;
    const seen = victimIsRadiant
      ? entry.visibleToDire === true
      : entry.visibleToRadiant === true;
    if (seen) visible = true;
  }

  if (entriesRead === 0) return undefined;
  return { visibleToEnemy: visible, entriesRead };
}

function damageFactor(
  incoming: readonly DerivedDamageEvent[],
  owned: readonly DerivedDamageEvent[],
  sourceOwners: ReadonlyMap<string, number>,
  burstStart: number,
  at: number,
): EpisodeDamageFactor {
  const bySource = new Map<string, { heroId?: number; total: number }>();
  let takenTotal = 0;
  for (const entry of incoming) {
    if (entry.timeSeconds < burstStart) continue;
    if (entry.timeSeconds > at) break;
    takenTotal += entry.value;
    const row = bySource.get(entry.damageSource) ?? { total: 0 };
    row.total += entry.value;
    const owner = sourceOwners.get(entry.damageSource);
    if (owner !== undefined) row.heroId = owner;
    bySource.set(entry.damageSource, row);
  }

  // The victim's activity in the same window, credited the SPEC-0058 way (by
  // `damageSource`, any target) — a statement of what they were doing, not a
  // hero-damage figure. `owned` is pre-indexed to this victim's sources.
  let dealtTotal = 0;
  for (const entry of owned) {
    if (entry.timeSeconds < burstStart) continue;
    if (entry.timeSeconds > at) break;
    dealtTotal += entry.value;
  }

  return {
    burstStartSeconds: burstStart,
    burstLengthSeconds: at - burstStart,
    takenBySource: [...bySource.entries()]
      .map(([source, row]) => ({
        source,
        total: row.total,
        ...(row.heroId === undefined ? {} : { heroId: row.heroId }),
      }))
      .sort((a, b) => b.total - a.total),
    takenTotal,
    dealtTotal,
  };
}

function itemsFactor(
  purchases: readonly DerivedItemPurchase[] | undefined,
  uses: readonly DerivedItemUse[] | undefined,
  activatable: ReadonlySet<string> | undefined,
  window: { start: number; end: number },
  at: number,
  purchasesCovered: boolean,
  usesCovered: boolean,
): EpisodeItemsFactor | undefined {
  // Both streams or nothing: purchases without uses cannot say what was
  // pressed, and uses without purchases cannot say what had been bought — half
  // an answer here is the SPEC-0043 mistake wearing a new field.
  if (!purchasesCovered || !usesCovered) return undefined;
  const purchasedBefore = (purchases ?? [])
    .filter((row) => row.timeSeconds <= at)
    .sort((a, b) => a.timeSeconds - b.timeSeconds)
    .map((row) => row.item);
  const activatedInWindow = (uses ?? [])
    .filter(
      (row) => row.timeSeconds >= window.start && row.timeSeconds <= window.end,
    )
    .map((row) => row.item);
  return {
    purchasedBefore,
    activatedInWindow,
    ...(activatable === undefined
      ? {}
      : {
          activatablePurchased: purchasedBefore.filter((item) =>
            activatable.has(item),
          ),
        }),
  };
}

function priceFactor(
  goldPair: GoldLostPair | undefined,
  positions: readonly PositionSample[] | undefined,
  goldPerMinute: number | undefined,
  at: number,
  durationSeconds: number,
): EpisodePriceFactor | undefined {
  const goldLost =
    goldPair === undefined ? undefined : goldPair.step.to - goldPair.step.from;

  // MEASURED downtime: the parser emits samples only for alive heroes, so the
  // gap to the next sample is the respawn wait as the replay recorded it. A
  // hero who never re-sampled was dead to the end; the post-game recording
  // tail (duration + ~145 s) must not read as downtime, so the gap is capped
  // at the match end either way.
  let downtimeSeconds: number | undefined;
  if (positions !== undefined && positions.length > 0) {
    let next: number | undefined;
    for (const sample of positions) {
      if (sample.timeSeconds > at) {
        next = sample.timeSeconds;
        break;
      }
    }
    const until = Math.min(next ?? durationSeconds, durationSeconds);
    downtimeSeconds = Math.max(0, until - at);
  }

  const unfarmedGoldEstimate =
    downtimeSeconds !== undefined &&
    goldPerMinute !== undefined &&
    goldPerMinute > 0
      ? Math.round((downtimeSeconds * goldPerMinute) / 60)
      : undefined;

  if (goldLost === undefined && downtimeSeconds === undefined) return undefined;
  return {
    ...(goldLost === undefined ? {} : { goldLost }),
    ...(downtimeSeconds === undefined ? {} : { downtimeSeconds }),
    ...(unfarmedGoldEstimate === undefined ? {} : { unfarmedGoldEstimate }),
  };
}

/** What a hero's spike resolved to in THIS match. `"never"` = the hero has a
 * spike definition, the purchase stream is covered, and no listed item was
 * ever bought — the whole game was honestly pre-spike. */
type SpikeResolution = { item: string; at: number } | "never";

/**
 * The `phase` factor's input, once per match (SPEC-0068/0069): requires the
 * knowledge base's spike definitions AND a covered purchase stream — either
 * absent keeps every episode phase-less, never guessed.
 */
function computeSpikes(
  input: EpisodeExtractionInput,
  purchasesOf: Map<number, DerivedItemPurchase[]> | undefined,
): Map<number, SpikeResolution> | undefined {
  if (input.spikes === undefined || purchasesOf === undefined) {
    return undefined;
  }
  const resolved = new Map<number, SpikeResolution>();
  for (const entry of input.roster) {
    const spike = spikeFor(entry.heroId, input.spikes);
    if (spike === undefined) continue;
    let first: { item: string; at: number } | undefined;
    for (const purchase of purchasesOf.get(entry.heroId) ?? []) {
      if (!spike.items.includes(purchase.item)) continue;
      if (first === undefined || purchase.timeSeconds < first.at) {
        first = { item: purchase.item, at: purchase.timeSeconds };
      }
    }
    resolved.set(entry.heroId, first ?? "never");
  }
  return resolved;
}

function phaseFactor(
  spike: SpikeResolution | undefined,
  at: number,
): EpisodePhaseFactor | undefined {
  if (spike === undefined) return undefined;
  if (spike === "never") return { label: "before-spike" };
  return at < spike.at
    ? { label: "before-spike", spikeItem: spike.item, spikeAtSeconds: spike.at }
    : { label: "after-spike", spikeItem: spike.item, spikeAtSeconds: spike.at };
}

// ---------------------------------------------------------------------------
// Match-level indexes
// ---------------------------------------------------------------------------

/** Incoming damage per hero, ascending — SPEC-0066's shared exclusion,
 * verbatim: illusions, self damage and buildings are not the hero taking a
 * hit. The burst therefore measures ENEMY-inflicted pressure, exactly the
 * population that spec's windows were validated on. */
export function groupIncoming(
  damage: readonly DerivedDamageEvent[] | undefined,
): Map<number, DerivedDamageEvent[]> | undefined {
  if (damage === undefined) return undefined;
  const byHero = new Map<number, DerivedDamageEvent[]>();
  for (const entry of damage) {
    if (entry.targetHeroId === undefined) continue;
    if (entry.targetIsIllusion === true) continue;
    if (entry.targetIsSelf === true) continue;
    if (entry.targetIsBuilding === true) continue;
    const list = byHero.get(entry.targetHeroId) ?? [];
    list.push(entry);
    byHero.set(entry.targetHeroId, list);
  }
  for (const list of byHero.values()) {
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);
  }
  return byHero;
}

/** Entries whose `damageSource` resolves to a hero, per that hero, ascending —
 * the dealt-side index, so the window sum is a walk over a short list rather
 * than a full-stream scan per death. */
function groupOwned(
  damage: readonly DerivedDamageEvent[] | undefined,
  sourceOwners: ReadonlyMap<string, number> | undefined,
): Map<number, DerivedDamageEvent[]> | undefined {
  if (damage === undefined || sourceOwners === undefined) return undefined;
  const byHero = new Map<number, DerivedDamageEvent[]>();
  for (const entry of damage) {
    const owner = sourceOwners.get(entry.damageSource);
    if (owner === undefined) continue;
    const list = byHero.get(owner) ?? [];
    list.push(entry);
    byHero.set(owner, list);
  }
  for (const list of byHero.values()) {
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);
  }
  return byHero;
}

/** Victim-involved entries (either wire side, plus modifier bearings) with
 * their visibility flags, per hero, ascending — the surprise factor's index. */
export function groupInvolved(
  damage: readonly DerivedDamageEvent[] | undefined,
  modifiers: readonly DerivedModifierEvent[] | undefined,
): Map<number, InvolvedEntry[]> | undefined {
  if (damage === undefined && modifiers === undefined) return undefined;
  const byHero = new Map<number, InvolvedEntry[]>();
  const push = (heroId: number, entry: InvolvedEntry): void => {
    const list = byHero.get(heroId) ?? [];
    list.push(entry);
    byHero.set(heroId, list);
  };
  for (const entry of damage ?? []) {
    const involved: InvolvedEntry = {
      timeSeconds: entry.timeSeconds,
      ...(entry.visibleToRadiant === undefined
        ? {}
        : { visibleToRadiant: entry.visibleToRadiant }),
      ...(entry.visibleToDire === undefined
        ? {}
        : { visibleToDire: entry.visibleToDire }),
    };
    if (entry.attackerHeroId !== undefined) {
      push(entry.attackerHeroId, involved);
    }
    if (
      entry.targetHeroId !== undefined &&
      entry.targetHeroId !== entry.attackerHeroId
    ) {
      push(entry.targetHeroId, involved);
    }
  }
  for (const entry of modifiers ?? []) {
    if (entry.bearerHeroId === undefined) continue;
    push(entry.bearerHeroId, {
      timeSeconds: entry.timeSeconds,
      ...(entry.visibleToRadiant === undefined
        ? {}
        : { visibleToRadiant: entry.visibleToRadiant }),
      ...(entry.visibleToDire === undefined
        ? {}
        : { visibleToDire: entry.visibleToDire }),
    });
  }
  for (const list of byHero.values()) {
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);
  }
  return byHero;
}

/**
 * `groupBy` with each group sorted ascending by `timeSeconds` — what
 * `lastRowAtOrBefore`'s binary search assumes. Stated in code rather than
 * trusted from the writer: a search over an out-of-order group returns a
 * plausible row instead of failing, which is the worst shape a bug can take
 * in a facts layer.
 */
function groupByTime<T extends { timeSeconds: number }>(
  rows: readonly T[] | undefined,
  key: (row: T) => number,
): Map<number, T[]> | undefined {
  const grouped = groupBy(rows, key);
  if (grouped === undefined) return undefined;
  for (const list of grouped.values()) {
    list.sort((a, b) => a.timeSeconds - b.timeSeconds);
  }
  return grouped;
}

function groupBy<T>(
  rows: readonly T[] | undefined,
  key: (row: T) => number,
): Map<number, T[]> | undefined {
  if (rows === undefined) return undefined;
  const grouped = new Map<number, T[]>();
  for (const row of rows) {
    const list = grouped.get(key(row)) ?? [];
    list.push(row);
    grouped.set(key(row), list);
  }
  return grouped;
}

/** The SPEC-0067 pairing, keyed by the derived death row so an anchor can look
 * its pair up by identity — undefined when either stream is absent, which is
 * also every cached-match-anchored episode (the join needs derived deaths). */
function pairGold(
  steps: readonly DerivedGoldLostStep[] | undefined,
  deaths: readonly DerivedHeroDeath[] | undefined,
): Map<DerivedHeroDeath | undefined, GoldLostPair> | undefined {
  if (steps === undefined || deaths === undefined) return undefined;
  const alignment = pairGoldLostSteps(steps, deaths);
  const byDeath = new Map<DerivedHeroDeath | undefined, GoldLostPair>();
  for (const pair of alignment.pairs) byDeath.set(pair.death, pair);
  return byDeath;
}

// ---------------------------------------------------------------------------
// Report-path assembly (SPEC-0070)
// ---------------------------------------------------------------------------

/**
 * The one input builder shared by the report path and the probe: a cached
 * `Match` plus whatever sources exist. Positions prefer our own parse's
 * playback over the vendor capture (the two are indistinguishable by
 * construction — SPEC-0037 ⚠ Q2 — and the parse is the one that also carries
 * the forward streams). Undefined when neither source has positions.
 *
 * Computes ALL TEN players' episodes although the report uses one — ~10×
 * the needed work, accepted knowingly: every factor is O(log n) via binary
 * search, and one assembly shared with the probe beats a per-caller filter
 * pushed into the extraction. Revisit only if this shows up in request
 * latency profiles (review note, 2026-08-15).
 */
export function episodesForMatch(args: {
  match: Pick<Match, "matchId" | "durationSeconds" | "players">;
  playback?: MatchPlayback;
  parsedReplay?: ParsedReplay;
  activatableItems: ReadonlySet<string>;
}): MatchEpisodes | undefined {
  const { match, parsedReplay } = args;
  const playback = parsedReplay?.playback ?? args.playback;
  if (playback === undefined) return undefined;
  const input: EpisodeExtractionInput = {
    matchId: match.matchId,
    durationSeconds: match.durationSeconds,
    roster: match.players.map((player) => ({
      heroId: player.heroId,
      isRadiant: player.isRadiant,
      goldPerMinute: player.goldPerMinute,
      ...(player.deathTimes === undefined
        ? {}
        : { deathTimes: player.deathTimes }),
      ...(player.deathEvents === undefined
        ? {}
        : { deathEvents: player.deathEvents }),
    })),
    playback,
    ...(parsedReplay?.heroDeaths === undefined
      ? {}
      : { heroDeaths: parsedReplay.heroDeaths }),
    ...(parsedReplay?.damage === undefined
      ? {}
      : { damage: parsedReplay.damage }),
    ...(parsedReplay?.modifiers === undefined
      ? {}
      : { modifiers: parsedReplay.modifiers }),
    ...(parsedReplay?.itemPurchases === undefined
      ? {}
      : { itemPurchases: parsedReplay.itemPurchases }),
    ...(parsedReplay?.itemUses === undefined
      ? {}
      : { itemUses: parsedReplay.itemUses }),
    ...(parsedReplay?.goldLostSteps === undefined
      ? {}
      : { goldLostSteps: parsedReplay.goldLostSteps }),
    ...(parsedReplay?.resourceSamples === undefined
      ? {}
      : { resourceSamples: parsedReplay.resourceSamples }),
    ...(parsedReplay?.itemStates === undefined
      ? {}
      : { itemStates: parsedReplay.itemStates }),
    activatableItems: args.activatableItems,
    spikes: HERO_SPIKES,
  };
  return computeMatchEpisodes(input);
}

/** The viewed player's episodes off a match's, by hero — what the analyzer
 * takes (SPEC-0070: the api filters, core consumes). */
export function playerEpisodes(
  episodes: MatchEpisodes | undefined,
  heroId: number,
): readonly EpisodeFacts[] | undefined {
  if (episodes === undefined) return undefined;
  return episodes.episodes.filter((episode) => episode.victimHeroId === heroId);
}
