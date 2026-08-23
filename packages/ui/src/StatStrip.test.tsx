import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatStrip } from "./StatStrip";

describe("StatStrip", () => {
  it("renders one cell per entry it is given", () => {
    render(
      <StatStrip
        cells={[
          { label: "CS @10", value: "23", secondary: "30 cs@10" },
          { label: "Смерті", value: "9", secondary: "5 deaths" },
        ]}
      />,
    );
    expect(screen.getByText("CS @10")).toBeInTheDocument();
    expect(screen.getByText("23")).toBeInTheDocument();
    expect(screen.getByText("Смерті")).toBeInTheDocument();
    expect(screen.getByText("9")).toBeInTheDocument();
  });

  it("renders nothing at all when given zero cells — never a fabricated placeholder", () => {
    const { container } = render(<StatStrip cells={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
