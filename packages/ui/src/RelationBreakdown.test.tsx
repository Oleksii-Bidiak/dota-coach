import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RelationBreakdown } from "./RelationBreakdown";

describe("RelationBreakdown (07.1-06.5 Task 2 — relation per row)", () => {
  it("renders a labelled list with each row's name, share label, and value label as visible text", () => {
    render(
      <RelationBreakdown
        label="Applied to enemies"
        rows={[
          {
            name: "Juggernaut",
            relation: "enemy",
            shareLabel: "41.0%",
            valueLabel: "51",
            share: 0.41,
          },
          {
            name: "Lich",
            relation: "enemy",
            shareLabel: "24.0%",
            valueLabel: "30",
            share: 0.24,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("list", { name: "Applied to enemies" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Juggernaut")).toBeInTheDocument();
    expect(screen.getByText("41.0%")).toBeInTheDocument();
    expect(screen.getByText("51")).toBeInTheDocument();
    expect(screen.getByText("Lich")).toBeInTheDocument();
    expect(screen.getByText("24.0%")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
  });

  it("marks the track as decoration — no progressbar role, since the percentage and value are already real text", () => {
    render(
      <RelationBreakdown
        label="Self-applied"
        rows={[
          {
            name: "Juggernaut",
            relation: "self",
            shareLabel: "100.0%",
            valueLabel: "5",
            share: 1,
          },
        ]}
      />,
    );

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("renders two rows carrying DIFFERENT relations in the same list, each with its own name and value label — the merged case a component-level relation could not express", () => {
    render(
      <RelationBreakdown
        label="Ability row breakdown"
        rows={[
          {
            name: "Juggernaut",
            relation: "enemy",
            shareLabel: "70.0%",
            valueLabel: "7",
            share: 0.7,
          },
          {
            name: "Lich",
            relation: "ally",
            shareLabel: "30.0%",
            valueLabel: "3",
            share: 0.3,
          },
        ]}
      />,
    );

    const list = screen.getByRole("list", { name: "Ability row breakdown" });
    expect(list.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByText("Juggernaut")).toBeInTheDocument();
    expect(screen.getByText("70.0%")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("Lich")).toBeInTheDocument();
    expect(screen.getByText("30.0%")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    // The two rows' tracks carry DIFFERENT classes — each reads its OWN
    // relation, not one shared by the whole list.
    const items = list.querySelectorAll("li");
    const trackFor = (li: Element) =>
      li.querySelector('[aria-hidden="true"]')!.className;
    expect(trackFor(items[0]!)).not.toBe(trackFor(items[1]!));
  });
});
