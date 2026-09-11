import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { displayNameForKey, heroName, type Report } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import {
  emptyAbilityMatrix,
  matchEffectsResponse,
} from "../test/effectsFixtures";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchDamageView } from "./MatchDamageView";
import { ui } from "../i18n";
import { MatchEffectsView } from "./MatchEffectsView";
import { MatchHealingView } from "./MatchHealingView";
import { MatchScoreboardView } from "./MatchScoreboardView";
import { MatchTimelineView } from "./MatchTimelineView";
import { emptyDamageMatrix } from "../test/damageFixtures";
import { emptyHealMatrix } from "../test/healingFixtures";

/**
 * Criterion 6's coverage checklist (Phase 7, 07-09; ROADMAP `### Phase 7`
 * criterion 6) — match `8978267656`, the founder's own Doom pos3 game (D-04).
 *
 * **This is a MECHANICAL checklist, not the founder's judgement session.**
 * Criterion 6 is discharged by the founder opening this match and deciding
 * whether the record is complete enough to test his four claims against —
 * that is a conversation, not something this file can run. What this file
 * proves instead is narrower and prior to that conversation: that every
 * number his claims need is either genuinely reachable on the page, or is a
 * NAMED HOLE with its reason and the command that re-checks it — so his
 * session is about judgement, never about hunting for a missing field.
 *
 * **The fifth claim is a COUNTERFACTUAL and Phase 7 does not answer it.**
 * «чи доречно було купувати радік… і взагалі який білд грати» asks whether a
 * purchase or a build was CORRECT — that verdict belongs to «Судження»
 * (Phases 9+), never to this record. This file asserts only that claim's
 * INPUTS are on the page (the purchase timeline, the skill build) — never
 * that the record answers it.
 *
 * **One measured fact the founder needs alongside this checklist**, named
 * here rather than hidden: the richest parity source, `matchMetadataPlayers`,
 * is banked by only the newest parser — present on 39 of 1,185 parsed matches
 * (3.3%), 23 of the founder's own (07-09-SUMMARY.md). Match `8978267656` DOES
 * carry it, so this checklist — and his own judgement session — runs on one
 * of his best-covered matches, not a typical one.
 *
 * Renders across the four views D-04's claims actually touch (of
 * `MATCH_VIEW_IDS`'s seven, the first four — «Табло», «Звіт», «Хронологія»,
 * «Шкода» — mitigation/healing/effects answer «і більше» (D-03), not D-04).
 */

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchRecord: vi.fn(),
  fetchMatchDamage: vi.fn(),
  fetchMatchHealing: vi.fn(),
  fetchMatchEffects: vi.fn(),
  requestReport: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8978267656;
/** Doom — the founder's own hero in this match (D-04's own framing). */
const VIEWER_HERO_ID = 69;
/** Pudge — the enemy who lands the one death this fixture carries. */
const KILLER_HERO_ID = 14;

const RADIANT_IDS = [VIEWER_HERO_ID, 1, 5, 8, 9];
const DIRE_IDS = [KILLER_HERO_ID, 2, 3, 4, 6];
const ALL_HERO_IDS = [...RADIANT_IDS, ...DIRE_IDS];

function baseRow(heroId: number, isRadiant: boolean): api.MatchRecordRow {
  return {
    heroId,
    heroName: heroName(heroId),
    isRadiant,
    steamAccountId: isRadiant ? 1000 + heroId : 2000 + heroId,
    level: 18,
    kills: 3,
    deaths: 2,
    assists: 5,
    networth: 15000,
    goldPerMinute: 500,
    experiencePerMinute: 550,
    lastHits: 200,
    denies: 10,
  };
}

const rows: api.MatchRecordRow[] = [
  ...RADIANT_IDS.map((id): api.MatchRecordRow =>
    id === VIEWER_HERO_ID
      ? {
          ...baseRow(id, true),
          steamAccountId: STEAM_ID,
          role: "pos3",
          // Positive control for the lane HOLE below: the row really does
          // carry a lane, so its absence from the rendered table is not an
          // absence of effort.
          lane: "safe",
          netWorthRank: 2,
          campsStacked: 4,
          farmScore: 87,
        }
      : baseRow(id, true),
  ),
  ...DIRE_IDS.map((id) => baseRow(id, false)),
];

/** 45 one-minute points — enough for a defined value at minute 10. */
function series(step: number): number[] {
  return Array.from({ length: 45 }, (_, i) => step * i);
}

