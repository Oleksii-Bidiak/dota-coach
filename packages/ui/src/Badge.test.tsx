import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Badge } from "./Badge";

describe("Badge", () => {
  it("renders its content", () => {
    render(<Badge>7</Badge>);
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("carries a tone without hiding the text", () => {
    // The tone is a meaning, and a meaning that swallowed its own label would
    // be a colour talking to nobody.
    render(<Badge tone="neutral">немає рангу</Badge>);
    expect(screen.getByText("немає рангу")).toBeInTheDocument();
  });
});
