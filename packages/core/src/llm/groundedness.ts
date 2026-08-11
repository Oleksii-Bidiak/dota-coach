import {
  findAdvicePhrase,
  OBSERVATION_ADVICE_BLACKLIST,
} from "../analysis/lessonGate";
import { formatMatchClock } from "../analysis/phases";
import { findCausalConnective } from "../analysis/progress";
import { analyzeMessages } from "../i18n/analyze";
import type { NarrativeRequest } from "./coach";

/**
 * Filler phrases that make a report worthless (analysis-quality rule: no
 * banal advice without a concrete number or trigger). One home for the list —
 * the eval rubric imports it from here. Matching is case-insensitive
 * substring, so keep entries conservative to avoid false positives.
 */
export const BANNED_GENERIC_PHRASES: readonly string[] = [
  "farm better",
  "play better",
  "play safer",
  "ward more",
  "be more aggressive",
  "improve your positioning",
  "make better decisions",
  "focus more",
  "communicate with your team",
  // Ukrainian mirrors (SPEC-0007): the gate is bilingual ALWAYS — the LLM
  // may ignore the language instruction, and both locales ship to users.
  "фарми краще",
  "грай краще",
  "грай обережніше",
  "більше вардів",
  "будь агресивніш", // prefix covers -е/-им/-ою endings
  "покращуй позиціонування",
  "покращи позиціонування",
  "приймай кращі рішення",
  "більше фокусуйся",
  "спілкуйся з командою",
  "більше комунікуй",
  "дивись на карту",
  "покращуй ластхіти",
];

/** 3–5 sentences of coaching prose; beyond this the LLM is rambling, not phrasing. */
const MAX_NARRATIVE_CHARS = 900;
const MIN_NARRATIVE_CHARS = 40;

/**
 * Sentence-level advice markers for the SPEC-0003 gate extension: a
 * narrative sentence with advice semantics must trace to a coaching
 * insight. Combined with the two shared blacklists at check time.
 */
const ADVICE_SENTENCE_MARKERS: readonly string[] = [
  "you should",
  "you need to",
  "make sure to",
  "remember to",
  "next time",
  "наступного разу",
  "не забувай",
  "не забудь", // perfective — not covered by "не забувай"
  "ти повинен",
  "тобі варто",
  "тобі потрібно",
  "переконайся",
];

export interface GroundednessViolation {
  kind:
    | "empty"
    | "too-long"
    | "ungrounded-number"
    | "banned-phrase"
    | "unbacked-advice"
    | "causal-imp";
  detail: string;
}

export interface GroundednessResult {
  grounded: boolean;
  violations: GroundednessViolation[];
}

/** Numeric tokens incl. clocks/decimals: "58", "91%", "12:34", "5.2". */
const NUMBER_TOKEN = /\d+(?:[.,:]\d+)*/g;

/** Whole-word "IMP"/"IMPs" (any case), so "improve"/"important" never match. */
const IMP_MENTION = /(?<!\p{L})imps?(?!\p{L})/iu;

/**
 * The automated groundedness gate (ADR-0004 T1): every number in an LLM
 * narrative must trace to the findings it was asked to phrase, and banal
 * filler is rejected outright. Callers that receive `grounded: false` fall
 * back to the deterministic template narrative — a report never ships an
 * unverified LLM claim.
 *
 * Numbers are the falsifiable core of a claim; prose the gate can't verify is
 * tolerated, prose it CAN verify must check out.
 */
