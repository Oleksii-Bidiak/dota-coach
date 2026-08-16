import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ReconstructionMap,
  toPolygonPoints,
  toSvgPoint,
  type ReconstructionDot,
} from "./ReconstructionMap";

const dot = (over: Partial<ReconstructionDot> = {}): ReconstructionDot => ({
  id: 14,
  label: "Pudge (ти)",
  side: "self",
  x: 0.25,
  y: 0.75,
  ...over,
});

describe("toSvgPoint", () => {
  it("flips Dota's northward y into SVG's downward y, in one place", () => {
    expect(toSvgPoint(0, 0)).toEqual({ cx: 0, cy: 100 });
    expect(toSvgPoint(1, 1)).toEqual({ cx: 100, cy: 0 });
    expect(toSvgPoint(0.25, 0.75)).toEqual({ cx: 25, cy: 25 });
  });

  it("runs polygons through the same flip", () => {
    expect(
      toPolygonPoints([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]),
    ).toBe("0,100 100,0");
  });
});

describe("ReconstructionMap", () => {
  it("names the map and every dot for a screen reader", () => {
    render(
      <ReconstructionMap
        label="Мапа епізоду, 8:00"
        dots={[
          dot(),
          dot({ id: 21, label: "Windranger (ворог)", side: "enemy" }),
        ]}
      />,
    );
    const map = screen.getByRole("img", { name: "Мапа епізоду, 8:00" });
    expect(within(map).getByRole("img", { name: "Pudge (ти)" })).toBeDefined();
    expect(
      within(map).getByRole("img", { name: "Windranger (ворог)" }),
    ).toBeDefined();
  });

  it("keeps the region silhouette out of the accessibility tree", () => {
    render(
      <ReconstructionMap
        label="map"
        dots={[]}
        regions={[
          {
            region: "mid",
            points: [
              { x: 0, y: 0 },
              { x: 1, y: 1 },
              { x: 0, y: 1 },
            ],
          },
        ]}
      />,
    );
    // The map itself and NOTHING decorative: regions are drawing, not
    // content, and seven labelled polygons would bury the heroes.
    expect(screen.getAllByRole("img")).toHaveLength(1);
  });

  it("draws a living dot as a circle and the death as a cross — never both", () => {
    // The dots are FOUND accessibly; the shape inside each is then inspected
    // structurally, because «circle vs death-cross» is the honesty contract
    // itself and has no accessible affordance of its own.
    render(
      <ReconstructionMap
        label="map"
        dots={[
          dot(),
          dot({ id: 2, label: "Axe (союзник)", side: "ally", dead: true }),
        ]}
      />,
    );
    const living = screen.getByRole("img", { name: "Pudge (ти)" });
    const dead = screen.getByRole("img", { name: "Axe (союзник)" });
    expect(living.querySelector("circle")).not.toBeNull();
    expect(living.querySelectorAll("line")).toHaveLength(0);
    expect(dead.querySelector("circle")).toBeNull();
    expect(dead.querySelectorAll("line")).toHaveLength(2);
  });

  it("dims a faded dot without removing it", () => {
    render(
      <ReconstructionMap
        label="map"
        dots={[
          dot({ faded: true }),
          dot({ id: 2, label: "Axe (союзник)", side: "ally" }),
        ]}
      />,
    );
    const fadedDot = screen.getByRole("img", { name: "Pudge (ти)" });
    const freshDot = screen.getByRole("img", { name: "Axe (союзник)" });
    expect(fadedDot.getAttribute("class")).toContain("opacity-35");
    expect(freshDot.getAttribute("class") ?? "").not.toContain("opacity-35");
  });
});
