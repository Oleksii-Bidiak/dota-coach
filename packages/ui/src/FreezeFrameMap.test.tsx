import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FreezeFrameMap, toSvgPoint, type FrameDot } from "./FreezeFrameMap";

const dot = (
  overrides: Partial<FrameDot> & { id: FrameDot["id"] },
): FrameDot => ({
  label: `hero ${overrides.id}`,
  side: "ally",
  x: 0.5,
  y: 0.5,
  ...overrides,
});

describe("toSvgPoint", () => {
  it("flips y: Dota's north (y=1) is the TOP of the SVG (cy=0)", () => {
    expect(toSvgPoint(0, 0)).toEqual({ cx: 0, cy: 100 });
    expect(toSvgPoint(1, 1)).toEqual({ cx: 100, cy: 0 });
    expect(toSvgPoint(0.25, 0.75)).toEqual({ cx: 25, cy: 25 });
  });
});

describe("FreezeFrameMap", () => {
  it("names the map and every dot for a screen reader", () => {
    render(
      <FreezeFrameMap
        label="Map at 3:15"
        dots={[
          dot({ id: 1, label: "Ogre Magi (you)", side: "self" }),
          dot({
            id: 2,
            label: "Mirana (enemy, killer)",
            side: "enemy",
            isKiller: true,
          }),
        ]}
      />,
    );
    const map = screen.getByRole("img", { name: "Map at 3:15" });
    expect(
      within(map).getByRole("img", { name: "Ogre Magi (you)" }),
    ).toBeInTheDocument();
    expect(
      within(map).getByRole("img", { name: "Mirana (enemy, killer)" }),
    ).toBeInTheDocument();
  });

  it("renders all ten labelled dots of a full revealed frame", () => {
    const dots = Array.from({ length: 10 }, (_, index) =>
      dot({
        id: index + 1,
        label: `hero ${index + 1}`,
        side: index < 5 ? "ally" : "enemy",
        x: index / 10,
        y: index / 10,
      }),
    );
    render(<FreezeFrameMap label="Full frame" dots={dots} />);
    const map = screen.getByRole("img", { name: "Full frame" });
    expect(within(map).getAllByRole("img")).toHaveLength(10);
    expect(
      within(map).getByRole("img", { name: "hero 10" }),
    ).toBeInTheDocument();
  });

  it("renders ONLY the dots it was given — an unrevealed enemy is absent, not hidden", () => {
    // The reveal contract (SPEC-0021): the caller withholds enemy dots until
    // the player answers, so a hidden enemy must not exist in the DOM at all —
    // dev tools would leak it otherwise.
    render(
      <FreezeFrameMap
        label="Map at 3:15"
        dots={[dot({ id: 1, label: "Ogre Magi (you)", side: "self" })]}
      />,
    );
    const map = screen.getByRole("img", { name: "Map at 3:15" });
    expect(within(map).getAllByRole("img")).toHaveLength(1);
  });
});
