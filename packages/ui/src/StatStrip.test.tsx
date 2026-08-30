import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatStrip } from "./StatStrip";

describe("StatStrip", () => {
  it("renders one cell per entry it is given — wide layout", () => {
    render(
      <StatStrip
        layout="wide"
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

  it("renders one cell per entry it is given — phone layout", () => {
    render(
      <StatStrip
        layout="phone"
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

  it("renders nothing at all when given zero cells — never a fabricated placeholder — wide layout", () => {
    const { container } = render(<StatStrip layout="wide" cells={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders nothing at all when given zero cells — never a fabricated placeholder — phone layout", () => {
    const { container } = render(<StatStrip layout="phone" cells={[]} />);
    expect(container.firstChild).toBeNull();
  });
});
