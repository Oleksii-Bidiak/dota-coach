import { heroName } from "@dotacoach/core";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AbilityMatrixRow } from "../api";
import { ui } from "../i18n";
import { AbilityMatrixCards } from "./AbilityMatrixCards";
import type { AbilityMatrixLabels } from "./AbilityMatrixTable";

/** Juggernaut, Lich, Pudge — the same trio the section's own tests use. */
const HERO_IDS = [8, 31, 14];

/**
 * The real Ukrainian strings, wired exactly as `EffectMatrixSection` wires
 * them. A hand-invented label set would let the phone and the desktop drift
 * apart in a test that could never notice.
 */
const LABELS: AbilityMatrixLabels = {
  ability: ui.uk.abilityMatrixAbilityColumnLabel,
  total: ui.uk.abilityMatrixTotalColumnLabel,
  self: ui.uk.abilityMatrixSelfHeading,
  ally: ui.uk.abilityMatrixAllyHeading,
  enemy: ui.uk.abilityMatrixEnemyHeading,
  lensEmpty: (name) =>
    ui.uk.abilityMatrixLensEmpty(name, ui.uk.abilityMatrixDirectionAsCaster),
  heroName,
  seconds: ui.uk.abilityMatrixDurationValue,
  count: ui.uk.abilityMatrixCountValue,
  durationUnit: ui.uk.abilityMatrixDurationUnit,
  countUnit: ui.uk.abilityMatrixCountUnit,
  expandLabel: ui.uk.abilityMatrixExpandLabel,
  breakdownLabel: ui.uk.abilityMatrixBreakdownLabel,
  sharePercent: ui.uk.abilityMatrixSharePercentValue,
  casterLabel: ui.uk.abilityMatrixCasterLabel,
  tableName: ui.uk.abilityMatrixTableName,
};

function row(
  abilityKey: string,
  sourceHeroId: number,
  enemy: Record<string, { count: number; totalSeconds?: number }>,
): AbilityMatrixRow {
  const count = Object.values(enemy).reduce((sum, c) => sum + c.count, 0);
  const totalSeconds = Object.values(enemy).reduce(
    (sum, c) => sum + (c.totalSeconds ?? 0),
    0,
  );
  return {
    abilityKey,
    sourceHeroId,
    cells: { self: {}, ally: {}, enemy },
    totals: {
      self: { count: 0, totalSeconds: undefined },
      ally: { count: 0, totalSeconds: undefined },
      enemy: { count, totalSeconds },
    },
  };
}

function renderCards(
  rows: readonly AbilityMatrixRow[],
  heroId = 14,
  direction: "as-caster" | "as-bearer" = "as-caster",
) {
  return render(
    <AbilityMatrixCards
      rows={rows}
      heroIds={HERO_IDS}
      labels={LABELS}
      mode="duration"
      lens={{ heroId, direction }}
    />,
  );
}

/**
 * One card per breakdown list, named for its own (ability, caster) pair.
 * Counting <li> would count the bearer rows nested inside each card too —
 * the breakdown names are the accessible handle on the CARDS themselves.
 */
function cardNames(): string[] {
  return screen
    .getAllByRole("list")
    .map((list) => list.getAttribute("aria-label") ?? "")
    .filter((name) => name !== ui.uk.abilityMatrixTableName);
}

describe("AbilityMatrixCards — the phone's shape (07.1-06.6, founder ruling 2026-09-06)", () => {
  it("renders one card per row of the same lens, in the same order the table would", () => {
    // Twelve columns do not fit 358px and no CSS class changes that
    // (measured 2026-09-06: pinning the ability column still leaves 136px,
    // under two of the ten hero columns). The cards are the same rows in the
    // same order — a different shape, never a different dataset.
    renderCards([
      row("doom_bringer_doom", 14, { "8": { count: 1, totalSeconds: 4 } }),
      row("item_blade_mail", 14, { "31": { count: 1, totalSeconds: 12 } }),
    ]);

    // Blade Mail (12s) outranks Doom (4s), exactly as the lens orders them.
    expect(cardNames()).toEqual([
      ui.uk.abilityMatrixBreakdownLabel("Blade Mail", heroName(14)),
      ui.uk.abilityMatrixBreakdownLabel("Doom", heroName(14)),
    ]);
  });

  it("names the source on every card — two cards can carry the SAME item from different heroes and the portrait is what tells them apart", () => {
    // Founder, 2026-09-06: «здібностей багато, предмети можуть бути
    // однаковими у декількох персонажів, то ж все одно треба буде якось
    // показувати, хто є джерелом, це база». This is that sentence as a test.
    // Two rows can only share an ability in the AS-BEARER direction: the
    // as-caster lens fixes the caster, so it can never produce the
    // collision. Hero 8 is the bearer of both.
    renderCards(
      [
        row("item_blade_mail", 14, { "8": { count: 1, totalSeconds: 12 } }),
        row("item_blade_mail", 31, { "8": { count: 1, totalSeconds: 6 } }),
      ],
      8,
      "as-bearer",
    );

    // Both rows render — the row identity is the (ability, caster) pair.
    expect(cardNames()).toEqual([
      ui.uk.abilityMatrixBreakdownLabel("Blade Mail", heroName(14)),
      ui.uk.abilityMatrixBreakdownLabel("Blade Mail", heroName(31)),
    ]);

    // ...and each names its own source, which is the only thing separating
    // two cards whose ability name and icon are identical.
    expect(
      screen.getByRole("img", {
        name: ui.uk.abilityMatrixCasterLabel(heroName(14)),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: ui.uk.abilityMatrixCasterLabel(heroName(31)),
      }),
    ).toBeInTheDocument();
  });

  it("keeps the percentage audible while not painting it — 358px does not hold four fields, but a reader loses nothing", () => {
    renderCards([
      row("doom_bringer_doom", 14, {
        "8": { count: 1, totalSeconds: 12 },
        "31": { count: 1, totalSeconds: 4 },
      }),
    ]);

    const breakdown = screen.getByRole("list", {
      name: ui.uk.abilityMatrixBreakdownLabel("Doom", heroName(14)),
    });
    expect(
      within(breakdown).getByText(ui.uk.abilityMatrixSharePercentValue(0.75)),
    ).toBeInTheDocument();
    expect(
      within(breakdown).getByText(ui.uk.abilityMatrixDurationValue(12)),
    ).toBeInTheDocument();
  });

  it("says the same thing as the table when the lens is empty, rather than an empty list", () => {
    renderCards([], 8);

    expect(
      screen.getByText(
        ui.uk.abilityMatrixLensEmpty(
          heroName(8),
          ui.uk.abilityMatrixDirectionAsCaster,
        ),
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