export function verifyNarrativeGrounded(
  narrative: string,
  request: NarrativeRequest,
): GroundednessResult {
  const violations: GroundednessViolation[] = [];
  const trimmed = stripStoryAcknowledgment(narrative.trim(), request);

  if (trimmed.length < MIN_NARRATIVE_CHARS) {
    violations.push({
      kind: "empty",
      detail: `Narrative has ${trimmed.length} chars — below the ${MIN_NARRATIVE_CHARS}-char floor`,
    });
    return { grounded: false, violations };
  }
  if (trimmed.length > MAX_NARRATIVE_CHARS) {
    violations.push({
      kind: "too-long",
      detail: `Narrative has ${trimmed.length} chars — above the ${MAX_NARRATIVE_CHARS}-char cap`,
    });
  }

  const lower = trimmed.toLowerCase();
  for (const phrase of BANNED_GENERIC_PHRASES) {
    if (lower.includes(phrase)) {
      violations.push({
        kind: "banned-phrase",
        detail: `Contains banned filler "${phrase}"`,
      });
    }
  }

  const allowed = allowedNumberTokens(request);
  for (const token of trimmed.match(NUMBER_TOKEN) ?? []) {
    if (!isTokenAllowed(token, allowed)) {
      violations.push({
        kind: "ungrounded-number",
        detail: `Number "${token}" does not appear in any finding`,
      });
    }
  }

  // SPEC-0003 extension, scoped per sentence since SPEC-0005 (real coaching
  // insights exist now): a sentence with advice semantics must trace to a
  // coaching lesson via a shared numeric token — numbers are the gate's
  // tracing currency. With zero coaching insights the token set is empty, so
  // EVERY advice-flavored sentence fails (the model authored it, not the
  // data). BANNED_GENERIC_PHRASES are deliberately not re-scanned here — the
  // unconditional check above already produced their violation. A numberless
  // rephrase of a real lesson also falls back to the template — the
  // conservative cost ADR-0004 accepts.
  const adviceMarkers = [
    ...OBSERVATION_ADVICE_BLACKLIST,
    ...ADVICE_SENTENCE_MARKERS,
  ];
  const lessonTokens = coachingLessonTokens(request);
  const sentences = splitSentences(trimmed);
  for (const sentence of sentences) {
    const hit = findAdvicePhrase(sentence, adviceMarkers);
    if (hit === undefined) continue;
    const backed = (sentence.match(NUMBER_TOKEN) ?? []).some((token) =>
      isTokenAllowed(token, lessonTokens),
    );
    if (!backed) {
      violations.push({
        kind: "unbacked-advice",
        detail: `Advice sentence carries no number from a coaching lesson (matched "${hit}"): "${sentence}"`,
      });
    }
  }

  // «IMP is never evidence» (analysis-quality rule): the judge experiment
  // (eval/results/judge-comparison-2026-07-18.md) caught narratives weaving
  // IMP into causal claims («led to IMP -30») whose numbers all trace —
  // number-tracing cannot see causality. Scoped to IMP-mentioning sentences
  // only: coaching lessons carry legitimate mechanisms, so a blanket
  // connective ban would flag real §1/§3 phrasing.
  //
  // KEPT after SPEC-0051 removed the IMP insight (2026-08-12). The gate's job
  // changed rather than ended: no finding carries IMP now, so a narrative that
  // mentions it is a model inventing the number — which this catches only when
  // it is also made causal, and the ungrounded-number check catches otherwise.
  // Deleting a guard because its input went away is how the guard is missing
  // the day the input returns.
  for (const sentence of sentences) {
    if (!IMP_MENTION.test(sentence)) continue;
    const connective = findCausalConnective(sentence);
    if (connective !== undefined) {
      violations.push({
        kind: "causal-imp",
        detail: `IMP woven into a causal claim (connective "${connective}"): "${sentence}"`,
      });
    }
  }

  return { grounded: violations.length === 0, violations };
}

/**
 * SPEC-0018 D2: the deterministic acknowledgment that quotes the player's
 * story is the ONE narrative sentence the gate must not scan — the quoted
 * story's digits and phrases are the player's words, not the narrator's
 * claims. Strictly byte-exact: only the catalog-built sentence for THIS
 * request's story and locale is stripped, so any other text — including a
 * paraphrased acknowledgment or an echoed story number elsewhere — is
 * checked as always. The story's tokens are deliberately NEVER added to
 * `allowedNumberTokens` (the trap SPEC-0018 was reserved for).
 */
