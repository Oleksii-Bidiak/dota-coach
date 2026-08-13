import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProgressBar } from "./ProgressBar";

describe("ProgressBar", () => {
  it("is a named progressbar carrying its own numbers", () => {
    render(<ProgressBar label="Крок 3 з 5" value={60} valueLabel="60%" />);
    const bar = screen.getByRole("progressbar", { name: "Крок 3 з 5" });
    expect(bar).toHaveAttribute("aria-valuenow", "60");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(screen.getByText("60%")).toBeInTheDocument();
  });

  it("reads against its own maximum, not a percentage", () => {
    render(<ProgressBar label="Кадри" value={2} max={3} />);
    const bar = screen.getByRole("progressbar", { name: "Кадри" });
    expect(bar).toHaveAttribute("aria-valuenow", "2");
    expect(bar).toHaveAttribute("aria-valuemax", "3");
  });

  it("clamps a value that ran past the track", () => {
    // A fill wider than its own track is a rendering bug that only shows up on
    // the data that matters, so it is stopped here rather than in every caller.
    render(<ProgressBar label="Покриття" value={140} />);
    expect(
      screen.getByRole("progressbar", { name: "Покриття" }),
    ).toHaveAttribute("aria-valuenow", "100");
  });

  it("survives a zero maximum WITHOUT inventing one", () => {
    // "0 of 0" is a real state — no frames captured, nothing to read. The guard
    // against dividing by zero must not leak into what is announced: reporting
    // aria-valuemax="1" here would state a maximum the caller never had.
    render(<ProgressBar label="Порожньо" value={0} max={0} />);
    const bar = screen.getByRole("progressbar", { name: "Порожньо" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "0");
  });
});
