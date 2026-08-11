import { heroName } from "../domain/heroNames";
import { isCoreRole, type Role } from "../domain/player";
import type { CoachInsight, MeasuredFacts } from "../domain/report";
import type { Locale } from "../i18n/locale";
import { storyMessages, type StoryMessages } from "../i18n/story";
import {
  LANE_CS_DIFF_INSIGHT_ID,
  LANING_DEATHS_INSIGHT_ID,
  LANING_LAST_HITS_INSIGHT_ID,
  ROTATION_DEATH_INSIGHT_ID,
  SPACE_CREATION_INSIGHT_ID,
} from "./detectors";

/**
 * Player-story claim engagement (SPEC-0032) — the expensive half of SPEC-0018.
 *
 * SPEC-0018 made the report ACKNOWLEDGE the player's own account of the match.
 * Nothing made it ENGAGE: the numbers never stood next to the claim, so the
 * founding grievance stayed half-answered — «я сказав, у чому була проблема, а
 * звіт це проігнорував».
 *
 * The danger of shortcutting this is on record and it is why every line here
 * is deterministic selection rather than generation: handed the story, a
 * narrator VERDICTED it in 6 of 12 narratives, including «не підтверджується
 * даними» about a buyback claim no detector measures (SPEC-0018 probe,
 * 2026-08-01). That is authored tier-4 causality, which number-tracing cannot
 * catch. So this module places already-computed numbers beside the claim and
 * stops.
 *
 * Three inherited invariants, none renegotiated here: the ANALYZER never sees
 * the story (this runs at the presentation seam, after `composeReport`); the
 * output carries no verdict vocabulary — the numbers ARE the verdict; and
 * precision beats recall, because a wrong tag manufactures a wrong
 * juxtaposition, which is worse than saying nothing.
 */

/** The pre-registered taxonomy (SPEC-0032, N=12 founder stories). */
export type ClaimTag = "C1" | "C2" | "C3" | "C4" | "C5" | "C6" | "C7";

/**
 * Markers per class, exhaustive and lowercased — the classifier is substring
 * matching and nothing cleverer, because a stemmer nobody can audit is how a
 * wrong tag gets defended.
 *
 * The list is the WHOLE taxonomy (C1–C7) even though this wave serves only two
 * of them, and that boundary is deliberate (BACKLOG, 2026-08-04): two waves
 * shipping different marker lists for one class would both satisfy the N=12
 * pin, so the precision test stays green while the classifier drifts.
 *
 * Several markers are longer than they look necessary, and each length is
 * load-bearing against a story in the frozen set:
 *
 * - C7's opponent-skill markers are NOUN PHRASES («слабший суперник»), never
 *   the bare adjective: story 8901170402 says «вороги відверто СЛАБШЕ стояли
 *   лінію», which is a lane verdict (C1) and not an unmeasurable claim.
 * - C1 spells out «задомінував центральну лінію» rather than «домінува»:
 *   8879735392 says «за ДОМІНАЦІЇ противників», which is neither.
 * - C3 matches ганк/ротація only. 8215687652 mentions «помилки в
 *   ПЕРЕСУВАННЯХ по карті» and 8901261840 «куди ПЕРЕСУВАТИСЬ» — movement is
 *   not a rotation claim, and tagging it C3 would juxtapose enemy rotations
 *   against a sentence about the player's own walking.
 */
const MARKERS: Readonly<Record<ClaimTag, readonly string[]>> = {
  C1: [
    "неграбельн",
    "слабше стояли лінію",
    "задомінував центральну лінію",
    "задомінував лінію",
    "задомінував мід",
  ],
  C2: ["розміню", "зловили"],
  C3: ["ґанк", "ганк", "ротаці"],
  C4: ["спліт-пуш", "сплітпуш", "відтягував увагу", "нав'язувати"],
  C5: ["байбек", "хайграунд"],
  C6: ["близька гра", "дотиснути"],
  C7: [
    "слабший суперник",
    "сильні супротивники",
    "сильніших противник",
    "сильний гравець",
    "інтернет",
    "драфт",
    "не знав, що робити",
  ],
};