function stripStoryAcknowledgment(
  narrative: string,
  request: NarrativeRequest,
): string {
  const story = request.playerStory?.trim();
  if (story === undefined || story.length === 0) return narrative;
  const acknowledgment =
    analyzeMessages[request.locale ?? "en"].storyAcknowledgment(story);
  return narrative.startsWith(acknowledgment)
    ? narrative.slice(acknowledgment.length).trim()
    : narrative;
}

/**
 * Numeric tokens of COACHING lessons only — the whitelist an advice sentence
 * must intersect to count as phrased-from-a-lesson rather than authored.
 */
function coachingLessonTokens(request: NarrativeRequest): Set<string> {
  const tokens = new Set<string>();
  for (const insight of request.insights) {
    if (insight.kind !== "coaching" || insight.lesson === undefined) continue;
    const text = `${insight.lesson.why} ${insight.lesson.action}`;
    for (const token of text.match(NUMBER_TOKEN) ?? []) addToken(token, tokens);
  }
  return tokens;
}

/**
 * Number-aware sentence split: boundaries are ./!/? followed by whitespace,
 * so decimals ("5.2") and clocks ("10:00") never split mid-token.
 */
function splitSentences(narrative: string): string[] {
  return narrative
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/**
 * Every numeric token the narrative may legitimately contain: numbers written
 * in the findings' text, the metric values/benchmarks, and timestamps in both
 * raw-seconds and mm:ss form. Digit runs are stored too, so "at minute 10" is
 * grounded by "10:00" and "5" by a 5.2 benchmark (rounding is phrasing, not
 * authorship).
 */
function allowedNumberTokens(request: NarrativeRequest): Set<string> {
  const allowed = new Set<string>();
  const addText = (text: string): void => {
    for (const token of text.match(NUMBER_TOKEN) ?? [])
      addToken(token, allowed);
  };
  const addNumber = (value: number): void => {
    addToken(String(value), allowed);
    addToken(String(Math.round(value)), allowed);
  };

  if (request.focus !== undefined) {
    addText(request.focus.text);
    addNumber(request.focus.target);
  }
  for (const insight of request.insights) {
    addText(insight.title);
    addText(insight.evidence);
    if (insight.lesson !== undefined) {
      addText(insight.lesson.why);
      addText(insight.lesson.action);
    }
    if (insight.metric !== undefined) {
      addNumber(insight.metric.value);
      addNumber(insight.metric.benchmark);
    }
    for (const seconds of insight.timestamps) {
      addNumber(seconds);
      addText(formatMatchClock(seconds));
    }
  }
  return allowed;
}

/**
 * Store the token itself, plus decompositions that are phrasing rather than
 * authorship: clock tokens also allow their parts ("10:00" → "10"), decimal
 * tokens also allow their rounded form ("5.2" → "5"). Never the bare digit
 * runs of a decimal — "5.2" must not whitelist a free-standing "2".
 */
function addToken(token: string, into: Set<string>): void {
  into.add(normalize(token));
  if (token.includes(":")) {
    for (const run of token.match(/\d+/g) ?? []) into.add(normalize(run));
  } else if (/[.,]/.test(token)) {
    const value = Number(token.replace(",", "."));
    if (Number.isFinite(value)) into.add(String(Math.round(value)));
  }
}

/**
 * A narrative token is allowed whole; only clock-shaped tokens may fall back
 * to their digit runs (so "10:00" is grounded by a finding's "600s"/"10").
 */
function isTokenAllowed(token: string, allowed: Set<string>): boolean {
  if (allowed.has(normalize(token))) return true;
  if (!token.includes(":")) return false;
  const runs = token.match(/\d+/g) ?? [];
  return runs.length > 0 && runs.every((run) => allowed.has(normalize(run)));
}

/** Strip leading zeros so "07" and "7" compare equal ("0" stays "0"). */
function normalize(token: string): string {
  return token.replace(/^0+(?=\d)/, "");
}
