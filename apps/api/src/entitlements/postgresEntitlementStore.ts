import { eq } from "drizzle-orm";

import type { createDb } from "../db";
import { captureEntitlements } from "../db/schema";
import type {
  CaptureEntitlement,
  CapturePlan,
  EntitlementStore,
} from "./entitlementStore";

/** Postgres adapter for the capture entitlements (SPEC-0036 §a). */
export function createPostgresEntitlementStore(
  db: ReturnType<typeof createDb>,
  now: () => number = () => Date.now(),
): EntitlementStore {
  // `plan` is text in the schema and a closed union here. The route validates
  // it with zod on the way in, so a row can only hold a member of the set —
  // the cast records that boundary rather than widening the domain type.
  const toDomain = (
    row: typeof captureEntitlements.$inferSelect,
  ): CaptureEntitlement => ({ ...row, plan: row.plan as CapturePlan });

  return {
    async list() {
      const rows = await db.select().from(captureEntitlements);
      return rows.map(toDomain);
    },

    async get(steamAccountId) {
      const rows = await db
        .select()
        .from(captureEntitlements)
        .where(eq(captureEntitlements.steamAccountId, steamAccountId))
        .limit(1);
      return rows[0] === undefined ? undefined : toDomain(rows[0]);
    },

    async upsert(grant) {
      const stamp = new Date(now());
      const rows = await db
        .insert(captureEntitlements)
        .values({ ...grant, grantedAt: stamp, updatedAt: stamp })
        .onConflictDoUpdate({
          target: captureEntitlements.steamAccountId,
          // `grantedAt` and `lastDrainedAt` are deliberately absent: a renewal
          // must not rewrite when the relationship started, nor forget where
          // the drain had got to and send the account back to the head of the
          // queue every renewal.
          set: {
            plan: grant.plan,
            activeUntil: grant.activeUntil,
            updatedAt: stamp,
          },
        })
        .returning();
      return toDomain(rows[0]!);
    },

    async remove(steamAccountId) {
      const rows = await db
        .delete(captureEntitlements)
        .where(eq(captureEntitlements.steamAccountId, steamAccountId))
        .returning({ steamAccountId: captureEntitlements.steamAccountId });
      return rows.length > 0;
    },

    async markDrained(steamAccountId, at) {
      await db
        .update(captureEntitlements)
        .set({ lastDrainedAt: at })
        .where(eq(captureEntitlements.steamAccountId, steamAccountId));
    },
  };
}