/** Taxonomy order — also the render order when a story carries several. */
const TAXONOMY: readonly ClaimTag[] = [
  "C1",
  "C2",
  "C3",
  "C4",
  "C5",
  "C6",
  "C7",
];

/**
 * The story is ≤500 chars; more than two juxtapositions turns engagement into
 * a lecture. Pre-registered in the spec rather than tuned here.
 */
export const MAX_ENGAGED_CLAIMS = 2;

/**
 * Pure and deterministic. An untagged story degrades to today's behaviour —
 * acknowledgment only, no block — with zero loss.
 */
export function classifyStoryClaims(story: string | undefined): ClaimTag[] {
  if (story === undefined) return [];
  const text = story.toLowerCase();
  return TAXONOMY.filter((tag) =>
    MARKERS[tag].some((marker) => text.includes(marker)),
  );
}

/**
 * The measured number a claim answers with, discriminated because each one is
 * a different sentence. Every variant carries the locale-neutral ARGUMENTS of
 * that sentence and no prose (SPEC-0031): the row stores this, and the text is
 * rebuilt per request.
 */
export type ClaimFact =
  | { kind: "rotation-deaths"; count: number }
  | {
      kind: "lane-cs-vs-opponent";
      mine: number;
      opponent: number;
      opponentHeroId: number;
    }
  | { kind: "lane-cs-vs-bracket"; mine: number; bracket: number }
  | { kind: "laning-deaths"; count: number }
  | { kind: "space-pressure"; runCount: number; enemySeconds: number }
  | {
      kind: "networth-swing";
      peakLead: number;
      peakLeadMinute: number;
      finalLead: number;
    };

/** What the report can say about one claim. */
export interface EngagedClaim {
  tag: ClaimTag;
  /**
   * The insight whose numbers speak to this claim, when one fired. Absent
   * means the insight did not survive the display cap, or never fired at all —
   * neither of which changes what was MEASURED, which is why `fact` is
   * separate.
   */
  insightId?: string;
  /**
   * The measured number this claim answers — cap-independent, so a zero here
   * is a real zero. Restating it beside the insight that also carries it is
   * the founder call of 2026-08-10 (AC4): two copies of one number are
   * accepted because both read the same computed array and cannot drift.
   */
  fact?: ClaimFact;
  /**
   * The line a reader sees, filled at DISPLAY by `renderStoryEngagement`.
   * Absent on the stored structure for the SPEC-0031 reason: prose is
   * re-rendered per locale rather than frozen.
   */
  text?: string;
  /**
   * Why there is no number, and the three values are different FACTS the spec
   * requires to stay distinguishable:
   *
   * - `not-measured` — no mechanism exists for this class at all (C2/C5 by
   *   design, C4/C6 until their waves land);
   * - `not-covered` — a mechanism exists and THIS match lacks the data it
   *   needs, so nothing was judged;
   * - `not-applicable` — a mechanism exists, the data exists, and the player's
   *   ROLE excludes the comparison (C1 on a support). Added in wave E2 rather
   *   than folded into `not-measured`, because «this report does not measure
   *   that» would be false about a thing three detectors measure: a sentence
   *   that stays literally true inside a wrong frame is the defect class that
   *   cost this repo the TP-discipline finding.
   *
   * A measured zero is NOT a note — it is a `fact` with `count: 0`, which is
   * the only way «we measured none» and «we did not measure» stay different
   * sentences.
   */
  note?: "not-measured" | "not-covered" | "not-applicable";
}

export interface StoryEngagement {
  claims: EngagedClaim[];
  /**
   * Rendered heading, filled by `renderStoryEngagement` at DISPLAY. Absent on
   * the stored structure: text is re-rendered per locale (SPEC-0031), never
   * replayed, so a language switch does not need a regenerate.
   */
  heading?: string;
}

