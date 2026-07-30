import type {
  BuybackEvent,
  CsEvent,
  ItemPurchase,
  MatchPlayback,
  PlayerPlayback,
  PositionSample,
  RuneEvent,
} from "@dotacoach/core";
import { z } from "zod";

import { DotaClientError } from "../errors";

/**
 * The edge where a stored `match_playback.raw` payload (SPEC-0026) becomes
 * the core playback vocabulary (SPEC-0027). Shape measured 2026-07-30 over
 * all nine golden captures (90 players): nullable fields below are the ones
 * real payloads actually null.
 */

const positionEventSchema = z.object({
  time: z.number(),
  x: z.number(),
  y: z.number(),
});

const csEventSchema = z.object({
  time: z.number(),
  attacker: z.number(),
  npcId: z.number(),
  gold: z.number().nullish(),
  xp: z.number().nullish(),
  positionX: z.number().nullish(),
  positionY: z.number().nullish(),
  isCreep: z.boolean(),
  isNeutral: z.boolean(),
  isAncient: z.boolean(),
  mapLocation: z.string(),
});

const buyBackEventSchema = z.object({
  time: z.number(),
  deathTimeRemaining: z.number(),
  cost: z.number(),
});

const runeEventSchema = z.object({
  time: z.number(),
  rune: z.string(),
  action: z.string(),
  positionX: z.number(),
  positionY: z.number(),
});

const purchaseEventSchema = z.object({
  time: z.number(),
  itemId: z.number(),
});

const playbackPlayerSchema = z.object({
  steamAccountId: z.number(),
  heroId: z.number(),
  isRadiant: z.boolean(),
  /** Null when this player's playback is past the window or unparsed. */
  playbackData: z
    .object({
      playerUpdatePositionEvents: z.array(positionEventSchema),
      csEvents: z.array(csEventSchema),
      buyBackEvents: z.array(buyBackEventSchema),
      runeEvents: z.array(runeEventSchema),
      purchaseEvents: z.array(purchaseEventSchema),
    })
    .nullish(),
});

export const stratzPlaybackSchema = z.object({
  id: z.number(),
  durationSeconds: z.number(),
  players: z.array(playbackPlayerSchema).min(1),
});

/** Every consumer wants time order and the vendor's is unverified — sort once, here. */
function byTime<T extends { timeSeconds: number }>(events: T[]): T[] {
  return [...events].sort((a, b) => a.timeSeconds - b.timeSeconds);
}

function mapPlayer(raw: z.infer<typeof playbackPlayerSchema>): PlayerPlayback {
  const player: PlayerPlayback = {
    steamAccountId: raw.steamAccountId,
    heroId: raw.heroId,
    isRadiant: raw.isRadiant,
  };
  const data = raw.playbackData;
  if (data == null) return player;

  player.positions = byTime(
    data.playerUpdatePositionEvents.map((e): PositionSample => ({
      timeSeconds: e.time,
      x: e.x,
      y: e.y,
    })),
  );
  player.csEvents = byTime(
    data.csEvents.map((e): CsEvent => ({
      timeSeconds: e.time,
      npcId: e.npcId,
      attacker: e.attacker,
      gold: e.gold ?? undefined,
      xp: e.xp ?? undefined,
      x: e.positionX ?? undefined,
      y: e.positionY ?? undefined,
      isCreep: e.isCreep,
      isNeutral: e.isNeutral,
      isAncient: e.isAncient,
      mapLocation: e.mapLocation,
    })),
  );
  player.runeEvents = byTime(
    data.runeEvents.map((e): RuneEvent => ({
      timeSeconds: e.time,
      rune: e.rune,
      action: e.action,
      x: e.positionX,
      y: e.positionY,
    })),
  );
  player.buybackEvents = byTime(
    data.buyBackEvents.map((e): BuybackEvent => ({
      timeSeconds: e.time,
      deathTimeRemainingSeconds: e.deathTimeRemaining,
      cost: e.cost,
    })),
  );
  player.itemPurchases = byTime(
    data.purchaseEvents.map((e): ItemPurchase => ({
      timeSeconds: e.time,
      itemId: e.itemId,
    })),
  );
  return player;
}

/** Maps a raw playback payload (as cached in `match_playback`) to the core type. */
export function mapStratzPlayback(raw: unknown): MatchPlayback {
  const parsed = stratzPlaybackSchema.safeParse(raw);
  if (!parsed.success) {
    throw new DotaClientError(
      "VENDOR_ERROR",
      `STRATZ playback payload has an unexpected shape: ${parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  const match = parsed.data;
  return {
    matchId: match.id,
    durationSeconds: match.durationSeconds,
    players: match.players.map(mapPlayer),
  };
}
