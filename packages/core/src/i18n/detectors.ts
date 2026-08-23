import type { LaneRegion, MapRegion } from "../analysis/regions";
import type { Role } from "../domain/player";
import type { Locale } from "./locale";
import { ukPlural } from "./plural";

/**
 * User-facing text of the match detectors (SPEC-0007). Formatter functions,
 * not templates — params are type-checked and Ukrainian plurals are plain
 * code. Hero names, bracket names and metric shorthands (GPM, XPM, cs@10,
 * IMP) stay English in both locales (domain-standard, founder decision
 * 2026-07-18).
 *
 * Translation guardrail: uk strings use NOUN phrasing («щонайбільше 5
 * смертей»), never imperative stems from OBSERVATION_ADVICE_BLACKLIST /
 * BANNED_GENERIC_PHRASES — detectors.test.ts sweeps every firing detector's
 * output against OBSERVATION_ADVICE_BLACKLIST in both locales.
 */
export interface DetectorMessages {
  deathlessLaningTitle: string;
  deathlessLaningEvidence: string;
  deathlessLaningFocus: string;
  laningDeathsTitleMajor: string;
  laningDeathsTitleMinor: string;
  laningDeathsEvidence: (count: number, clocks: string) => string;
  /**
   * LEGACY, RENDER-ONLY (01-06, D-03/D-08): `laningDeaths` no longer emits a
   * `focus` referencing this key — a bare death-count target could not
   * separate a deliberate trade from a mistake, and the route that would
   * have told them apart (`trade-outcome`) died on its own pre-registered
   * bar (docs/DATA-VERDICTS.md, kill rule (v)). The key stays so ADR-0011's
   * store-a-ref/render-at-display-time contract keeps working for reports
   * persisted before this change — deleting it would throw
   * `renderRef: unknown detector catalog key` on every one of them.
   */
  laningDeathsFocus: string;
  lastHitsTitleMajor: string;
  lastHitsTitleMinor: string;
  lastHitsTitleStrength: string;
  lastHitsEvidence: (cs: number, role: Role) => string;
  /** cs@10 against the bracket's own minute-10 average (SPEC-0009 §D). */
  lastHitsBenchmarkEvidence: (
    cs: number,
    bench: number,
    pairLabel: string,
    role: Role | undefined,
    sample: number,
    deltaPct: number,
  ) => string;
  /**
   * LEGACY, RENDER-ONLY (01.2-03, REPORT-01 — the third hit of the
   * trade-blindness class): `laningLastHits` no longer emits a `focus`
   * referencing this key on its non-strength path — a cs@10 target derived
   * from the bracket average could not separate a genuine farm deficit from
   * a lane spent trading kills for last hits, and the `laningKills`
   * trade-context predicate that would have told them apart failed its own
   * pre-registered bar on two of four clauses
   * (`docs/specs/0082-laning-trade-context.md`, `docs/DATA-VERDICTS.md`).
   * The key stays so ADR-0011's store-a-ref/render-at-display-time contract
   * keeps working for reports persisted before this change — deleting it
   * would throw `renderRef: unknown detector catalog key` on every one of
   * them.
   */
  lastHitsFocus: (target: number) => string;
  farmTitleStrength: string;
  farmTitleDeficit: string;
  /**
   * Names the window and the exact pool the aggregate came from: "for the pool"
   * is load-bearing, because the number describes a population at a timestamp,
   * never a person (SPEC-0009).
   */
  farmEvidence: (
    lastHits: number,
    clock: string,
    bench: number,
    pairLabel: string,
    role: Role | undefined,
    sample: number,
    deltaPct: number,
  ) => string;
  farmFlatlineTitle: string;
  /**
   * Localizes the deficit in time — the whole point of SPEC-0024. `deathClocks`
   * is present only when deaths were frequent enough in the window to
   * plausibly account for it; it names WHEN they happened, never how long the
   * player stayed dead (`timeDead` is not a field we fetch, and estimating a
   * respawn timer would be fabrication).
   */
  farmFlatlineEvidence: (
    from: string,
    to: string,
    playerGain: number,
    bracketGain: number,
    deathClocks: string[] | undefined,
  ) => string;
  laneCsDiffTitleAhead: string;
  laneCsDiffTitleBehind: string;
  /** Both numbers plus the opponent's hero — the reference is a real player. */
  laneCsDiffEvidence: (mine: number, theirs: number, hero: string) => string;
  /**
   * The lane ranged-creep duel (SPEC-0039), the first copy written on our own
   * parse. Two obligations that are not stylistic:
   *
   * 1. **It must not restate cs@10.** The duel's last-hit half tracks the
   *    cs@10 gap at r = 0.801, so the copy earns its place only by saying
   *    what that line cannot — the contested denominator against a named
   *    opponent, the denies, and where the player stood.
   * 2. **No patch-volatile numbers in the prose** (SPEC-0016 §D): what a deny
   *    costs the enemy and what a ranged creep pays are Valve's to move, and
   *    prose cannot be re-derived the way a constant can. The copy names
   *    behaviour and counts, never bounties.
   */
  laneDuelTitle: (lostBothHalves: boolean) => string;
  laneDuelEvidence: (
    contested: number,
    mine: number,
    theirs: number,
    hero: string,
    denyChances: number,
    denies: number,
  ) => string;
  /**
   * The bracket clause (SPEC-0040), appended to the evidence ONLY when the
   * verdict was actually measured against a bracket pair. `sampleSize` is not
   * decoration — ADR-0017 makes our own corpus a benchmark authority, and a
   * comparison that hides how many duels are behind it is the failure that
   * decision is most exposed to.
   */
  /**
   * The player's STANDING in the pool, not a bar they failed (SPEC-0040,
   * amended 2026-08-08).
   *
   * Two rules this copy must keep. It never says "at your rank": the trigger
   * bar is −7 in all four bracket pairs, so a rank-specific standard is a
   * claim the measurement denies — the pair is the POOL, which is true. And it
   * never says "percentile": the founder, who is the target reader, asked what
   * one is, and a term the copy has to teach is a term it cannot use.
   */
  laneDuelBracket: (
    pairLabel: string,
    sampleSize: number,
    deepest: boolean,
  ) => string;
  /**
   * SPEC-0041. The unit's own key is shown verbatim rather than prettified:
   * it is what the player can search for, and inventing a display name would
   * be exactly the unverified table ADR-0015 bans.
   */
  nonHeroDeathTitle: (count: number) => string;
  nonHeroDeathEvidence: (
    deaths: readonly {
      clock: string;
      unit: string;
      kind: string;
      owner?: string;
    }[],
  ) => string;

