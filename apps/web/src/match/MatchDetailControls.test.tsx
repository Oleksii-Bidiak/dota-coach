import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { EffectsRosterEntry } from "../api";
import { LocaleProvider, ui } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { MatchDetailControls } from "./MatchDetailControls";
import { LENS_VIEW_IDS, MatchLensProvider } from "./MatchLensContext";
import {
  MatchWindowProvider,
  WINDOWED_VIEW_IDS,
} from "./MatchWindowContext";
import type { MatchViewId } from "../routing";

/**
 * The band that stays on screen (founder ruling 2026-09-11) — the lens, the
 * window and the unit, above all three detail views.
 *
 * It had no test of its own until 07.1-07 Task 5 gave it a `view` prop, and
 * the two things that prop decides are exactly the two a reader notices
 * first: what the unit toggle CALLS itself, and whether a window handle is
 * there at all. Both were previously modelled only indirectly — the effects
 * wording through `EffectMatrixSection.test.tsx`, the slider gate through a
 * synthetic harness in `MatchWindowContext.test.tsx` that reimplements the
 * conditional rather than reading this component's own.
 */

const ROSTER: EffectsRosterEntry[] = [
  { heroId: 1, isRadiant: true, isViewer: true },
  { heroId: 6, isRadiant: false, isViewer: false },
];

function render(view: MatchViewId) {
  return renderWithProviders(
    <LocaleProvider>
      <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 100 }}>
        <MatchLensProvider defaultHeroId={1}>
          <MatchDetailControls roster={ROSTER} view={view} />
        </MatchLensProvider>
      </MatchWindowProvider>
    </LocaleProvider>,
  );
}

describe("MatchDetailControls — the pinned band (07.1-06.7, 07.1-07)", () => {
  describe("the unit toggle names the unit of the view underneath it", () => {
    it("speaks in seconds on «Ефекти»", () => {
      render("effects");

      expect(
        screen.getByRole("radio", { name: ui.uk.abilityMatrixModeDuration }),
      ).toBeDefined();
      expect(
        screen.getByRole("radio", { name: ui.uk.abilityMatrixModeCount }),
      ).toBeDefined();
    });

    it("speaks in healing on «Лікування»", () => {
      render("healing");

      expect(
        screen.getByRole("radio", { name: ui.uk.healMatrixModeMagnitude }),
      ).toBeDefined();
      expect(
        screen.getByRole("radio", { name: ui.uk.healMatrixModeCount }),
      ).toBeDefined();
    });

    it("speaks in damage on «Шкода»", () => {
      // A band reading «Секунди» above a table of damage is the one thing a
      // reader is guaranteed to notice. The STATE stays single — one control
      // for every panel on every view, which is what D-02 asks; only the
      // words follow the view.
      render("damage");

      expect(
        screen.getByRole("radio", { name: ui.uk.damageMatrixModeMagnitude }),
      ).toBeDefined();
      expect(
        screen.getByRole("radio", { name: ui.uk.damageMatrixModeCount }),
      ).toBeDefined();
      expect(
        screen.queryByRole("radio", { name: ui.uk.abilityMatrixModeDuration }),
      ).toBeNull();
    });
  });

  describe("the window handle appears only where it answers for something", () => {
    // Driven by the two CONSTANTS rather than by a hand-written list, so a
    // detail view added later is covered without anyone remembering to add
    // it here. It is not tautological: the constants say what SHOULD happen
    // and this exercises the component to find out what does.
    //
    // Today all three detail views are windowed, so all three assert
    // presence. The absence branch is what 07.1-07 fixed — `WINDOWED_VIEW_IDS`
    // had stopped gating anything when 07.1-06.7 moved the slider into this
    // band, and «Лікування» drew a handle that changed no number on the page
    // until 07.1-08 gave it one. The branch survives here for the next view
    // that arrives unwindowed.
    it.each([...LENS_VIEW_IDS])(
      "offers the handle on %s exactly when that view answers for a window",
      (view) => {
        render(view);

        const handle = screen.queryByRole("group", {
          name: ui.uk.matchWindowGroupLabel,
        });
        if (WINDOWED_VIEW_IDS.includes(view)) {
          expect(handle).not.toBeNull();
        } else {
          expect(handle).toBeNull();
        }
      },
    );
  });

  it("renders nothing at all when the response carried no roster", () => {
    // A lens over nobody is not a degraded control, it is a control that lies
    // about having something to pick.
    renderWithProviders(
      <LocaleProvider>
        <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 100 }}>
          <MatchLensProvider defaultHeroId={undefined}>
            <MatchDetailControls roster={[]} view="damage" />
          </MatchLensProvider>
        </MatchWindowProvider>
      </LocaleProvider>,
    );

    expect(screen.queryAllByRole("radio")).toEqual([]);
  });
});