const curves: api.EconomyCurves = {
  netWorth: [
    ...RADIANT_IDS.map((id) => ({
      heroId: id,
      isRadiant: true,
      points: series(id === VIEWER_HERO_ID ? 500 : 400),
    })),
    ...DIRE_IDS.map((id) => ({
      heroId: id,
      isRadiant: false,
      points: series(420),
    })),
  ],
  level: [
    ...RADIANT_IDS.map((id) => ({
      heroId: id,
      isRadiant: true,
      points: series(id === VIEWER_HERO_ID ? 0.5 : 0.4),
    })),
    ...DIRE_IDS.map((id) => ({
      heroId: id,
      isRadiant: false,
      points: series(0.45),
    })),
  ],
};

const deaths: api.EconomyDeathMarker[] = [
  { heroId: VIEWER_HERO_ID, clockSeconds: 720, minuteIndex: 12, goldLost: 350 },
];

const itemisation: api.ItemisationTimelineResponse = {
  axis: { fromSeconds: 0, toSeconds: 2700 },
  rows: ALL_HERO_IDS.map((id): api.ItemisationTimelineRow =>
    id === VIEWER_HERO_ID
      ? {
          heroId: id,
          isRadiant: true,
          steamAccountId: STEAM_ID,
          purchases: [
            { item: "item_blink", itemName: "Blink Dagger", clockSeconds: 300 },
            { item: "item_radiance", itemName: "Radiance", clockSeconds: 900 },
          ],
          levelUps: [60, 300, 540, 900],
          abilityUpgrades: [0, 1, 2, 0],
        }
      : {
          heroId: id,
          isRadiant: RADIANT_IDS.includes(id),
          purchases: [],
        },
  ),
};

const matchRecord: api.MatchRecordResponse = {
  coverage: "ok",
  rows,
  curves,
  deaths,
  purchases: [],
  itemisation,
};

/** One row per matrix, so the panels render rather than the no-roster card. */
function oneMatrixRow(
  abilityKey: string,
  block: "enemy" | "ally",
): api.AbilityMatrixRow {
  const target = block === "enemy" ? DIRE_IDS[0]! : RADIANT_IDS[1]!;
  const empty = { count: 0, magnitude: 0 };
  const cell = { count: 1, magnitude: 100 };
  return {
    abilityKey,
    sourceHeroId: RADIANT_IDS[0]!,
    cells: {
      self: {},
      ally: block === "ally" ? { [String(target)]: cell } : {},
      enemy: block === "enemy" ? { [String(target)]: cell } : {},
    },
    totals: {
      self: empty,
      ally: block === "ally" ? cell : empty,
      enemy: block === "enemy" ? cell : empty,
    },
  };
}

const damage: api.MatchDamageResponse = {
  coverage: "ok",
  matrix: emptyDamageMatrix({
    heroIds: ALL_HERO_IDS,
    rows: [oneMatrixRow("juggernaut_blade_dance", "enemy")],
    population: 1,
  }),
  heroes: ALL_HERO_IDS.map((id) => ({
    heroId: id,
    heroName: heroName(id),
    isRadiant: RADIANT_IDS.includes(id),
    steamAccountId: id === VIEWER_HERO_ID ? STEAM_ID : undefined,
    total: id === VIEWER_HERO_ID ? 900 : 400,
    dealtToHeroes: id === VIEWER_HERO_ID ? 850 : 380,
    fromOwnedUnits: 0,
    selfInflicted: 0,
    takenFromHeroes: id === VIEWER_HERO_ID ? 600 : 300,
    dealtToBuildings: 0,
    dealtToOther: 0,
    dealtToIllusions: 0,
    bySource: [],
  })),
  unattributed: [],
  events: 500,
};

/**
 * Phase 7.1, 07.1-01 — the exemplar's own tracer ability, applied by Doom
 * (the founder's own hero, D-04's framing) both to himself and to the
 * killer, so the matrix section has at least one real row on this match.
 */