  /**
   * SPEC-0043. An observation about an ABSENCE: the copy quotes the pool's
   * standing («одна така гра з N») with its sample size, never "percentile"
   * and never "at your rank" (the SPEC-0040 rules). It says «купив», never
   * «використав» or «тебе не було» — purchases are all the stream knows, and
   * the probe's negative r(deaths) stays unexplained by design (ADR-0015).
   */
  tpZeroTitle: string;
  tpZeroEvidence: (
    minutes: number,
    poolLabel: string,
    role: "core" | "support",
    oneInN: number,
    zeroSharePct: string,
    sampleSize: number,
    per30Median: string,
  ) => string;

  /** `stood` of `located` — the mechanism, never a share of the raw count:
   * an event we could not place is unknown, not "you were away". */
  laneDuelWhy: (stood: number, located: number) => string;
  /**
   * `stood`/`away` are threaded so the action carries a NUMBER — SPEC-0003
   * rule 2 refuses a prescription without one, and the trigger-phrase registry
   * is deliberately empty. That is the rule doing its job: the first draft of
   * this copy read well, carried no digit, and was silently degraded to an
   * observation on every report it fired for.
   */
  laneDuelAction: (
    mostlyPresent: boolean,
    stood: number,
    away: number,
    missedDenies: number,
  ) => string;
  deathsTitleStrength: string;
  deathsTitleDeficit: string;
  /**
   * `clock` names the window both numbers were read at (SPEC-0009).
   * `total` is the whole-game count, printed only when it differs — the
   * player checks the report against a scoreboard that shows the total, so a
   * windowed number alone reads as wrong (analysis-quality: a finding a
   * player can't verify against their own game is a bug).
   */
  deathsEvidence: (
    deaths: number,
    bench: number,
    bracket: string,
    clock: string,
    total: number,
  ) => string;
  deathsFocus: (bench: number, clock: string) => string;
  killParticipationTitleStrength: string;
  killParticipationTitleDeficit: string;
  killParticipationEvidence: (
    involved: number,
    teamKills: number,
    sharePct: number,
  ) => string;
  killParticipationFocus: string;
  /**
   * TOMBSTONES. SPEC-0051 removed the IMP detector, its insight id, its domain
   * field and both selecting queries — nothing can emit these three keys ever
   * again. They stay because stored reports persist REFS, not text, and
   * re-render through `renderRef` on every read, which THROWS on a deleted
   * key (SPEC-0031: "a deploy bug, not a silent blank"). Measured 2026-08-12
   * before the removal: 2 of the 3 structured rows in `reports` (matches
   * 8926607048 and 8926461233) reference them. Delete these only after those
   * rows are gone; `gapImp` was measured at 0 rows and deleted with the rest.
   */
  impTitlePositive: string;
  impTitleNegative: string;
  impEvidence: (imp: number) => string;
  visionTitleStrength: string;
  visionTitleDeficit: string;
  /**
   * The RATE is observers only (SPEC-0025 §B) — sentries are counter-vision and
   * folding them in would loosen a shipped threshold. They appear in the
   * sentence because omitting them described under a third of the player's
   * warding, and a number a player cannot recognize reads as broken data.
   */
  visionEvidence: (
    wards: number,
    sentries: number,
    clock: string,
    per10: string,
    role: Role,
  ) => string;
  visionFocus: string;
  visionGapTitle: string;
  /**
   * `previous` is absent for the stretch before the team's FIRST observer —
   * there is no earlier placement to name, and inventing one would be a
   * different (and false) claim.
   */
  visionGapEvidence: (
    from: string,
    to: string,
    dark: string,
    previous: string | undefined,
    mine: number,
    teamTotal: number,
  ) => string;
  rotationsTitle: string;
  /**
   * `topRotator` is absent when no single hero produced two of the kills —
   * naming a "most active" rotator out of a set where everyone did it once
   * would be a pattern claim the data does not support.
   */
  rotationsEvidence: (
    inLane: number,
    clocks: string,
    topRotator: string | undefined,
    topCount: number,
    enemyTotal: number,
    teamTotal: number,
  ) => string;
  /**
   * Dead-map deaths (SPEC-0028). The claim is about the TEAM's ward state —
   * «ти не бачив»/"you couldn't see" is forbidden phrasing (per-player vision
   * is not in the data). Since SPEC-0029 the line names `fromRegion` — but
   * «ротація» stays out of dead-map copy (its mechanism is the dark map, not
   * the departure). `darkSince` is absent when the team had not placed a
   * single observer yet.
   */
  deadMapTitle: (count: number) => string;
  deadMapDeathLine: (
    clock: string,
    killer: string,
    fromRegion: MapRegion,
    viewerIsRadiant: boolean,
    mapSharePct: number,
    darkSince: string | undefined,
  ) => string;
  deadMapWhy: (count: number) => string;
  /**
   * `wardLifetime` is `formatMatchClock(OBSERVER_LIFETIME_SECONDS)` threaded
   * from the detector — a category-2 constant must not be re-stated as prose
   * (analysis-quality: content wearing the clothes of logic goes stale
   * silently when Valve moves the number).
   */
  deadMapAction: (
    wardLifetime: string,
    firstDarkSince: string | undefined,
  ) => string;
  /**
   * Rotation deaths (SPEC-0029) — the ONE place «ротація» is allowed: here
   * the word is positionally corroborated (the killer's lane dwell,
   * departure and arrival are all measured), not inferred from draft roles.
   * Jungle/base names render relative to the VIEWING player («твої
   * джунглі»), because absolute Radiant/Dire tells the player nothing about
   * whose territory it was. `dwellMin`/`travelMax` are the finder's
   * calibrated constants threaded as params — never re-stated in prose (the
   * `wardLifetime` rule above).
   */
  rotationDeathTitle: (count: number) => string;
  rotationDeathLine: (
    clock: string,
    killer: string,
    sourceLane: LaneRegion,
    heldSinceClock: string,
    absenceSeconds: number,
    killRegion: MapRegion,
    viewerIsRadiant: boolean,
    allyMapSharePct: number | undefined,
  ) => string;
  rotationDeathWhy: (count: number, dwellMin: number) => string;
  rotationDeathAction: (dwellMin: number, travelMax: number) => string;
  /**
   * Space creation (SPEC-0030) — the first positional strength. The copy is
   * presence with durations, never intent: a responder is phrased as having
   * COME only when `arrived` is true (first seen while the viewer already
   * held the lane); everyone else just «провів там же N с». D3: `pushingIn`
   * switches the verb (пушив … на ворожій половині / сам тримав …).
   * `enemySeconds` backs the no-named-responder fallback so the attention
   * fact never disappears from the line. The allied-farm clause is DROPPED
   * when the group is absent (no ally CS stream — never printed as a zero),
   * and its gold reads «≥» when the sum is a lower bound.
   */
  spaceCreationTitle: (count: number) => string;
  spaceCreationLine: (
    startClock: string,
    endClock: string,
    lane: LaneRegion,
    pushingIn: boolean,
    dwellSeconds: number,
    enemySeconds: number,
    responders: readonly {
      name: string;
      seconds: number;
      arrived: boolean;
    }[],
    selfCs: number,
    alliedFarm: AlliedFarmCopy | undefined,
    alliesElsewhere: number,
  ) => string;
  giftedSpaceTitle: GiftedSpaceMessages["giftedSpaceTitle"];
  giftedSpaceLine: GiftedSpaceMessages["giftedSpaceLine"];
}

