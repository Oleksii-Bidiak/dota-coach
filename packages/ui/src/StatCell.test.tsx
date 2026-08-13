import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatCell } from "./StatCell";

describe("StatCell", () => {
  it("shows the label and the figure", () => {
    render(<StatCell label="K / D / A" value="4/14/19" />);
    expect(screen.getByText("K / D / A")).toBeInTheDocument();
    expect(screen.getByText("4/14/19")).toBeInTheDocument();
  });

  it("keeps the reference beside the figure", () => {
    // A number with nothing to read it against is the stat recitation this
    // product exists not to be — so the reference renders, it is not dropped.
    render(
      <StatCell
        label="cs@10"
        value="23"
        secondary="проти 55"
        tone="negative"
      />,
    );
    expect(screen.getByText(/проти 55/)).toBeInTheDocument();
  });

  it("draws no reference when there is none", () => {
    render(<StatCell label="Тривалість" value="52:16" />);
    expect(screen.queryByText(/ \/ /)).toBeNull();
  });
});
