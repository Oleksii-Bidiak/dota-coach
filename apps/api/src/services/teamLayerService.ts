import { composeRoomTeamLayer, type RoomTeamLayer } from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";

import type { VendorCache } from "../cache/vendorCache";

/**
 * The team layer for a match page (SPEC-0075 Phase 2, the founder's
 * 2026-08-18 direction: «командний розбір у всіх розборах»). The SAME
 * composer the room's guest view uses — one team layer, two homes — read
 * cache-only: a viewer on the match page has a report, and a report cached
 * the match. A miss is a coverage answer, never a fetch.
 */

export interface TeamLayerResult {
  coverage: "ok" | "no-match";
  teamLayer?: RoomTeamLayer;
}

export async function buildTeamLayer(
  deps: { cache: Pick<VendorCache, "getMatch"> },
  matchId: number,
): Promise<TeamLayerResult> {
  const raw = await deps.cache.getMatch(matchId);
  if (raw === undefined || raw === null) return { coverage: "no-match" };
  return {
    coverage: "ok",
    teamLayer: composeRoomTeamLayer(mapStratzMatch(raw)),
  };
}