/**
 * «Подарований простір» (SPEC-0034 Stage B) — the mirror, and the copy the
 * spec fixed word for word: presence with durations and «розміну не сталося»,
 * then nothing. No «злякалися», no «мали вбити», no counterfactual — there is
 * no mechanism behind this finding and inventing prose for one is the failure
 * `analysis-quality.md` calls worse than silence.
 */
export interface GiftedSpaceMessages {
  giftedSpaceTitle: () => string;
  giftedSpaceLine: (
    startClock: string,
    endClock: string,
    holder: string,
    lane: LaneRegion,
    dwellSeconds: number,
    attenders: readonly { name: string; seconds: number }[],
  ) => string;
}

/**
 * The allied-farm clause of `spaceCreationLine`, already rounded by the
 * detector. Both levels are optional on purpose and both absences are facts:
 * no object = an ally's source carries no CS stream at all; no `gold` = the
 * known sum is a lower bound below one rounding step. `atLeast` switches «~»
 * to «≥» — see `alliedFarmCopy` in `analysis/detectors.ts`.
 */
export interface AlliedFarmCopy {
  creeps: number;
  gold?: { rounded: number; atLeast: boolean };
}

const signed = (deltaPct: number): string =>
  `${deltaPct > 0 ? "+" : ""}${deltaPct}`;

/** Whether a region belongs to the viewer's side ("your" vs "the enemy"). */
const isViewersSide = (
  region: "radiant_jungle" | "dire_jungle" | "radiant_base" | "dire_base",
  viewerIsRadiant: boolean,
): boolean => region.startsWith("radiant") === viewerIsRadiant;

/** en region in the FROM position: "left mid", "came from your jungle". */
const enRegionFrom = (region: MapRegion, viewerIsRadiant: boolean): string => {
  switch (region) {
    case "top":
      return "the top lane";
    case "mid":
      return "mid";
    case "bottom":
      return "the bottom lane";
    case "radiant_jungle":
    case "dire_jungle":
      return isViewersSide(region, viewerIsRadiant)
        ? "your jungle"
        : "the enemy jungle";
    case "radiant_base":
    case "dire_base":
      return isViewersSide(region, viewerIsRadiant)
        ? "your base"
        : "the enemy base";
  }
};

/** en region in the AT position: "in mid", "in your jungle", "at your base". */
const enRegionAt = (region: MapRegion, viewerIsRadiant: boolean): string => {
  switch (region) {
    case "top":
      return "in the top lane";
    case "mid":
      return "in mid";
    case "bottom":
      return "in the bottom lane";
    case "radiant_jungle":
    case "dire_jungle":
      return `in ${isViewersSide(region, viewerIsRadiant) ? "your" : "the enemy"} jungle`;
    case "radiant_base":
    case "dire_base":
      return `at ${isViewersSide(region, viewerIsRadiant) ? "your" : "the enemy"} base`;
  }
};

/** en lane name («the top lane», «mid») — lanes have no side to resolve,
 * so unlike `enRegionFrom` no viewer flag has to be faked. */
const enLaneName = (lane: LaneRegion): string => {
  switch (lane) {
    case "top":
      return "the top lane";
    case "mid":
      return "mid";
    case "bottom":
      return "the bottom lane";
  }
};

