import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Chip } from "./Chip";

describe("Chip", () => {
  it("shows its label", () => {
    render(<Chip tone="positive">Перемога</Chip>);
    expect(screen.getByText("Перемога")).toBeInTheDocument();
  });

  it("gives every tone a distinct look", () => {
    // Four tones, four palettes: if two collapsed, a loss would read like a
    // win and nothing would fail.
    const tones = ["positive", "negative", "attention", "neutral"] as const;
    const seen = tones.map((tone) => {
      const { container, unmount } = render(<Chip tone={tone}>x</Chip>);
      const className = container.firstElementChild!.className;
      unmount();
      return className;
    });
    expect(new Set(seen).size).toBe(tones.length);
  });
});