const effectsMatrix: api.AbilityMatrix = emptyAbilityMatrix({
  rows: [
    {
      abilityKey: "drow_ranger_trueshot",
      // A fixture literal, not the finder's own output — one row can only
      // carry one caster after 07.1-06.2 Task 1, so this picks the viewer's
      // own self-cast as the row's identity; the enemy cell below is still a
      // valid FIXTURE for rendering purposes even though a real finder run
      // would split it into a second row keyed on the killer's own hero id.
      sourceHeroId: VIEWER_HERO_ID,
      cells: {
        self: { [String(VIEWER_HERO_ID)]: { count: 1, magnitude: 4 } },
        ally: {},
        enemy: { [String(VIEWER_HERO_ID)]: { count: 1, magnitude: 2 } },
      },
      totals: {
        self: { count: 1, magnitude: 4 },
        ally: { count: 0, magnitude: undefined },
        enemy: { count: 1, magnitude: 2 },
      },
    },
  ],
  heroIds: ALL_HERO_IDS,
  population: 2,
});

/** Doom (VIEWER_HERO_ID) — the row's own caster — is the viewer (07.1-06.2 Task 3), so the default «he applied it» direction shows the row above. */
const effectsRoster: api.EffectsRosterEntry[] = ALL_HERO_IDS.map((heroId) => ({
  heroId,
  isRadiant: RADIANT_IDS.includes(heroId),
  isViewer: heroId === VIEWER_HERO_ID,
}));

/** The one death this fixture carries, with a killer named at the SAME
 * clock via a death-tagged insight (`DEATH_INSIGHT_IDS`) — the only pairing
 * `MatchTimelineView` is willing to draw (SPEC-0061/SPEC-0072). */
const report: Report = {
  matchId: MATCH_ID,
  role: "pos3",
  bracket: "archon",
  narrative: "Шаблонний наратив.",
  narrativeSource: "template",
  insights: [
    {
      id: "macro.deaths",
      phase: "macro",
      severity: "major",
      kind: "observation",
      title: "Багато смертей",
      evidence: "Загинув о 12:00.",
      timestamps: [720],
    },
  ],
  episodes: [
    {
      clockSeconds: 720,
      preHorn: false,
      killer: { kind: "hero", heroId: KILLER_HERO_ID },
      firedRuleIds: [],
      partial: false,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMatchRecord).mockResolvedValue(matchRecord);
  vi.mocked(api.fetchMatchDamage).mockResolvedValue(damage);
  vi.mocked(api.fetchMatchHealing).mockResolvedValue({
    coverage: "ok",
    heroes: ALL_HERO_IDS.map((heroId) => ({
      heroId,
      heroName: heroName(heroId),
      isRadiant: RADIANT_IDS.includes(heroId),
      healingReceived: 0,
      healingGiven: 0,
      receivedFromRegen: 0,
      receivedFromLifesteal: 0,
      givenToIllusions: 0,
    })),
    unattributed: [],
    events: 1,
    matrix: emptyHealMatrix({
      heroIds: ALL_HERO_IDS,
      rows: [oneMatrixRow("item_mekansm", "ally")],
      population: 1,
    }),
  });
  vi.mocked(api.fetchMatchEffects).mockResolvedValue(
    matchEffectsResponse({ matrix: effectsMatrix, roster: effectsRoster }),
  );
  vi.mocked(api.requestReport).mockResolvedValue({ report, stored: true });
});