const en: DetectorMessages = {
  deathlessLaningTitle: "Deathless laning phase",
  deathlessLaningEvidence: "No deaths before 10:00.",
  deathlessLaningFocus: "Keep the laning phase deathless again next game.",
  // Retitled 2026-08-18 on the founder's live catch, then AGAIN 2026-08-21
  // (01-06, D-03/D-08): "left the lane playing without you" still asserted a
  // cause the count alone cannot support — the trade-outcome route that would
  // have distinguished a deliberate trade (his own pos-4 example) from a
  // mistake died on its own pre-registered bar (docs/DATA-VERDICTS.md, kill
  // rule (v)). The title now states only the count; the killer facts (who,
  // and whether it repeats) still reach evidence via `attributedDeaths`.
  laningDeathsTitleMajor: "Multiple deaths in the laning phase",
  laningDeathsTitleMinor: "Two deaths in the laning phase",
  laningDeathsEvidence: (count, clocks) =>
    `Died ${count}× before 10:00 (at ${clocks}).`,
  laningDeathsFocus: "Die at most once before the 10:00 mark next game.",
  // Withdrawn 2026-08-23 (01.2-03, REPORT-01 — the third hit of the
  // trade-blindness class, on `laning.deaths`'s siblings this time): "fell
  // behind" asserted a verdict the comparison alone cannot support, because
  // it never accounted for kills the player scored instead of farming. The
  // `laningKills` trade-context predicate that would have told a deliberate
  // trade apart from a mistake failed its own pre-registered bar on two of
  // four clauses (`docs/specs/0082-laning-trade-context.md`,
  // `docs/DATA-VERDICTS.md`). The titles now state only the comparison; the
  // exact numbers still reach evidence via `lastHitsBenchmarkEvidence`.
  lastHitsTitleMajor: "Cs@10 well below the bracket average",
  lastHitsTitleMinor: "Cs@10 below the bracket average",
  lastHitsTitleStrength: "Strong lane economy",
  lastHitsEvidence: (cs, role) => `${cs} last hits by 10:00 as ${role}.`,
  lastHitsBenchmarkEvidence: (cs, bench, pairLabel, role, sample, deltaPct) =>
    `${cs} cs@10 vs ~${bench} for the ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} pool on this hero ` +
    `(${role === undefined ? "all roles, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  lastHitsFocus: (target) => `Hit ${target} last hits by 10:00 next game.`,
  farmTitleStrength: "Farm speed above your bracket",
  farmTitleDeficit: "Farm speed below your bracket",
  farmEvidence: (lastHits, clock, bench, pairLabel, role, sample, deltaPct) =>
    `${lastHits} last hits at ${clock} vs ~${bench} for the ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} pool on this hero ` +
    `(${role === undefined ? "all roles, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  farmFlatlineTitle: "Your farm stalled for a stretch",
  farmFlatlineEvidence: (from, to, playerGain, bracketGain, deathClocks) =>
    `${from}–${to}: ${playerGain} last hits, vs ~${bracketGain} for your bracket ` +
    `over the same minutes` +
    `${deathClocks === undefined ? "" : ` — you died at ${deathClocks.join(", ")}`}.`,
  laneCsDiffTitleAhead: "You won the lane on creeps",
  // Withdrawn 2026-08-23, same reason as `lastHitsTitleMajor`/`Minor` above —
  // this is the CLASS fix, both detectors resolved by the same verdict.
  laneCsDiffTitleBehind: "Cs@10 below your lane opponent",
  laneCsDiffEvidence: (mine, theirs, hero) =>
    `${mine} cs@10 against ${theirs} for ${hero}, your lane opponent.`,
  laneDuelTitle: (lostBothHalves) =>
    lostBothHalves
      ? "The ranged creep went to your lane opponent"
      : "You came second on the ranged creep",
  laneDuelEvidence: (contested, mine, theirs, hero, denyChances, denies) =>
    `Before 10:00 in your lane, ${contested} ranged creeps fell to the two of ` +
    `you: ${mine} to you, ${theirs} to ${hero}. ` +
    `Of your own side's ${denyChances} that a hero killed, you denied ${denies}.`,
  nonHeroDeathTitle: (count) =>
    count === 1
      ? "You died to something that was not a hero"
      : `You died ${count} times to something that was not a hero`,
  nonHeroDeathEvidence: (deaths) =>
    deaths
      .map((d) => {
        const what =
          d.kind === "wild-neutral"
            ? `a wild ${d.unit}`
            : d.owner === undefined
              ? d.unit
              : `${d.owner}'s ${d.unit}`;
        return `${d.clock} — ${what}.`;
      })
      .join(" "),
  tpZeroTitle: "A full game with no TP scrolls bought",
  tpZeroEvidence: (
    minutes,
    poolLabel,
    role,
    oneInN,
    zeroSharePct,
    sampleSize,
    per30Median,
  ) =>
    `${minutes} minutes, zero TP scrolls bought. Among ${poolLabel} ` +
    `${role === "core" ? "cores" : "supports"} only one game in ${oneInN} ` +
    `this long ends that way (${zeroSharePct}% of ${sampleSize}); the pool's ` +
    `median is ${per30Median} TPs per 30 minutes.`,
  laneDuelBracket: (pairLabel, sampleSize, deepest) =>
    deepest
      ? `Out of twenty lanes like this among ${pairLabel} players, you came out ` +
        `behind in nineteen — measured over ${sampleSize} of them, not against a fixed number.`
      : `Out of ten lanes like this among ${pairLabel} players, you came out ` +
        `behind in nine — measured over ${sampleSize} of them, not against a fixed number.`,
  laneDuelWhy: (stood, located) =>
    stood === 0
      ? `You were out of the lane for every one of the ${located} we could place you for.`
      : `You were standing in that lane for ${stood} of the ${located} we could place you for` +
        (stood === located
          ? " — every one of them."
          : `, and away for ${located - stood}.`),
  laneDuelAction: (mostlyPresent, stood, away, missedDenies) =>
    (mostlyPresent
      ? `You were standing there for ${stood} of them, so it is the swing itself: the ranged creep dies later than the melee ones — decide before it is in range whether you take it or deny it`
      : `You were away for ${away} of them: the ranged creep is the one you cannot pick up late, so be back in the lane before it drops`) +
    (missedDenies > 0
      ? ` — and ${missedDenies} of your own went to him uncontested, which is the same input as a last hit.`
      : "."),
  deathsTitleStrength: "You gave the enemy very little",
  deathsTitleDeficit: "Deaths fed the enemy's tempo",
  deathsEvidence: (deaths, bench, bracket, clock, total) =>
    `${deaths} deaths by ${clock} vs ~${bench} average for ${bracket} on this hero` +
    `${total === deaths ? "" : ` (${total} in the full game)`}.`,
  deathsFocus: (bench, clock) =>
    `Keep it to at most ${bench} deaths by ${clock} next game.`,
  killParticipationTitleStrength: "You were in the fights that mattered",
  killParticipationTitleDeficit: "The map moved without you",
  killParticipationEvidence: (involved, teamKills, sharePct) =>
    `Part of ${involved} of the team's ${teamKills} kills (${sharePct}%).`,
  killParticipationFocus:
    "Be part of at least half of your team's kills next game.",
  // Tombstones — see the interface. No detector emits these.
  impTitlePositive: "Above-expectation impact",
  impTitleNegative: "Impact landed below expectation",
  impEvidence: (imp) =>
    `IMP ${imp > 0 ? `+${imp}` : imp} for this match (STRATZ contribution score, −100..100).`,
  visionTitleStrength: "The map stayed lit",
  visionTitleDeficit: "The team played blind",
  visionEvidence: (wards, sentries, clock, per10, role) =>
    `${wards} observer wards and ${sentries} sentries in ${clock} ` +
    `(~${per10} observers per 10 min) as ${role}.`,
  visionFocus: "Place at least 2 observer wards every 10 minutes next game.",
  visionGapTitle: "The map went dark for a stretch",
  visionGapEvidence: (from, to, dark, previous, mine, teamTotal) =>
    `${from}–${to}: no observer alive anywhere on the map (${dark}). ` +
    `${
      previous === undefined
        ? `Your team's first observer was placed at ${to}`
        : `The previous one was placed at ${previous}, the next at ${to}`
    }. You placed ${mine} of your team's ${teamTotal} observers.`,
  rotationsTitle: "Rotations into your lane",
  rotationsEvidence: (inLane, clocks, topRotator, topCount, enemy, team) =>
    `${inLane} kills from enemy rotations landed in your lane before 15:00 ` +
    `(${clocks}).` +
    (topRotator === undefined
      ? ""
      : ` Most active: ${topRotator} (${topCount}).`) +
    ` Across the map: ${enemy} kills from their rotations against ${team} from yours.`,
  deadMapTitle: (count) =>
    count === 1 ? "A death on a dark map" : "Deaths on a dark map",
  deadMapDeathLine: (
    clock,
    killer,
    fromRegion,
    viewerIsRadiant,
    mapSharePct,
    darkSince,
  ) =>
    `${clock}: ${killer} came from ${enRegionFrom(fromRegion, viewerIsRadiant)} — ` +
    `~${mapSharePct}% of the map in the final minute` +
    (darkSince === undefined
      ? " — your team had not placed a single observer yet."
      : ` — no allied observer alive since ${darkSince}.`),
  deadMapWhy: (count) =>
    count === 1
      ? "At that moment your team had zero observers alive anywhere, so the killer crossed the map with nothing there to show it."
      : `At each of these ${count} moments your team had zero observers alive anywhere, so the killers crossed the map with nothing there to show it.`,
  deadMapAction: (wardLifetime, firstDarkSince) =>
    firstDarkSince === undefined
      ? `An observer lives ${wardLifetime} — until the first one is down, treat every far position as watched by nobody and hold nearer your tower.`
      : `An observer lives ${wardLifetime} — when the last one expires (like at ${firstDarkSince}), a new one goes down or you step back until it does.`,
  rotationDeathTitle: (count) =>
    count === 1 ? "A death to a rotation" : "Deaths to rotations",
  rotationDeathLine: (
    clock,
    killer,
    sourceLane,
    heldSinceClock,
    absenceSeconds,
    killRegion,
    viewerIsRadiant,
    allyMapSharePct,
  ) =>
    `${clock}: ${killer} vanished from ${enRegionFrom(sourceLane, viewerIsRadiant)} ` +
    `(held it since ${heldSinceClock}) and ${absenceSeconds} s later killed you ` +
    `${enRegionAt(killRegion, viewerIsRadiant)}` +
    (allyMapSharePct === undefined
      ? "."
      : ` — nearest ally ~${allyMapSharePct}% of the map away.`),
  rotationDeathWhy: (count, dwellMin) =>
    count === 1
      ? `The killer had been visible in another lane for at least ${dwellMin} s — the moment they vanished from it, they were already on their way to you.`
      : `Each of these killers had been visible in another lane for at least ${dwellMin} s — the moment they vanished from it, they were already on their way to you.`,
  rotationDeathAction: (dwellMin, travelMax) =>
    `A hero who held a lane for ${dwellMin}+ s has vanished from it — spend the next ${travelMax} s under your own tower until they show up again.`,
  spaceCreationTitle: (count) =>
    count === 1
      ? "You made space for your team"
      : "You kept making space for your team",
  spaceCreationLine: (
    startClock,
    endClock,
    lane,
    pushingIn,
    dwellSeconds,
    enemySeconds,
    responders,
    selfCs,
    alliedFarm,
    alliesElsewhere,
  ) =>
    `${startClock}–${endClock}: you ` +
    (pushingIn
      ? `pushed ${enLaneName(lane)} on the enemy half`
      : `held ${enLaneName(lane)} alone`) +
    ` for ${dwellSeconds} s — ` +
    (responders.length === 0
      ? `enemy heroes spent ${enemySeconds} s there in total`
      : responders
          .map(
            (r) =>
              `${r.name} ${r.arrived ? "came and spent" : "spent"} ${r.seconds} s there`,
          )
          .join(", ")) +
    "; meanwhile " +
    [
      ...(alliedFarm === undefined
        ? []
        : [
            `your team took ${alliedFarm.creeps} creeps` +
              (alliedFarm.gold === undefined
                ? ""
                : ` (${alliedFarm.gold.atLeast ? "≥" : "~"}${alliedFarm.gold.rounded} gold)`),
          ]),
      `${alliesElsewhere} of 4 allies in other lanes`,
      `and you took ${selfCs} yourself`,
    ].join(", ") +
    ".",
  // «were there», not «answered»: the finder knows presence, never intent, and
  // this file's own rule bans the second. The uk title never said it, so the
  // two locales were also making different claims about the same window.
  giftedSpaceTitle: () =>
    "An enemy held a lane while several of you were there",
  giftedSpaceLine: (
    startClock,
    endClock,
    holder,
    lane,
    dwellSeconds,
    attenders,
  ) =>
    `${startClock}–${endClock}: ${holder} held ${enLaneName(lane)} alone for ${dwellSeconds} s; ` +
    attenders.map((a) => `${a.name} spent ${a.seconds} s there`).join(", ") +
    " — no exchange happened.",
};

