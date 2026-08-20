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
  /**
   * The asking account's side when they played this match (SPEC-0077) — the
   * layer itself stays viewer-neutral by construction, but the door knows who
   * is asking, and the owner's page needs a side to sign fight outcomes.
   * Absent for a non-participant.
   */
  viewerIsRadiant?: boolean;
}

export async function buildTeamLayer(
  deps: { cache: Pick<VendorCache, "getMatch"> },
  matchId: number,
  viewerSteamAccountId?: number,
): Promise<TeamLayerResult> {
  const raw = await deps.cache.getMatch(matchId);
  if (raw === undefined || raw === null) return { coverage: "no-match" };
  const match = mapStratzMatch(raw);
  const viewer = match.players.find(
    (player) => player.steamAccountId === viewerSteamAccountId,
  );
  return {
    coverage: "ok",
    teamLayer: composeRoomTeamLayer(match),
    ...(viewer !== undefined ? { viewerIsRadiant: viewer.isRadiant } : {}),
  };
}
