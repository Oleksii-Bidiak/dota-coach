import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { HeroSelectRail, type HeroSelectRailEntry } from "./HeroSelectRail";

/** Five Radiant, five Dire — matching the founder's own reference screen shape. */
const RADIANT_IDS = [1, 2, 3, 4, 5];
const DIRE_IDS = [6, 7, 8, 9, 10];

function entries(): readonly HeroSelectRailEntry[] {
  return [...RADIANT_IDS, ...DIRE_IDS].map((heroId) => ({
    heroId,
    name: `Hero ${heroId}`,
    isRadiant: RADIANT_IDS.includes(heroId),
  }));
}

describe("HeroSelectRail (07.1-06.2 Task 3)", () => {
  it("renders all ten options, exactly one reporting itself selected, grouped under the two team headings", () => {
    render(
      <HeroSelectRail
        name="hero-select"
        label="Selected hero"
        radiantHeading="Radiant"
        direHeading="Dire"
        entries={entries()}
        selectedHeroId={3}
        onSelect={vi.fn()}
      />,
    );

    const options = screen.getAllByRole("radio");
    expect(options).toHaveLength(10);
    const checked = options.filter(
      (option) => (option as HTMLInputElement).checked,
    );
    expect(checked).toHaveLength(1);
    expect(checked[0]).toHaveAccessibleName("Hero 3");

    const radiantGroup = screen.getByRole("group", { name: "Radiant" });
    const direGroup = screen.getByRole("group", { name: "Dire" });
    expect(within(radiantGroup).getAllByRole("radio")).toHaveLength(5);
    expect(within(direGroup).getAllByRole("radio")).toHaveLength(5);
  });

  it("calls onSelect exactly once with the newly chosen hero's id", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <HeroSelectRail
        name="hero-select"
        label="Selected hero"
        radiantHeading="Radiant"
        direHeading="Dire"
        entries={entries()}
        selectedHeroId={3}
        onSelect={onSelect}
      />,
    );

    await user.click(screen.getByRole("radio", { name: "Hero 7" }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(7);
  });

  it("is a real fieldset/legend with a keyboard-reachable input per option, each named after its hero", () => {
    render(
      <HeroSelectRail
        name="hero-select"
        label="Selected hero"
        radiantHeading="Radiant"
        direHeading="Dire"
        entries={entries()}
        selectedHeroId={1}
        onSelect={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("group", { name: "Selected hero" }),
    ).toBeInTheDocument();
    for (const heroId of [...RADIANT_IDS, ...DIRE_IDS]) {
      const option = screen.getByRole("radio", { name: `Hero ${heroId}` });
      expect(option.tagName).toBe("INPUT");
      expect(option).not.toHaveAttribute("disabled");
    }
  });
});

describe("HeroSelectRail — the row orientation (07.1-06.6)", () => {
  it("offers the same ten options, in the same two teams, whichever way it runs", () => {
    // The founder's D form moves this selector from a 280px sidebar to a strip
    // above the table — that is 280px handed back to the matrix, and it must
    // cost nothing a reader can hear.
    function shape(orientation: "column" | "row") {
      const view = render(
        <HeroSelectRail
          name="hero-select"
          label="Selected hero"
          radiantHeading="Radiant"
          direHeading="Dire"
          entries={entries()}
          selectedHeroId={3}
          onSelect={vi.fn()}
          orientation={orientation}
        />,
      );
      const result = {
        radiant: within(screen.getByRole("group", { name: "Radiant" }))
          .getAllByRole("radio")
          .map((radio) => radio.getAttribute("value")),
        dire: within(screen.getByRole("group", { name: "Dire" }))
          .getAllByRole("radio")
          .map((radio) => radio.getAttribute("value")),
        checked: screen
          .getAllByRole("radio")
          .filter((radio) => (radio as HTMLInputElement).checked)
          .map((radio) => radio.getAttribute("value")),
      };
      view.unmount();
      return result;
    }
    expect(shape("row")).toEqual(shape("column"));
  });
});
describe("HeroSelectRail — the compact lens (07.1-06.7, founder 2026-09-10)", () => {
  function renderCompact(onSelect = vi.fn()) {
    render(
      <HeroSelectRail
        name="hero-select"
        label="Лінза"
        radiantHeading="Сяйво"
        direHeading="Пітьма"
        density="compact"
        entries={entries().map((entry) => ({
          ...entry,
          portrait: <img alt="" src={`h${entry.heroId}.png`} />,
        }))}
        selectedHeroId={3}
        onSelect={onSelect}
      />,
    );
    return onSelect;
  }

  it("keeps every hero addressable by NAME even though no name is painted", () => {
    renderCompact();

    // The approved canvas draws ten portraits and nothing else. The names do
    // not disappear — they stay the options' accessible names, which is what
    // a screen reader hears and what a test may address them by. Losing them
    // would be trading a reader's whole access for three lines of height.
    const options = screen.getAllByRole("radio");
    expect(options).toHaveLength(10);
    for (const heroId of [...RADIANT_IDS, ...DIRE_IDS]) {
      expect(
        screen.getByRole("radio", { name: `Hero ${heroId}` }),
      ).toBeInTheDocument();
    }
    expect(
      options.filter((option) => (option as HTMLInputElement).checked),
    ).toHaveLength(1);
  });

  it("keeps the two teams as named groups, and the rail's own label, without painting either", () => {
    renderCompact();

    const radiant = screen.getByRole("group", { name: "Сяйво" });
    const dire = screen.getByRole("group", { name: "Пітьма" });
    expect(within(radiant).getAllByRole("radio")).toHaveLength(5);
    expect(within(dire).getAllByRole("radio")).toHaveLength(5);
    // The rail's own name is the one word that IS painted — «Лінза» is what
    // tells a reader what the row of portraits is for.
    expect(screen.getAllByText("Лінза").length).toBeGreaterThan(0);
  });

  it("still selects by click, so the portrait is a real control and not a picture of one", async () => {
    const onSelect = renderCompact();

    await userEvent.click(screen.getByRole("radio", { name: "Hero 8" }));

    expect(onSelect).toHaveBeenCalledWith(8);
  });
});