const deathsUk = (n: number): string =>
  ukPlural(n, "смерть", "смерті", "смертей");
const lastHitsUk = (n: number): string =>
  ukPlural(n, "ластхіт", "ластхіти", "ластхітів");
/** «сентрі» is indeclinable, so only observers need a plural. */
const observersUk = (n: number): string =>
  ukPlural(n, "обсервер", "обсервери", "обсерверів");
const killsUk = (n: number): string =>
  ukPlural(n, "вбивство", "вбивства", "вбивств");
const secondsUk = (n: number): string =>
  ukPlural(n, "секунду", "секунди", "секунд");
const creepsUk = (n: number): string => ukPlural(n, "кріпа", "кріпи", "кріпів");

/** uk lane in the ACCUSATIVE («пушив топ», «тримав мід») — the borrowed lane
 * names don't decline, so this is the bare name. */
const ukLaneAccusative = (lane: LaneRegion): string => {
  switch (lane) {
    case "top":
      return "топ";
    case "mid":
      return "мід";
    case "bottom":
      return "бот";
  }
};

/** uk region in the FROM (genitive) position: «з міда», «з твоїх джунглів». */
const ukRegionFrom = (region: MapRegion, viewerIsRadiant: boolean): string => {
  switch (region) {
    case "top":
      return "з топу";
    case "mid":
      return "з міда";
    case "bottom":
      return "з боту";
    case "radiant_jungle":
    case "dire_jungle":
      return isViewersSide(region, viewerIsRadiant)
        ? "з твоїх джунглів"
        : "з ворожих джунглів";
    case "radiant_base":
    case "dire_base":
      return isViewersSide(region, viewerIsRadiant)
        ? "з твоєї бази"
        : "з ворожої бази";
  }
};

