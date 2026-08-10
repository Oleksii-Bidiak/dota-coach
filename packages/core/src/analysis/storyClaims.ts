import type { CoachInsight } from "../domain/report";
import type { Locale } from "../i18n/locale";
import { storyMessages } from "../i18n/story";
import { ROTATION_DEATH_INSIGHT_ID } from "./detectors";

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

/** What the report can say about one claim. */
export interface EngagedClaim {
  tag: ClaimTag;
  /**
   * The insight whose numbers speak to this claim, when one fired. Absent
   * means the block says what it does NOT measure — see `note`.
   */
  insightId?: string;
  /**
   * The line a reader sees, filled at DISPLAY by `renderStoryEngagement`.
   * Absent on the stored structure for the SPEC-0031 reason: prose is
   * re-rendered per locale rather than frozen.
   */
  text?: string;
  /**
   * Why there is no insight, and the three values are different FACTS the
   * spec requires to stay distinguishable:
   *
   * - `not-measured` — no mechanism exists for this class at all (C2/C5 by
   *   design, C1/C4/C6 until their waves land);
   * - `not-covered` — a mechanism exists and THIS match lacks the tier-3 data
   *   it needs, so nothing was judged;
   * There is deliberately NO «measured zero» value, though the spec asks for
   * one by name («ротаційних смертей у цій грі: 0»). At this seam it cannot be
   * told from «fired and was trimmed by the 7-insight cap», so claiming it
   * would be a false, specific zero — see `engage`.
   */
  note?: "not-measured" | "not-covered";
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
   * Whether this match has captured playback.
   *
   * _[implemented as: the spec says `selectClaimEvidence(tags, report)` and
   * ALSO requires «0» and «не виміряно» to be distinguishable. The served
   * `Report` carries no coverage field — coverage lives in a note INSIGHT —
   * so the seam cannot tell them apart from the report alone. Rather than
   * collapse the distinction the spec calls load-bearing, the caller passes
   * the fact it already has (`reportService` knows whether playback loaded).]_
   */
  playbackCovered: boolean;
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
    // A claim the seam cannot speak to honestly is dropped, not filled with a
    // hedge — and the cap counts what is SAID, so a dropped one leaves room.
    const claim = engage(tag, input);
    if (claim !== undefined) claims.push(claim);
  }
  return { claims };
}

function engage(
  tag: ClaimTag,
  input: SelectClaimEvidenceInput,
): EngagedClaim | undefined {
  // Wave E1 serves C3 and C7. Every other class is TAGGED from day one and
  // renders as an honest gap until its own wave — C2 and C5 permanently so,
  // until a mechanism spec exists for them at all.
  if (tag !== "C3") return { tag, note: "not-measured" };
  const rotationDeath = input.insights.find(
    (insight) => insight.id === ROTATION_DEATH_INSIGHT_ID,
  );
  if (rotationDeath !== undefined) {
    return { tag, insightId: rotationDeath.id };
  }
  // No playback ⇒ nothing was judged, and that we DO know.
  if (!input.playbackCovered) return { tag, note: "not-covered" };
  // Playback exists and the insight is not in the report — and at this seam
  // those are two different worlds we cannot tell apart: the detector may have
  // found nothing, or it may have fired and been TRIMMED, because
  // `report.insights` is already capped at MAX_INSIGHTS and a single rotation
  // death is a `minor`, which `selectInsights` cuts first.
  //
  // Saying «таких не було» here would be a false, specific zero — the failure
  // `analysis-quality.md` calls worse than silence, and the one this whole
  // module exists to avoid. So the claim is DROPPED: silence beats guessing.
  // The measured zero the spec asks for returns when the pre-cap fact is
  // threaded to this seam, which is a change to what `composeReport` returns.
  return undefined;
}

/**
 * Fills the reader-facing text through the `story` catalog. Pure, and it is
 * the ONLY place the block becomes prose — so a locale switch re-renders it
 * (SPEC-0031) instead of replaying whatever language it was generated in.
 *
 * `insightId` claims render nothing of their own on purpose: the numbers are
 * already in that insight, and restating them here would be a second copy of
 * a number, which is how two lines in one report come to disagree.
 */
export function renderStoryEngagement(
  engagement: StoryEngagement,
  locale: Locale,
): StoryEngagement {
  const copy = storyMessages[locale];
  return {
    heading: copy.engagementHeading(),
    claims: engagement.claims.map((claim) => {
      const text =
        claim.insightId !== undefined
          ? undefined
          : claim.note === "not-covered"
            ? copy.notCovered()
            : copy.notMeasured();
      return { ...claim, ...(text === undefined ? {} : { text }) };
    }),
  };
}

/** The stored shape: structure only, every rendered string dropped. */
export function stripStoryEngagementText(
  engagement: StoryEngagement,
): StoryEngagement {
  return {
    claims: engagement.claims.map(({ tag, insightId, note }) => ({
      tag,
      ...(insightId === undefined ? {} : { insightId }),
      ...(note === undefined ? {} : { note }),
    })),
  };
}
