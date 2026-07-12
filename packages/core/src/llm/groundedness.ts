import {
  findAdvicePhrase,
  OBSERVATION_ADVICE_BLACKLIST,
} from "../analysis/lessonGate";
import { formatMatchClock } from "../analysis/phases";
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
];

export interface GroundednessViolation {
  kind:
    | "empty"
    | "too-long"
    | "ungrounded-number"
    | "banned-phrase"
    | "unbacked-advice";
  detail: string;
}

export interface GroundednessResult {
  grounded: boolean;
  violations: GroundednessViolation[];
}

/** Numeric tokens incl. clocks/decimals: "58", "91%", "12:34", "5.2". */
const NUMBER_TOKEN = /\d+(?:[.,:]\d+)*/g;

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
  const trimmed = narrative.trim();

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

  // SPEC-0003 extension: advice semantics must trace to a coaching insight.
  // With zero coaching insights in the findings, ANY advice-flavored sentence
  // is authored by the model, not phrased from data → template fallback.
  // BANNED_GENERIC_PHRASES are deliberately not re-scanned here — the
  // unconditional check above already produced their violation.
  // TODO(SPEC-0005): this check is report-wide — one coaching insight
  // anywhere disables it for the whole narrative. Before real coaching
  // insights ship, scope it per sentence: an advice sentence must trace to
  // the SPECIFIC lesson that backs it, not merely coexist with one.
  if (!request.insights.some((i) => i.kind === "coaching")) {
    const adviceMarkers = [
      ...OBSERVATION_ADVICE_BLACKLIST,
      ...ADVICE_SENTENCE_MARKERS,
    ];
    for (const sentence of splitSentences(trimmed)) {
      const hit = findAdvicePhrase(sentence, adviceMarkers);
      if (hit !== undefined) {
        violations.push({
          kind: "unbacked-advice",
          detail: `Advice sentence has no coaching insight to trace to (matched "${hit}"): "${sentence}"`,
        });
      }
    }
  }

  return { grounded: violations.length === 0, violations };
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
