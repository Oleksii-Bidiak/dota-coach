import { accountCohort } from "../corpus/ingest";
import { PLAYBACK_WINDOW_DAYS } from "../corpus/playbackCapture";
import type { PlaybackStore } from "../corpus/playbackStore";
import {
  isEntitled,
  type CaptureEntitlement,
  type CapturePlan,
  type EntitlementStore,
} from "../entitlements/entitlementStore";

/**
 * "How much of your recent play do we actually have the deep data for"
 * (SPEC-0036 §e) — the same number for the subscriber and for the operator,
 * computed in one place so the two surfaces can never disagree.
 *
 * The response SHAPE is the product contract; `corpus_labels` and friends may
 * be reorganised underneath it without breaking anyone.
 */

export interface CaptureCoverage {
  inWindow: number;
  captured: number;
  /** Whole percent, 0–100. */
  pct: number;
}

/** Nothing ingested in the window — a percentage here would be a lie. */
export interface NoCoverageData {
  status: "no-data";
}

export type CoverageResult = CaptureCoverage | NoCoverageData;

export interface AccountCoverage {
  windowDays: number;
  entitled: boolean;
  plan?: CapturePlan;
  activeUntil?: string;
  inWindow?: number;
  captured?: number;
  pct?: number;
  status?: "no-data";
}

/** The window edge in epoch SECONDS, which is what match payloads carry. */
export const coverageWindowStart = (nowMs: number): number =>
  Math.floor(nowMs / 1000) - PLAYBACK_WINDOW_DAYS * 24 * 60 * 60;

/**
 * 0/0 is `no-data`, never 100%. A subscriber who has played nothing recently
 * must not be told their coverage is perfect — that is the one wrong answer
 * that would look like the right one.
 */
export function coverageOf(counts: {
  inWindow: number;
  captured: number;
}): CoverageResult {
  if (counts.inWindow === 0) return { status: "no-data" };
  return {
    ...counts,
    pct: Math.round((counts.captured / counts.inWindow) * 100),
  };
}

export async function accountCoverage(
  deps: { playback: PlaybackStore; entitlements: EntitlementStore },
  steamAccountId: number,
  nowMs: number,
): Promise<AccountCoverage> {
  const entitlement = await deps.entitlements.get(steamAccountId);
  const counts = await deps.playback.coverage(
    accountCohort(steamAccountId),
    coverageWindowStart(nowMs),
  );
  return {
    windowDays: PLAYBACK_WINDOW_DAYS,
    ...entitlementFields(entitlement, nowMs),
    ...coverageOf(counts),
  };
}

/**
 * An expired row reports `entitled: false` but keeps naming the plan and its
 * end date — "your Pro ran out on the 3rd" is the useful answer, and silence
 * would read as "you never had one".
 */
function entitlementFields(
  entitlement: CaptureEntitlement | undefined,
  nowMs: number,
): Pick<AccountCoverage, "entitled" | "plan" | "activeUntil"> {
  if (entitlement === undefined) return { entitled: false };
  return {
    entitled: isEntitled(entitlement, nowMs),
    plan: entitlement.plan,
    activeUntil: entitlement.activeUntil.toISOString(),
  };
}
