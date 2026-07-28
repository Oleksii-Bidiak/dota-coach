import { and, desc, eq, gte, sql } from "drizzle-orm";

import type { createDb } from "../db";
import { vendorCallCounters } from "../db/schema";

/**
 * Hard daily budget for vendor API calls. Free tiers can silently roll into
 * paid ones (OpenDota does), and quota overruns are invisible until the bill —
 * so every outgoing vendor call goes through `consume`, which throws once the
 * day's cap is reached. Counters are per UTC day and reset at midnight UTC.
 */
export interface VendorCallBudget {
  /**
   * Registers one call. Rejects with {@link BudgetExhaustedError} when the
   * day's budget is already spent — the call must NOT be made.
   */
  consume(vendor: string): Promise<void>;
  /**
   * Calls already spent today (UTC). A bulk job sizes its run from this so it
   * can leave headroom for interactive traffic (SPEC-0004).
   */
  used(vendor: string): Promise<number>;
  /**
   * Usage for the last `days` UTC calendar days, newest first — reporting only
   * (`corpus:stats`, the operator console). One row per (vendor, day), so a
   * seven-day window with two vendors returns up to fourteen rows.
   */
  usage(days: number): Promise<DailyCallUsage[]>;
}

export interface DailyCallUsage {
  vendor: string;
  /** UTC calendar day, e.g. "2026-07-14". */
  day: string;
  calls: number;
}

export class BudgetExhaustedError extends Error {
  constructor(vendor: string, budget: number) {
    super(
      `Daily ${vendor} call budget exhausted (${budget}/${budget}) — resets at midnight UTC. Raise the cap via env only if the vendor plan allows it.`,
    );
    this.name = "BudgetExhaustedError";
  }
}

const utcDay = (now: number): string =>
  new Date(now).toISOString().slice(0, 10);

/** A UTC day in milliseconds — the usage window is measured in days, not rows. */
const DAY_MS = 24 * 60 * 60 * 1000;

/** In-memory adapter — dev without Postgres and tests. */
export function createMemoryCallBudget(
  dailyBudget: number,
  now: () => number = () => Date.now(),
): VendorCallBudget {
  const counters = new Map<string, number>();
  return {
    consume(vendor) {
      const key = `${vendor}:${utcDay(now())}`;
      const used = counters.get(key) ?? 0;
      if (used >= dailyBudget) {
        return Promise.reject(new BudgetExhaustedError(vendor, dailyBudget));
      }
      counters.set(key, used + 1);
      return Promise.resolve();
    },
    used(vendor) {
      return Promise.resolve(counters.get(`${vendor}:${utcDay(now())}`) ?? 0);
    },
    usage(days) {
      const rows = [...counters.entries()]
        .map(([key, calls]) => {
          const [vendor, day] = key.split(":");
          return { vendor: vendor!, day: day!, calls };
        })
        .sort((a, b) => b.day.localeCompare(a.day));
      // DISTINCT days, then take the window. Slicing the row list directly —
      // the original — counted a day once per vendor, so two vendors halved
      // the window without saying so.
      const cutoff = utcDay(now() - days * DAY_MS);
      return Promise.resolve(rows.filter((row) => row.day >= cutoff));
    },
  };
}

/** Postgres adapter — one atomic upsert-increment per vendor call. */
export function createPostgresCallBudget(
  db: ReturnType<typeof createDb>,
  dailyBudget: number,
  now: () => number = () => Date.now(),
): VendorCallBudget {
  return {
    async consume(vendor) {
      const rows = await db
        .insert(vendorCallCounters)
        .values({ vendor, day: utcDay(now()), calls: 1 })
        .onConflictDoUpdate({
          target: [vendorCallCounters.vendor, vendorCallCounters.day],
          set: { calls: sql`${vendorCallCounters.calls} + 1` },
        })
        .returning({ calls: vendorCallCounters.calls });
      if ((rows[0]?.calls ?? 0) > dailyBudget) {
        throw new BudgetExhaustedError(vendor, dailyBudget);
      }
    },

    async used(vendor) {
      const rows = await db
        .select({ calls: vendorCallCounters.calls })
        .from(vendorCallCounters)
        .where(
          and(
            eq(vendorCallCounters.vendor, vendor),
            eq(vendorCallCounters.day, utcDay(now())),
          ),
        );
      return rows[0]?.calls ?? 0;
    },

    async usage(days) {
      // Filtered by DAY, not by row count. `LIMIT days` was the original and
      // it was wrong: rows are per (vendor, day), so two vendors turned a
      // 7-day window into three and a half days — quietly, and in the
      // direction that under-reports spend.
      return db
        .select()
        .from(vendorCallCounters)
        .where(gte(vendorCallCounters.day, utcDay(now() - days * DAY_MS)))
        .orderBy(desc(vendorCallCounters.day));
    },
  };
}

/**
 * Wraps a fetch implementation so every outgoing call (including retries)
 * consumes budget first. Wire this into the dota-client transport.
 */
export function createBudgetedFetch(
  fetchImpl: typeof fetch,
  budget: VendorCallBudget,
  vendor: string,
): typeof fetch {
  const budgeted = async (
    input: Parameters<typeof fetch>[0],
    init?: Parameters<typeof fetch>[1],
  ): Promise<Response> => {
    await budget.consume(vendor);
    return fetchImpl(input, init);
  };
  return budgeted as typeof fetch;
}
