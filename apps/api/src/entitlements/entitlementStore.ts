/**
 * Who we have promised playback capture to (SPEC-0036 §a). Rights, never
 * calls: nothing in this module can reach a vendor, and the routes that edit
 * these rows are wired without a `CorpusContextFactory` so that stays true by
 * construction rather than by discipline.
 */

/**
 * Closed set. `pro`/`team` are the paying tiers of GO-TO-MARKET §4; `comp` is
 * complimentary — the founder's own account and testers — so payment status is
 * stated honestly instead of faked. `free` is deliberately ABSENT: the founder
 * deferred the Free-tier capture question (D-2), and no row means no capture,
 * so the deferral promises nobody anything.
 */
export const CAPTURE_PLANS = ["pro", "team", "comp"] as const;

export type CapturePlan = (typeof CAPTURE_PLANS)[number];

/** The plans that are paying, and therefore drained first (§c.3). */
export const PAYING_PLANS: readonly CapturePlan[] = ["pro", "team"];

export const isPayingPlan = (plan: CapturePlan): boolean =>
  PAYING_PLANS.includes(plan);

export interface CaptureEntitlement {
  steamAccountId: number;
  plan: CapturePlan;
  activeUntil: Date;
  grantedAt: Date;
  updatedAt: Date;
  /** Null = never drained. Sorts first — see `drainOrder`. */
  lastDrainedAt: Date | null;
}

export interface EntitlementGrant {
  steamAccountId: number;
  plan: CapturePlan;
  activeUntil: Date;
}

export interface EntitlementStore {
  /** Every row, expired ones included — an expired row is history. */
  list(): Promise<CaptureEntitlement[]>;
  get(steamAccountId: number): Promise<CaptureEntitlement | undefined>;
  /**
   * Insert or renew. A renewal keeps `grantedAt` and never re-checks capacity
   * — the account is already counted, and refusing to renew someone we are
   * already serving would be the wrong end to say no at.
   */
  upsert(grant: EntitlementGrant): Promise<CaptureEntitlement>;
  /** True when a row was actually removed; false is a 404, not an error. */
  remove(steamAccountId: number): Promise<boolean>;
  /** Stamps the drain's visit, which is what orders the next one. */
  markDrained(steamAccountId: number, at: Date): Promise<void>;
}

/** Entitled ⇔ the row has not expired. Nothing else grants capture. */
export const isEntitled = (
  entitlement: CaptureEntitlement,
  nowMs: number,
): boolean => entitlement.activeUntil.getTime() > nowMs;

/**
 * The drain order (SPEC-0036 §c.3), as a pure function so it can be asserted
 * without a database — an acceptance criterion asks for determinism, and the
 * ordering is the part of the drain most likely to rot silently.
 *
 * Paying plans first; within a band least-recently-drained first, and
 * never-drained first of all — so a budget stop mid-list cannot starve the
 * same tail account every single day. Steam id breaks ties, purely so the
 * order is total.
 */
export function drainOrder(
  entitlements: CaptureEntitlement[],
  nowMs: number,
): CaptureEntitlement[] {
  const band = (entitlement: CaptureEntitlement): number =>
    isPayingPlan(entitlement.plan) ? 0 : 1;
  // Never drained sorts before every real timestamp — a new subscriber must
  // not queue behind everyone else on their first day.
  const drainedAt = (entitlement: CaptureEntitlement): number =>
    entitlement.lastDrainedAt?.getTime() ?? -Infinity;

  return entitlements
    .filter((entitlement) => isEntitled(entitlement, nowMs))
    .sort(
      (a, b) =>
        band(a) - band(b) ||
        drainedAt(a) - drainedAt(b) ||
        a.steamAccountId - b.steamAccountId,
    );
}

/** In-memory adapter — tests and dev without Postgres. */
export function createMemoryEntitlementStore(
  seed: CaptureEntitlement[] = [],
): EntitlementStore {
  const rows = new Map<number, CaptureEntitlement>(
    seed.map((row) => [row.steamAccountId, row]),
  );

  return {
    list() {
      return Promise.resolve([...rows.values()]);
    },

    get(steamAccountId) {
      return Promise.resolve(rows.get(steamAccountId));
    },

    upsert(grant) {
      const now = new Date();
      const existing = rows.get(grant.steamAccountId);
      const row: CaptureEntitlement = {
        ...grant,
        grantedAt: existing?.grantedAt ?? now,
        updatedAt: now,
        lastDrainedAt: existing?.lastDrainedAt ?? null,
      };
      rows.set(grant.steamAccountId, row);
      return Promise.resolve(row);
    },

    remove(steamAccountId) {
      return Promise.resolve(rows.delete(steamAccountId));
    },

    markDrained(steamAccountId, at) {
      const existing = rows.get(steamAccountId);
      if (existing !== undefined) {
        rows.set(steamAccountId, { ...existing, lastDrainedAt: at });
      }
      return Promise.resolve();
    },
  };
}