/** uk region in the AT (locative) position: «на міді», «у твоїх джунглях». */
const ukRegionAt = (region: MapRegion, viewerIsRadiant: boolean): string => {
  switch (region) {
    case "top":
      return "на топі";
    case "mid":
      return "на міді";
    case "bottom":
      return "на боті";
    case "radiant_jungle":
    case "dire_jungle":
      return isViewersSide(region, viewerIsRadiant)
        ? "у твоїх джунглях"
        : "у ворожих джунглях";
    case "radiant_base":
    case "dire_base":
      return isViewersSide(region, viewerIsRadiant)
        ? "на твоїй базі"
        : "на ворожій базі";
  }
};

const uk: DetectorMessages = {
  deathlessLaningTitle: "Лайнінг без жодної смерті",
  deathlessLaningEvidence: "Жодної смерті до 10:00.",
  deathlessLaningFocus:
    "Знову лайнінг без жодної смерті наступної гри — утримай власний стандарт.",
  // Retitled 2026-08-18, then AGAIN 2026-08-21 — see the en twin's comment
  // (01-06, D-03/D-08: the causal claim outran what a bare count supports).
  laningDeathsTitleMajor: "Кілька смертей на лінії",
  laningDeathsTitleMinor: "Дві смерті на лінії",
  laningDeathsEvidence: (count, clocks) =>
    `${count} ${deathsUk(count)} до 10:00 (о ${clocks}).`,
  laningDeathsFocus: "Щонайбільше 1 смерть до позначки 10:00 наступної гри.",
  // Withdrawn 2026-08-23 — see the en twin's comment (01.2-03, REPORT-01).
  lastHitsTitleMajor: "Кс@10 значно нижчі за середнє в брекеті",
  lastHitsTitleMinor: "Кс@10 нижчі за середнє в брекеті",
  lastHitsTitleStrength: "Сильна економіка на лінії",
  lastHitsEvidence: (cs, role) =>
    `${cs} ${lastHitsUk(cs)} до 10:00 на ролі ${role}.`,
  lastHitsBenchmarkEvidence: (cs, bench, pairLabel, role, sample, deltaPct) =>
    `${cs} cs@10 проти ~${bench} у пулі ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} на цьому герої ` +
    `(${role === undefined ? "усі ролі, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  lastHitsFocus: (target) =>
    `${target} ${lastHitsUk(target)} до 10:00 наступної гри.`,
  farmTitleStrength: "Швидкість фарму вища за твій брекет",
  farmTitleDeficit: "Швидкість фарму нижча за твій брекет",
  farmEvidence: (lastHits, clock, bench, pairLabel, role, sample, deltaPct) =>
    `${lastHits} ластхітів на ${clock} проти ~${bench} у пулі ${pairLabel}` +
    `${role === undefined ? "" : ` ${role}`} на цьому герої ` +
    `(${role === undefined ? "усі ролі, " : ""}n=${sample}, ${signed(deltaPct)}%).`,
  farmFlatlineTitle: "Фарм провалився на відрізку",
  farmFlatlineEvidence: (from, to, playerGain, bracketGain, deathClocks) =>
    `${from}–${to}: ${playerGain} ${lastHitsUk(playerGain)} проти ~${bracketGain} ` +
    `у твоєму брекеті за ті самі хвилини` +
    `${deathClocks === undefined ? "" : ` — смерті на ${deathClocks.join(", ")}`}.`,
  laneCsDiffTitleAhead: "Ти виграв лінію по крипах",
  // Withdrawn 2026-08-23 — see the en twin's comment.
  laneCsDiffTitleBehind: "Кс@10 нижчі, ніж у опонента по лінії",
  laneCsDiffEvidence: (mine, theirs, hero) =>
    `${mine} cs@10 проти ${theirs} у ${hero} — твого опонента по лінії.`,
  laneDuelTitle: (lostBothHalves) =>
    lostBothHalves
      ? "Рейндж-кріп діставався опоненту лінії"
      : "На рейндж-кріпі ти був другим",
  laneDuelEvidence: (contested, mine, theirs, hero, denyChances, denies) =>
    `До 10:00 у твоїй лінії ${contested} рейндж-кріпів дісталися вам двом: ` +
    `${mine} тобі, ${theirs} — ${hero}. ` +
    `Із ${denyChances} своїх, що їх убив герой, ти заденаїв ${denies}.`,
  nonHeroDeathTitle: (count) =>
    count === 1 ? "Тебе вбив не герой" : `Тебе ${count} рази вбив не герой`,
  nonHeroDeathEvidence: (deaths) =>
    deaths
      .map((d) => {
        const what =
          d.kind === "wild-neutral"
            ? `дикий ${d.unit}`
            : d.owner === undefined
              ? d.unit
              : `${d.unit} під контролем ${d.owner}`;
        return `${d.clock} — ${what}.`;
      })
      .join(" "),
  tpZeroTitle: "Ціла гра без жодного купленого телепорту",
  tpZeroEvidence: (
    minutes,
    poolLabel,
    role,
    oneInN,
    zeroSharePct,
    sampleSize,
    per30Median,
  ) =>
    `${minutes} хвилин — і жодного купленого TP. У ` +
    `${role === "core" ? "корів" : "саппортів"} пулу ${poolLabel} так ` +
    `закінчується лише одна така гра з ${oneInN} (${zeroSharePct}% із ` +
    `${sampleSize}); медіана пулу — ${per30Median} TP за 30 хвилин.`,
  laneDuelBracket: (pairLabel, sampleSize, deepest) =>
    deepest
      ? `З двадцяти таких ліній у гравців ${pairLabel} ти відіграв гірше за ` +
        `дев'ятнадцять — міряно на ${sampleSize} із них, а не проти сталого числа.`
      : `З десяти таких ліній у гравців ${pairLabel} ти відіграв гірше за ` +
        `дев'ять — міряно на ${sampleSize} із них, а не проти сталого числа.`,
  laneDuelWhy: (stood, located) =>
    stood === 0
      ? `Тебе не було в лінії на жодному з ${located}, де ми змогли тебе розмістити.`
      : `Ти стояв у тій лінії на ${stood} із ${located}, де ми змогли тебе розмістити` +
        (stood === located
          ? " — на всіх до одного."
          : `, і був відсутній на ${located - stood}.`),
  laneDuelAction: (mostlyPresent, stood, away, missedDenies) =>
    (mostlyPresent
      ? `Ти стояв поруч на ${stood} із них, отже річ у самому розміні: рейндж-кріп помирає пізніше за мілі — вирішуй ДО того, як він у радіусі: добиваєш чи денаїш`
      : `Тебе не було на ${away} із них: рейндж-кріпа не підбереш пізніше, тож повертайся в лінію до того, як він падає`) +
    (missedDenies > 0
      ? ` — а ще ${missedDenies} твоїх пішли до нього без бою, і це той самий клік, що й добив.`
      : "."),
  deathsTitleStrength: "Ти віддав ворогу дуже мало",
  deathsTitleDeficit: "Смерті годували темп ворога",
  deathsEvidence: (deaths, bench, bracket, clock, total) =>
    `${deaths} ${deathsUk(deaths)} до ${clock} проти ~${bench} у середньому для ${bracket} на цьому герої` +
    `${total === deaths ? "" : ` (${total} за всю гру)`}.`,
  deathsFocus: (bench, clock) =>
    `Щонайбільше ${bench} ${deathsUk(bench)} до ${clock} наступної гри.`,
  killParticipationTitleStrength: "Ти був у файтах, які вирішували",
  killParticipationTitleDeficit: "Карта рухалася без тебе",
  killParticipationEvidence: (involved, teamKills, sharePct) =>
    `Участь у ${involved} з ${teamKills} вбивств команди (${sharePct}%).`,
  killParticipationFocus:
    "Участь щонайменше в половині вбивств команди наступної гри.",
  // Tombstones — see the interface. No detector emits these.
  impTitlePositive: "Вплив вище очікування",
  impTitleNegative: "Вплив нижче очікування",
  impEvidence: (imp) =>
    `IMP ${imp > 0 ? `+${imp}` : imp} за цей матч (оцінка внеску STRATZ, −100..100).`,
  visionTitleStrength: "Карта лишалася підсвіченою",
  visionTitleDeficit: "Команда грала наосліп",
  visionEvidence: (wards, sentries, clock, per10, role) =>
    `${wards} ${observersUk(wards)} і ${sentries} сентрі за ${clock} ` +
    `(~${per10} обсерверів на 10 хв) на ролі ${role}.`,
  visionFocus: "Щонайменше 2 обсервери кожні 10 хвилин наступної гри.",
  visionGapTitle: "Карта згасла на відрізку",
  visionGapEvidence: (from, to, dark, previous, mine, teamTotal) =>
    `${from}–${to}: жодного живого обсервера на карті (${dark}). ` +
    `${
      previous === undefined
        ? `Перший обсервер команди — о ${to}`
        : `Попередній поставлено о ${previous}, наступний — о ${to}`
    }. Твоїх обсерверів — ${mine} з ${teamTotal} командних.`,
  rotationsTitle: "Ротації у твою лінію",
  rotationsEvidence: (inLane, clocks, topRotator, topCount, enemy, team) =>
    `У твоїй лінії до 15:00 — ${inLane} ${killsUk(inLane)} з ворожих ротацій ` +
    `(о ${clocks}).` +
    (topRotator === undefined
      ? ""
      : ` Найактивніший — ${topRotator} (${topCount}).`) +
    ` По всій карті: ${enemy} ${killsUk(enemy)} з їхніх ротацій проти ` +
    `${team} з ваших.`,
  deadMapTitle: (count) =>
    count === 1 ? "Смерть на темній мапі" : "Смерті на темній мапі",
  deadMapDeathLine: (
    clock,
    killer,
    fromRegion,
    viewerIsRadiant,
    mapSharePct,
    darkSince,
  ) =>
    `${clock}: ${killer} прийшов ${ukRegionFrom(fromRegion, viewerIsRadiant)} — ` +
    `~${mapSharePct}% мапи за останню хвилину` +
    (darkSince === undefined
      ? " — команда ще не поставила жодного обсервера."
      : ` — жодного живого обсервера з ${darkSince}.`),
  deadMapWhy: (count) =>
    count === 1
      ? "У той момент у команди не було жодного живого обсервера — кілер перетнув мапу, і цього не було чому показати."
      : `У кожен із цих ${count} моментів у команди не було жодного живого обсервера — кілери перетинали мапу, і цього не було чому показати.`,
  deadMapAction: (wardLifetime, firstDarkSince) =>
    firstDarkSince === undefined
      ? `Обсервер живе ${wardLifetime} — поки не стоїть перший, вважай кожну далеку позицію непроглянутою і тримайся ближче до своєї вежі.`
      : `Обсервер живе ${wardLifetime} — коли останній згасає (як о ${firstDarkSince}), ставиться новий або відступай, доки його немає.`,
  rotationDeathTitle: (count) =>
    count === 1 ? "Смерть від ротації" : "Смерті від ротацій",
  rotationDeathLine: (
    clock,
    killer,
    sourceLane,
    heldSinceClock,
    absenceSeconds,
    killRegion,
    viewerIsRadiant,
    allyMapSharePct,
  ) =>
    `${clock}: ${killer} зник ${ukRegionFrom(sourceLane, viewerIsRadiant)} ` +
    `(стояв там з ${heldSinceClock}) і за ${absenceSeconds} ${secondsUk(absenceSeconds)} ` +
    `вбив тебе ${ukRegionAt(killRegion, viewerIsRadiant)}` +
    (allyMapSharePct === undefined
      ? "."
      : ` — найближчий союзник був за ~${allyMapSharePct}% мапи.`),
  rotationDeathWhy: (count, dwellMin) =>
    count === 1
      ? `Кілер перед цим щонайменше ${dwellMin} с був видимий на іншій лінії — його зникнення з неї означало, що він уже в дорозі.`
      : `Кожен із цих кілерів перед вбивством щонайменше ${dwellMin} с був видимий на іншій лінії — зникнення з лінії означало, що він уже в дорозі.`,
  rotationDeathAction: (dwellMin, travelMax) =>
    `Герой, що простояв на лінії ${dwellMin}+ с, зник з неї — наступні ${travelMax} с тримайся під своєю вежею, доки він не з'явиться знову.`,
  spaceCreationTitle: (count) =>
    count === 1
      ? "Ти створив простір для команди"
      : "Ти створював простір для команди",
  spaceCreationLine: (
    startClock,
    endClock,
    lane,
    pushingIn,
    dwellSeconds,
    enemySeconds,
    responders,
    selfCs,
    alliedFarm,
    alliesElsewhere,
  ) =>
    `${startClock}–${endClock}: ти ${dwellSeconds} ${secondsUk(dwellSeconds)} сам ` +
    (pushingIn
      ? `пушив ${ukLaneAccusative(lane)} на ворожій половині`
      : `тримав ${ukLaneAccusative(lane)}`) +
    ` — ` +
    (responders.length === 0
      ? `вороги сумарно провели там ${enemySeconds} ${secondsUk(enemySeconds)}`
      : responders
          .map(
            (r) =>
              `${r.name} ${r.arrived ? "прийшов і провів там" : "провів там же"} ${r.seconds} ${secondsUk(r.seconds)}`,
          )
          .join(", ")) +
    "; " +
    [
      ...(alliedFarm === undefined
        ? []
        : [
            `команда тим часом зняла ${alliedFarm.creeps} ${creepsUk(alliedFarm.creeps)}` +
              (alliedFarm.gold === undefined
                ? ""
                : ` (${alliedFarm.gold.atLeast ? "≥" : "~"}${alliedFarm.gold.rounded} голди)`),
          ]),
      // «тим часом» rides the farm clause when it exists and moves to the
      // allies clause when it does not, so the sentence never loses its hinge.
      `${alliedFarm === undefined ? "тим часом " : ""}${alliesElsewhere} із 4 союзників на інших лініях`,
      `ти сам — ${selfCs}`,
    ].join(", ") +
    ".",
  giftedSpaceTitle: () => "Ворог тримав лінію, а вас там було кілька",
  giftedSpaceLine: (
    startClock,
    endClock,
    holder,
    lane,
    dwellSeconds,
    attenders,
  ) =>
    `${startClock}–${endClock}: ${holder} сам тримав ${ukLaneAccusative(lane)} ` +
    `${dwellSeconds} ${secondsUk(dwellSeconds)}; ` +
    attenders
      .map((a) => `${a.name} провів там ${a.seconds} ${secondsUk(a.seconds)}`)
      .join(", ") +
    " — розміну не сталося.",
};

export const detectorMessages: Record<Locale, DetectorMessages> = { en, uk };