export interface SelectClaimEvidenceInput {
  tags: readonly ClaimTag[];
  insights: readonly CoachInsight[];
  /**
   * The viewer's role. Required rather than optional: C1's answer depends on
   * it, and a default would be this seam guessing — the one thing the module
   * exists not to do.
   */
  role: Role;
  /**
   * The analyzer's cap-independent facts (`Report.measuredFacts`).
   *
   * NOT read off `insights`, and that is the whole point: the insight list is
   * trimmed to seven with minors cut first, so it answers «did this survive
   * the cut» rather than «what did we measure». Reading it from there is what
   * once made this block report a zero that was false.
   *
   * A field absent here means the mechanism did not run; a zero means it ran
   * and found none. Both are sayable, and they say different things.
   */
  measuredFacts?: MeasuredFacts;
}

/**
 * Selection only — never computation, never judgement. A class with no
 * mechanism renders one honest sentence naming the limit, which is the whole
 * point: «не міряємо цього» is information, and a fabricated verdict is not.
 */
export function selectClaimEvidence(
  input: SelectClaimEvidenceInput,
): StoryEngagement {
  const claims: EngagedClaim[] = [];
  for (const tag of input.tags) {
    if (claims.length >= MAX_ENGAGED_CLAIMS) break;
    claims.push(engage(tag, input));
  }
  return { claims };
}

function engage(tag: ClaimTag, input: SelectClaimEvidenceInput): EngagedClaim {
  // Waves E1 and E2 serve C3, C1 and C7. Every other class is TAGGED from day
  // one and renders as an honest gap until its own wave — C2 and C5
  // permanently so, until a mechanism spec exists for them at all.
  if (tag === "C3") return engageRotation(input);
  if (tag === "C1") return engageLaneVerdict(input);
  if (tag === "C4") return engageSpace(input);
  if (tag === "C6") return engageCloseness(input);
  return { tag, note: "not-measured" };
}

function engageRotation(input: SelectClaimEvidenceInput): EngagedClaim {
  const count = input.measuredFacts?.rotationDeaths;
  // The mechanism never ran on this match — no playback, nothing judged.
  if (count === undefined) return { tag: "C3", note: "not-covered" };

  // It ran, so the COUNT is stated, zero included (founder decision
  // 2026-08-10, closing AC4). The number is repeated here even when the
  // insight also carries it, and the duplication is safe for a specific
  // reason rather than by hope: both come from the same `ctx.rotationDeaths`
  // array, so they cannot drift apart — unlike a restatement that re-derives.
  return claim("C3", { kind: "rotation-deaths", count }, input, [
    ROTATION_DEATH_INSIGHT_ID,
  ]);
}

/**
 * C1 — «лінія неграбельна», «слабше стояли лінію», «задомінував мід».
 *
 * A ladder, one number, in the order ADR-0014 argues for: the lane opponent is
 * the same game and the same patch, the bracket average is weaker, and the
 * laning-death count is the weakest answer to «who won the lane» — but it is
 * still one of the three sources this class is pre-registered against.
 *
 * The ladder reads MEASURED facts, never the insights: `laneCsDiff` is silent
 * under a 15-creep gap, `laningLastHits` inside the benchmark band and
 * `laningDeaths` at exactly one death. Three display thresholds, none of which
 * is a fact about the lane.
 */
