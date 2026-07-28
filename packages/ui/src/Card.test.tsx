import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Card } from "./Card";

describe("Card", () => {
  it("renders what it is given", () => {
    render(
      <Card>
        <p>Довжина сесії</p>
      </Card>,
    );
    expect(screen.getByText("Довжина сесії")).toBeInTheDocument();
  });

  it("gives each tone its own surface", () => {
    // The tones map onto the three severities the report already speaks in,
    // so a caller picks meaning ("positive") rather than a colour.
    const { container, rerender } = render(<Card tone="positive">ok</Card>);
    const surface = () => container.firstElementChild!;
    expect(surface().className).toContain("emerald");

    rerender(<Card tone="negative">ok</Card>);
    expect(surface().className).toContain("rose");

    rerender(<Card tone="attention">ok</Card>);
    expect(surface().className).toContain("amber");

    rerender(<Card>ok</Card>);
    expect(surface().className).toContain("slate");
  });

  it("keeps the caller's layout classes alongside its own", () => {
    // Spacing and flex belong to the caller; the surface belongs to Card.
    // Dropping the caller's classes is how an extracted component quietly
    // breaks a layout that still renders.
    const { container } = render(<Card className="flex-1 p-4">ok</Card>);
    const className = container.firstElementChild!.className;
    expect(className).toContain("flex-1");
    expect(className).toContain("p-4");
    expect(className).toContain("rounded-lg");
  });
});
