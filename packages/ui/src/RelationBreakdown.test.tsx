import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RelationBreakdown } from "./RelationBreakdown";

describe("RelationBreakdown", () => {
  it("renders a labelled list with each row's name, share label, and value label as visible text", () => {
    render(
      <RelationBreakdown
        relation="enemy"
        label="Applied to enemies"
        rows={[
          {
            name: "Juggernaut",
            shareLabel: "41.0%",
            valueLabel: "51",
            share: 0.41,
          },
          { name: "Lich", shareLabel: "24.0%", valueLabel: "30", share: 0.24 },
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
        relation="self"
        label="Self-applied"
        rows={[
          {
            name: "Juggernaut",
            shareLabel: "100.0%",
            valueLabel: "5",
            share: 1,
          },
        ]}
      />,
    );

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