function engageLaneVerdict(input: SelectClaimEvidenceInput): EngagedClaim {
  // Founder decision 2026-08-11: the role gate stops the WHOLE class, not just
  // the two creep-score rungs. C1 is a verdict about who won the lane, and a
  // support's death count answers a different question — putting it beside
  // «вороги слабше стояли лінію» is the wrong juxtaposition this module's
  // header exists against. Precision over recall, applied to a whole rung.
  if (!isCoreRole(input.role)) return { tag: "C1", note: "not-applicable" };

  const laneCs = input.measuredFacts?.laneCs;
  if (laneCs?.opponent !== undefined) {
    return claim(
      "C1",
      {
        kind: "lane-cs-vs-opponent",
        mine: laneCs.mine,
        opponent: laneCs.opponent.lastHits,
        opponentHeroId: laneCs.opponent.heroId,
      },
      input,
      [LANE_CS_DIFF_INSIGHT_ID],
    );
  }
  if (laneCs?.bracket !== undefined) {
    return claim(
      "C1",
      {
        kind: "lane-cs-vs-bracket",
        mine: laneCs.mine,
        bracket: laneCs.bracket,
      },
      input,
      [LANING_LAST_HITS_INSIGHT_ID],
    );
  }
  const laningDeaths = input.measuredFacts?.laningDeaths;
  if (laningDeaths !== undefined) {
    return claim("C1", { kind: "laning-deaths", count: laningDeaths }, input, [
      LANING_DEATHS_INSIGHT_ID,
    ]);
  }
  // A core whose match carries no lane numbers at all — a different fact from
  // a support, and it gets a different sentence.
  return { tag: "C1", note: "not-covered" };
}

/**
 * C4 — «спліт-пушив», «відтягував увагу», «нав'язував гру».
 *
 * The flagship confirmable claim of this spec: the only class where positional
 * data can back a player's account of their own plan. The run COUNT answers
 * «нав'язував гру» and the enemy-seconds are «відтягував увагу» measured
 * directly — attention drawn, not intent inferred (SPEC-0030's honesty rule).
 *
 * The per-run line already exists in the `macro.space-creation` insight; the
 * block aggregates rather than repeating it.
 */
function engageSpace(input: SelectClaimEvidenceInput): EngagedClaim {
  const pressure = input.measuredFacts?.spacePressure;
  // No playback ⇒ the finder never ran. A zero would claim the player did not
  // create space, which is a different sentence from «we could not look».
  if (pressure === undefined) return { tag: "C4", note: "not-covered" };
  return claim(
    "C4",
    {
      kind: "space-pressure",
      runCount: pressure.runCount,
      enemySeconds: pressure.enemySeconds,
    },
    input,
    [SPACE_CREATION_INSIGHT_ID],
  );
}

/**
 * C6 — «була близька гра», «не змогли дотиснути».
 *
 * The one class whose number no detector computes, so it comes from
 * `findNetworthSwing` via `measuredFacts`. Both halves are stated together on
 * purpose: the peak alone does not say whether the game was close, and the
 * finish alone does not say whether it ever was.
 *
 * There is no insight to link — no detector reads the net-worth curve — so this
 * claim never carries an `insightId`. That is the honest state, not a gap: the
 * block is the only place this number is said.
 */
function engageCloseness(input: SelectClaimEvidenceInput): EngagedClaim {
  const swing = input.measuredFacts?.networthSwing;
  if (swing === undefined) return { tag: "C6", note: "not-covered" };
  return {
    tag: "C6",
    fact: {
      kind: "networth-swing",
      peakLead: swing.peakLead,
      peakLeadMinute: swing.peakLeadMinute,
      finalLead: swing.finalLead,
    },
  };
}

/** A stated number, linked to the insight that also carries it when it survived. */
function claim(
  tag: ClaimTag,
  fact: ClaimFact,
  input: SelectClaimEvidenceInput,
  insightIds: readonly string[],
): EngagedClaim {
  const insight = input.insights.find((i) => insightIds.includes(i.id));
  return {
    tag,
    fact,
    ...(insight === undefined ? {} : { insightId: insight.id }),
  };
}

/**
 * Fills the reader-facing text through the `story` catalog. Pure, and it is
 * the ONLY place the block becomes prose — so a locale switch re-renders it
 * (SPEC-0031) instead of replaying whatever language it was generated in.
 *
 * A claim carrying a `fact` states the number, zero included: that is the
 * founder call closing AC4, taken over the alternative of pointing at the
 * insight and saying nothing.
 *
 * Returns `undefined` when nothing can be phrased. A claim this function cannot
 * interpret is DROPPED rather than given a default sentence — a stored row is a
 * shape from whenever it was written, and rendering an unreadable one as «this
 * report does not measure that» would be a lie about a match we did measure.
 */
