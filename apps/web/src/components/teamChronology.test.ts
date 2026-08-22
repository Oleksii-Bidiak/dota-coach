import {
  composeRoomTeamLayer,
  SWING_NOISE_FLOOR_GOLD,
  type Match,
  type PlayerPerformance,
} from "@dotacoach/core";
import { describe, expect, it } from "vitest";

import { fightTone } from "./teamChronology";

/**
 * Tone by OUTCOME (SPEC-0077): colour is severity, never team — asserted at
 * the module level because a colour class is not an accessible query.
 */
describe("fightTone", () => {
  it("signs the swing for the viewer's side beyond the noise floor", () => {
    const beyond = SWING_NOISE_FLOOR_GOLD + 1;
    expect(fightTone(beyond, true)).toBe("positive");
    expect(fightTone(beyond, false)).toBe("attention");
    expect(fightTone(-beyond, true)).toBe("attention");
    expect(fightTone(-beyond, false)).toBe("positive");
  });

  it("stays neutral at or inside the noise floor", () => {
    expect(fightTone(SWING_NOISE_FLOOR_GOLD, true)).toBe("neutral");
    expect(fightTone(-SWING_NOISE_FLOOR_GOLD, false)).toBe("neutral");
    expect(fightTone(0, true)).toBe("neutral");
  });

  it("stays neutral with no viewer to sign for or no measured swing", () => {
    expect(fightTone(5_000, undefined)).toBe("neutral");
    expect(fightTone(undefined, true)).toBe("neutral");
  });
});

/**
 * `composeRoomTeamLayer` regression: pins `TeamChronology`'s data path — the
 * ONE component the founder praised (ROADMAP SC4) — against the two
 * `deathEvents` shapes measured this phase (`01.2-02-PLAN.md`).
 *
 * A `Match` is built directly (not through `mapStratzMatch`, which is
 * server-side-only per `.claude/rules/dota-data.md` and must never be
 * imported by `apps/web`) with the POST-MAPPING `deathEvents` each shape
 * produces today:
 *
 * - **Player A (the closing shape, FIXED by Plan 01)**: raw deaths: 2, four
 *   entries, two self-attributed — `mapStratzMatch`'s `deathEvents()` guard
 *   drops the self-attributed pair because doing so makes the length agree
 *   exactly with `deaths`. The fixture below is that guard's OWN output for
 *   this exact shape (mirrors `map.test.ts`'s "drops two self-attributed
 *   entries" case, heroId 86).
 * - **Player B (the non-closing shape, REFUSED by Plan 02)**: raw deaths: 5,
 *   forty-two entries, twenty-five self-attributed (heroId 34, the Tinker
 *   shape). `pnpm probe:death-events` measured only 34/19,840 (0.171%)
 *   player-slots in this population corpus-wide — under the usefulness
 *   ceiling but below the pre-registered 100-slot necessity floor
 *   (`docs/specs/0081-death-events-shape.md` § Results) — so the length arm
 *   was NOT shipped. The self-attribution arm does not touch this array
 *   either (removing 25 entries would leave 17, not the 5 `deaths` scalar,
 *   so it does not close). The array survives UNCHANGED, self-attributed
 *   entries included — this is the KNOWN, MEASURED, REFUSED residual of the
 *   "12:11 Tinker — від Tinker" defect (`docs/BACKLOG.md` head row 8 ⓑ), and
 *   this test pins that gap deliberately rather than asserting it away
 *   (`.claude/rules/frontend.md`: "pin today's behaviour, including its
 *   gaps"). A future length-arm SHIP (a fresh `pnpm probe:death-events` run
 *   clearing all three of 0081's clauses) is exactly what would turn this
 *   assertion red — that is the intended tripwire.
 */
describe("composeRoomTeamLayer — the deathEvents shapes measured this phase (REPORT-06)", () => {
  const basePlayer = (
    overrides: Partial<PlayerPerformance> &
      Pick<
        PlayerPerformance,
        "steamAccountId" | "heroId" | "isRadiant" | "deaths"
      >,
  ): PlayerPerformance => ({
    won: overrides.isRadiant,
    kills: 0,
    assists: 0,
    goldPerMinute: 0,
    experiencePerMinute: 0,
    lastHits: 0,
    denies: 0,
    ...overrides,
  });

  const playerA = basePlayer({
    steamAccountId: 111,
    heroId: 86,
    isRadiant: true,
    deaths: 2,
    // The self-attribution arm's own output for this shape (map.test.ts:
    // "drops two self-attributed entries when doing so closes the gap").
    deathEvents: [
      { timeSeconds: 400, killerHeroId: 21 },
      { timeSeconds: 1200, killerHeroId: 21 },
    ],
  });

  const playerB = basePlayer({
    steamAccountId: 222,
    heroId: 34,
    isRadiant: false,
    deaths: 5,
    // Untouched by either arm — 25 self-attributed entries (killerHeroId ===
    // victimHeroId === 34) survive alongside 17 legitimately-attributed ones,
    // sorted ascending, exactly as `deathEvents()` leaves a non-closing array.
    deathEvents: [
      ...Array.from({ length: 25 }, (_, i) => ({
        timeSeconds: i * 10 + 1,
        killerHeroId: 34,
      })),
      ...Array.from({ length: 17 }, (_, i) => ({
        timeSeconds: i * 10 + 2,
        killerHeroId: 5,
      })),
    ].sort((a, b) => a.timeSeconds - b.timeSeconds),
  });

  const match: Match = {
    matchId: 8_901_170_402,
    didRadiantWin: true,
    durationSeconds: 2400,
    startDateTime: 1_751_500_000,
    players: [playerA, playerB],
  };

  const layer = composeRoomTeamLayer(match);

  it("the FIXED (closing) shape: no composed death for this player self-attributes, and the count matches `deaths`", () => {
    const deathsOfA = layer.deaths.filter((d) => d.victimHeroId === 86);
    expect(deathsOfA).toHaveLength(playerA.deaths);
    expect(deathsOfA.some((d) => d.killerHeroId === 86)).toBe(false);
  });

  it("the REFUSED (non-closing) shape: self-attributed deaths still survive — the measured, refused residual of SPEC-0081", () => {
    const deathsOfB = layer.deaths.filter((d) => d.victimHeroId === 34);
    // The array survives whole (42 entries) — it was neither dropped (the
    // length arm was refused) nor trimmed (it does not close).
    expect(deathsOfB).toHaveLength(42);
    const selfAttributed = deathsOfB.filter((d) => d.killerHeroId === 34);
    expect(selfAttributed).toHaveLength(25);
    // This is deliberately NOT asserted away: `deathsOfB.length` (42) does
    // NOT equal `playerB.deaths` (5) — the array survived, but it is still
    // wrong. Pinning the count mismatch is the honest statement of the gap.
    expect(deathsOfB.length).not.toBe(playerB.deaths);
  });

  it("deathsCoverage stays 'full' — both players carry a deathEvents array, whichever shape it is", () => {
    expect(layer.deathsCoverage).toBe("full");
  });
});
