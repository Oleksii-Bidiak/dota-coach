import { describe, expect, it } from "vitest";

import type { DerivedHeroDeath } from "../domain/replayDerived";
import { nonHeroDeath, type DetectorContext } from "./detectors";
import { OBSERVATION_ADVICE_BLACKLIST } from "./lessonGate";
import { findNonHeroDeaths, MAX_NON_HERO_DEATHS } from "./nonHeroDeaths";

const VIEWER_HERO = 26;

const death = (over: Partial<DerivedHeroDeath> = {}): DerivedHeroDeath => ({
  timeSeconds: 840,
  clockSeconds: 840,
  victimHeroId: VIEWER_HERO,
  killerKind: "dominated-neutral",
  killerTeam: 2,
  killerUnit: "npc_dota_neutral_mud_golem",
  killerHeroId: 58,
  ...over,
});

describe("findNonHeroDeaths", () => {
  it("finds the measured case: a hero killed by a dominated neutral", () => {
    // The match this spec was written from — a team-2 mud golem, which is
    // Enchantress's. `DeathEvent.killerHeroId` is ABSENT for it, so the report
    // says nothing at all today.
    expect(findNonHeroDeaths([death()], VIEWER_HERO)).toEqual([
      {
        timeSeconds: 840,
        kind: "dominated-neutral",
        unit: "npc_dota_neutral_mud_golem",
        ownerHeroId: 58,
      },
    ]);
  });

  it("stays silent for every kind the killer-kind repair can produce", () => {
    // The claim this pins is the one the 2026-08-08 wave rests on: repairing
    // 53 banked `other` killers into `lane-creep` and `tower` cannot change a
    // single report. Asserting it here is better than reading it off the
    // coaching-rate, which moves for unrelated reasons (the corpus grows) and
    // therefore cannot prove a silence.
    for (const killerKind of ["lane-creep", "tower", "other"] as const) {
      expect(
        findNonHeroDeaths([death({ killerKind })], VIEWER_HERO),
        `${killerKind} reached the report`,
      ).toEqual([]);
    }
  });

  it("says nothing for a match with no parse", () => {
    // `undefined` is "this match has no stream", and it must not be reported
    // as "nobody died to a neutral" — 90.7% of the corpus has no parse.
    expect(findNonHeroDeaths(undefined, VIEWER_HERO)).toEqual([]);
  });

  it("ignores a death that was somebody else's", () => {
    expect(
      findNonHeroDeaths([death({ victimHeroId: 8 })], VIEWER_HERO),
    ).toEqual([]);
  });

  it("ignores the killers a player already understands", () => {
    // A hero kill is the existing finding's job; a tower or a lane creep is a
    // death nobody needs explained. Reporting them would be the banal filler
    // the analysis rules call a defect.
    for (const kind of ["hero", "lane-creep", "tower", "other"] as const) {
      expect(
        findNonHeroDeaths([death({ killerKind: kind })], VIEWER_HERO),
      ).toEqual([]);
    }
  });

  it("keeps a wild neutral but claims no owner for it", () => {
    // Absence is the claim: a wild neutral belongs to nobody, and reporting
    // hero 0 would be the fabricated attribution the creep stream refuses.
    const found = findNonHeroDeaths(
      [
        death({
          killerKind: "wild-neutral",
          killerTeam: 4,
          killerUnit: "npc_dota_neutral_black_dragon",
          killerHeroId: undefined,
        }),
      ],
      VIEWER_HERO,
    );
    expect(found[0]?.kind).toBe("wild-neutral");
    expect(found[0]).not.toHaveProperty("ownerHeroId");
  });

  it("reports whole-game, not laning only", () => {
    // Measured (SPEC-0041 Q3): restricting to the laning phase costs more than
    // half the reach — 19 parsed matches against 40.
    const found = findNonHeroDeaths(
      [death({ timeSeconds: 2400 })],
      VIEWER_HERO,
    );
    expect(found).toHaveLength(1);
  });

  it("caps the output so a bad game is a lesson and not a list", () => {
    const many = [900, 1500, 2100, 2700].map((t) => death({ timeSeconds: t }));
    const found = findNonHeroDeaths(many, VIEWER_HERO);
    expect(found).toHaveLength(MAX_NON_HERO_DEATHS);
    // Oldest first: the earliest one is the one the player can still change.
    expect(found[0]?.timeSeconds).toBe(900);
  });
});

describe("the nonHeroDeath detector", () => {
  const ctx = (deaths: ReturnType<typeof findNonHeroDeaths>) =>
    ({
      durationSeconds: 2400,
      bracket: "legend",
      role: "pos5",
      teamKills: 20,
      nonHeroDeaths: deaths,
    }) as unknown as DetectorContext;

  const player = { heroId: VIEWER_HERO } as never;

  it("stays silent when nothing qualified", () => {
    expect(nonHeroDeath(player, ctx([]))).toBeUndefined();
  });

  it("names the unit and the owner, in both locales", () => {
    for (const locale of ["en", "uk"] as const) {
      const finding = nonHeroDeath(player, {
        ...ctx(findNonHeroDeaths([death()], VIEWER_HERO)),
        locale,
      });
      const insight = finding?.insight;
      expect(insight?.kind).toBe("observation");
      expect(insight?.evidence).toContain("npc_dota_neutral_mud_golem");
      // The unit key is shown verbatim — it is what a player can search for,
      // and inventing a display name would be the unverified table ADR-0015
      // bans.
      expect(insight?.evidence).toContain("14:00");
      expect(insight?.timestamps).toEqual([840]);
      // An observation may not carry advice, in either language.
      for (const banned of OBSERVATION_ADVICE_BLACKLIST) {
        expect(insight?.evidence.toLowerCase()).not.toContain(banned);
      }
    }
  });
});