export function renderStoryEngagement(
  engagement: StoryEngagement,
  locale: Locale,
): StoryEngagement | undefined {
  const copy = storyMessages[locale];
  const claims = engagement.claims.flatMap((claim) => {
    const text = claimText(claim, copy);
    return text === undefined ? [] : [{ ...claim, text }];
  });
  if (claims.length === 0) return undefined;
  return { heading: copy.engagementHeading(), claims };
}

/** One claim's sentence, or undefined when this claim cannot be phrased. */
function claimText(
  claim: EngagedClaim,
  copy: StoryMessages,
): string | undefined {
  if (claim.fact !== undefined) {
    switch (claim.fact.kind) {
      case "rotation-deaths":
        return copy.rotationDeathCount(claim.fact.count);
      case "lane-cs-vs-opponent":
        return copy.laneCsVsOpponent(
          claim.fact.mine,
          claim.fact.opponent,
          heroName(claim.fact.opponentHeroId),
        );
      case "lane-cs-vs-bracket":
        return copy.laneCsVsBracket(claim.fact.mine, claim.fact.bracket);
      case "laning-deaths":
        return copy.laningDeathCount(claim.fact.count);
      case "space-pressure":
        return copy.spacePressure(claim.fact.runCount, claim.fact.enemySeconds);
      case "networth-swing":
        return copy.networthSwing(
          claim.fact.peakLead,
          claim.fact.peakLeadMinute,
          claim.fact.finalLead,
        );
    }
  }
  const note = claim.note;
  return note === undefined ? undefined : NOTE_SENTENCE[note]?.(claim, copy);
}

/**
 * Which sentence a «no number» claim gets.
 *
 * A TABLE rather than the if-chain this grew out of, because `not-covered`
 * names WHAT is missing and is therefore per-class — C3 and C4 lack positional
 * data, C1 lacks the match's own lane numbers, C6 lacks the vendor's net-worth
 * series. Four classes was the point the chain became the third copy of
 * «resolve a sentence by tag».
 *
 * The C3/C4 sentence says «the positional data does not reach that far» and
 * deliberately does NOT say «this match was never captured»: the finder also
 * answers `undefined` on a captured match whose player stream the vendor
 * nulled, and that reader's match WAS captured.
 *
 * An unmapped pair returns undefined and the claim is DROPPED (see
 * `renderStoryEngagement`), which is what keeps a stored row written by a
 * different version from being given a sentence that does not fit it.
 */
const NOTE_SENTENCE: Record<
  NonNullable<EngagedClaim["note"]>,
  (claim: EngagedClaim, copy: StoryMessages) => string | undefined
> = {
  // Class-independent: nothing in the report measures this claim at all.
  "not-measured": (_claim, copy) => copy.notMeasured(),
  "not-applicable": (claim, copy) =>
    claim.tag === "C1" ? copy.laneNotApplicable() : undefined,
  "not-covered": (claim, copy) => {
    switch (claim.tag) {
      case "C3":
      case "C4":
        return copy.playbackNotCovered();
      case "C1":
        return copy.laneNotCovered();
      case "C6":
        return copy.networthNotCovered();
      default:
        return undefined;
    }
  },
};

/** The stored shape: structure only, every rendered string dropped. */
export function stripStoryEngagementText(
  engagement: StoryEngagement,
): StoryEngagement {
  return {
    claims: engagement.claims.map(({ tag, insightId, note, fact }) => ({
      tag,
      ...(insightId === undefined ? {} : { insightId }),
      ...(note === undefined ? {} : { note }),
      ...(fact === undefined ? {} : { fact }),
    })),
  };
}