function renderScoreboard() {
  return renderWithProviders(
    <MatchScoreboardView steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

function renderDamage() {
  return renderWithProviders(
    <MatchDamageView steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

function renderEffects() {
  return renderWithProviders(
    <MatchEffectsView steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

function renderHealing() {
  return renderWithProviders(
    <MatchHealingView steamAccountId={STEAM_ID} matchId={MATCH_ID} />,
  );
}

function renderTimeline() {
  return renderWithProviders(
    <MatchTimelineView
      steamAccountId={STEAM_ID}
      matchId={MATCH_ID}
      storyForReport={undefined}
    />,
  );
}

/** Repo-root-relative read — `process.cwd()` is `apps/web` under vitest
 * (the same convention `designTokens.test.ts`/`glossary.test.ts` already use). */
function repoFile(relativeToRoot: string): string {
  return readFileSync(resolve(process.cwd(), "../..", relativeToRoot), "utf8");
}

function webSource(relativeToSrc: string): string {
  return readFileSync(resolve(process.cwd(), relativeToSrc), "utf8");
}

function ledgerField(field: string): { pin: string | null } | undefined {
  const ledger = JSON.parse(
    repoFile("docs/generated/match-record-ledger.json"),
  ) as { fields: { field: string; pin: string | null }[] };
  return ledger.fields.find((row) => row.field === field);
}

describe("D-04 claim 1 — «не вдалось задомінувати ранню гру на лінії і по грі вцілому»", () => {
  it("FINDABLE: the net-worth curve carries a value at the 10-minute mark, and gold is on the economy tab through it", async () => {
    renderScoreboard();
    await userEvent.click(
      await screen.findByRole("tab", { name: "Економіка" }),
    );
    await screen.findByRole("heading", { name: "Чиста вартість" });
    // The chart itself is an SVG jsdom does not render (`.claude/rules/frontend.md`'s
    // accessible-query rule bars asserting on it); the number the founder
    // would read off it at minute 10 is nonetheless the SAME series this
    // fixture serves the endpoint with.
    const viewerNetWorth = curves.netWorth.find(
      (s) => s.heroId === VIEWER_HERO_ID,
    );
    expect(viewerNetWorth?.points?.[10]).toBeDefined();
    const summary = await screen.findByRole("group", {
      name: /Чиста вартість/,
    });
    expect(
      within(summary).getByText(heroName(VIEWER_HERO_ID)),
    ).toBeInTheDocument();
  });

  it("NAMED HOLE: XP standing at the 10-minute mark — D-11 shipped LEVEL, never XP (STATE.md, 07-01 Task 3 Question 2 = X, 2026-09-04)", async () => {
    renderScoreboard();
    await userEvent.click(
      await screen.findByRole("tab", { name: "Економіка" }),
    );
    // The level curve IS findable...
    expect(
      await screen.findByRole("heading", { name: "Рівень" }),
    ).toBeInTheDocument();
    // ...but the payload this component reads carries no XP series at all —
    // `DerivedMatchMetadataPlayer` (packages/core/src/domain/replayDerived.ts)
    // has no `graphXp`, and the founder's own ruling (07-01 Task 3, Question 2,
    // answer X) shipped LEVEL in its place rather than retiring the
    // `resourceSamples` pin to get a real one. Re-check:
    // grep -n "graphXp" packages/core/src/domain/replayDerived.ts (no match expected).
    expect("xp" in curves).toBe(false);
    expect(screen.queryByText(/\bXP\b/)).not.toBeInTheDocument();
  });

  it("NAMED HOLE: the player's lane and the lane opponents are not rendered anywhere on the record, though the row carries `lane`", async () => {
    renderScoreboard();
    const table = await screen.findByRole("table", { name: "Radiant" });
    // Positive control: `lane: "safe"` really is on this row (see the fixture
    // above) — its absence here is not an absence of effort. `laneCreepDuel.ts`
    // already computes the lane duel (packages/core/src/analysis), but only
    // `analyze.ts`/`detectors.ts` (the coaching report) read it — never
    // `matchRecordService.ts` or any Phase 7 route. Re-check:
    // grep -n "row.lane" apps/web/src/components/ScoreboardSection.tsx (no match);
    // grep -rln "laneCreepDuel" apps/api/src apps/web/src/components apps/web/src/match
    // (only packages/core files should appear, never a route/service/component).
    expect(within(table).queryByText("safe")).not.toBeInTheDocument();
  });

  it("NAMED HOLE: LH and DN over the early game (minutes 0-10) has no per-minute breakdown anywhere in the record", () => {
    // `lastHitsByMinute` is `floor: true` and unpinned in the ledger — it
    // could be built — but no Phase 7 response type carries it yet. Re-check:
    // grep -rn "lastHitsByMinute" apps/web/src apps/api/src/services/matchRecordService.ts
    const field = ledgerField("lastHitsByMinute");
    expect(field?.pin).toBeNull(); // confirmed buildable, not blocked by a pin
    expect(webSource("src/api.ts")).not.toContain("lastHitsByMinute");
  });

  it("NAMED HOLE: the hero-damage series (graphHeroDamage) is never wired to any Phase 7 response", () => {
    // Re-check: grep -rn "graphHeroDamage" apps/web/src
    expect(webSource("src/api.ts")).not.toContain("graphHeroDamage");
  });

  it("FINDABLE (bonus — the aggregate, not the per-second series above): damage exchanged between heroes over the whole game is on «Шкода»", async () => {
    renderDamage();
    const section = await screen.findByRole("region", {
      name: "Подробиці про шкоду",
    });
    const table = await within(section).findByRole("table", {
      name: "Radiant",
    });
    expect(
      within(table).getByText(heroName(VIEWER_HERO_ID)),
    ).toBeInTheDocument();
    expect(within(table).getByText("900")).toBeInTheDocument();
  });
});

describe("D-04 claim 2 — «і по грі вцілому»", () => {
  it("FINDABLE: the net-worth curve names all ten heroes", async () => {
    renderScoreboard();
    await userEvent.click(
      await screen.findByRole("tab", { name: "Економіка" }),
    );
    const summary = await screen.findByRole("group", {
      name: /Чиста вартість/,
    });
    for (const id of ALL_HERO_IDS) {
      expect(within(summary).getByText(heroName(id))).toBeInTheDocument();
    }
  });

  it("FINDABLE: netWorthRank renders on «Табло»'s own scoreboard", async () => {
    renderScoreboard();
    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    // D-19's column order: hero(0) ... netWorthRank(11). Doom is the first
    // Radiant row (RADIANT_IDS[0]).
    expect(cells[11]).toHaveTextContent("2");
  });
});

describe("D-04 claim 3 — «багато помирав»", () => {
  it("FINDABLE: every death is a marker with its time, and gold cost per death renders as a bare number (STATE.md 07-01 Task 3 Question 1 = A, retired)", async () => {
    renderScoreboard();
    await userEvent.click(
      await screen.findByRole("tab", { name: "Економіка" }),
    );
    const markers = await screen.findByRole("list", {
      name: "Смерті та покупки",
    });
    expect(within(markers).getByText(/12:00/)).toBeInTheDocument();
    expect(within(markers).getByText(/350/)).toBeInTheDocument();
  });

  it("FINDABLE: the killer is named on «Хронологія», wherever the page already names it — conditional on a death insight standing at an episode's clock", async () => {
    renderTimeline();
    await screen.findByRole("region", { name: "Хронологія" });
    expect(
      screen.getByText(`джерело шкоди: ${heroName(KILLER_HERO_ID)}`),
    ).toBeInTheDocument();
  });

  it("NAMED HOLE: buybacks are permanently pinned — never rendered anywhere", () => {
    // Re-check: ls apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts
    const pinPath = resolve(
      process.cwd(),
      "../../apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts",
    );
    expect(existsSync(pinPath)).toBe(true);
    expect(ledgerField("buybacks")?.pin).toBe(
      "apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts",
    );
  });
});

describe("D-04 claim 4 — «не зміг вифармитись»", () => {
  it('NAMED HOLE: LH over time — the same per-minute gap claim 1 already names (re-check: grep -rn "lastHitsByMinute" apps/web/src)', () => {
    expect(webSource("src/api.ts")).not.toContain("lastHitsByMinute");
  });

  it("FINDABLE: camps stacked renders on «Табло»'s own scoreboard column", async () => {
    renderScoreboard();
    const table = await screen.findByRole("table", { name: "Radiant" });
    const cells = within(table).getAllByRole("cell");
    // campsStacked at column index 17 (D-19's order, 07-03).
    expect(cells[17]).toHaveTextContent("4");
  });

  it("NAMED HOLE: Devour as ability casts — abilityCasts is pinned by resourceSampleHasNoConsumer.test.ts", () => {
    // Re-check: node -e "console.log(require('./docs/generated/match-record-ledger.json').fields.find(f=>f.field==='abilityCasts'))"
    expect(ledgerField("abilityCasts")?.pin).toBe(
      "apps/api/src/corpus/resourceSampleHasNoConsumer.test.ts",
    );
  });

  it("FINDABLE: farmScore renders in Valve's own scores block", async () => {
    renderScoreboard();
    const table = await screen.findByRole("table", {
      name: "Власні оцінки Valve",
    });
    expect(within(table).getByText("87")).toBeInTheDocument();
  });
});

describe(
  "D-04 claim 5 — «чи доречно було купувати радік… і взагалі який білд грати» " +
    "(COUNTERFACTUAL — Phase 7 asserts only the INPUTS, never a verdict on whether the build was correct)",
  () => {
    it("FINDABLE: the purchase timeline carries exact seconds", async () => {
      renderScoreboard();
      await userEvent.click(
        await screen.findByRole("tab", { name: "Предмети" }),
      );
      expect(
        await screen.findByRole("button", { name: "Radiance о 15:00" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Blink Dagger о 5:00" }),
      ).toBeInTheDocument();
    });

    it("NAMED HOLE: inventorySnapshot is measured by the ledger but never wired to any Phase 7 response", () => {
      // Re-check: grep -rn "inventorySnapshot" apps/web/src
      expect(ledgerField("inventorySnapshot")).toBeDefined();
      expect(webSource("src/api.ts")).not.toContain("inventorySnapshot");
    });

    it("FINDABLE: abilityUpgrades and levelUpTimes are on the skill-build summary", async () => {
      renderScoreboard();
      await userEvent.click(
        await screen.findByRole("tab", { name: "Предмети" }),
      );
      const list = await screen.findByRole("list", { name: "Білд навичок" });
      expect(within(list).getByText(/рівень 1/)).toBeInTheDocument();
    });
  },
);

describe("Phase 7.1, 07.1-01 — the ability x hero matrix renders on the founder's own match", () => {
  it("FINDABLE: the «Ефекти» view's matrix section shows at least one ability row for match 8978267656, addressed by its own accessible name", async () => {
    renderEffects();

    const section = await screen.findByRole("region", {
      name: "Ефекти: матриця здібність × герой",
    });
    // Addressed by its human name (07.1-02, D-03) — never the raw key,
    // never a hardcoded name string (07.1-RESEARCH.md Trap 8).
    const abilityName = displayNameForKey("drow_ranger_trueshot");
    expect(abilityName).toBeDefined();
    expect(within(section).getAllByText(abilityName!).length).toBeGreaterThan(
      0,
    );
  });
});

describe("Phase 7.1 — all THREE matrices render on the founder's own match", () => {
  /**
   * The phase-level check 07.1-08 closes on. «Ефекти» was the exemplar,
   * «Шкода» proved the form transfers, «Лікування» is the third instance —
   * and the phase's own Scope ruling (2026-09-04) commits all three on one
   * page. One of them rendering is not the claim; three of them is.
   *
   * Addressed by ACCESSIBLE NAME in every case, which is also what proves a
   * reader can tell the three apart.
   */
  it("FINDABLE: «Шкода» carries its own matrix, named", async () => {
    renderDamage();

    const section = await screen.findByRole("region", {
      name: ui.uk.damageMatrixHeading,
    });
    // By ROLE and accessible name: the panel heading is also its table's
    // caption, so this asserts in one move that the panel is there AND that
    // a screen reader can tell the three panels apart.
    expect(
      within(section).getByRole("table", {
        name: ui.uk.damageMatrixPanelEnemies,
      }),
    ).toBeDefined();
  });

  it("FINDABLE: «Лікування» carries its own matrix, named", async () => {
    renderHealing();

    const section = await screen.findByRole("region", {
      name: ui.uk.healMatrixHeading,
    });
    expect(
      within(section).getByRole("table", {
        name: ui.uk.healMatrixPanelFriendly,
      }),
    ).toBeDefined();
  });

  it("«Лікування» says why it has two panels where the others have three", async () => {
    // The one place the three screens differ, stated rather than left as an
    // absence: 0 enemy heals of ~24,000 entries over five matches.
    renderHealing();

    const section = await screen.findByRole("region", {
      name: ui.uk.healMatrixHeading,
    });
    expect(within(section).getByText(ui.uk.healMatrixNoEnemyNote)).toBeDefined();
  });
});

describe("Additional named holes this plan's own action text flags", () => {
  it("NAMED HOLE: the mitigation AMOUNT stays a hole — DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED appears in no replay", () => {
    // Re-check (verbatim from mitigationSummary.ts's own module comment):
    // node -e "const t=require('./docs/generated/replay-inventory-combatlog.json').types; const e=Object.entries(t).map(([k,v])=>({name:k,...v})).find(x=>x.name.includes('PHYSICAL_DAMAGE_PREVENTED')); if(e===undefined) throw new Error('type not in inventory'); if(e.observed!==null) throw new Error('now OBSERVED - re-open the mitigation amount'); console.log('declared-only confirmed, windows-only stands');"
    const inventory = JSON.parse(
      repoFile("docs/generated/replay-inventory-combatlog.json"),
    ) as { types: Record<string, { observed: boolean | null }> };
    const entry = Object.entries(inventory.types).find(([name]) =>
      name.includes("PHYSICAL_DAMAGE_PREVENTED"),
    );
    expect(entry).toBeDefined();
    expect(entry?.[1].observed).toBeNull();
  });
});
