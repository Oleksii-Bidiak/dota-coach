import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Callout } from "./Callout";

describe("Callout", () => {
  it("says its label and its message", () => {
    render(
      <Callout tone="neutral" label="Порівнянь за брекетом немає">
        На акаунті немає рангу.
      </Callout>,
    );
    expect(screen.getByText("Порівнянь за брекетом немає")).toBeInTheDocument();
    expect(screen.getByText("На акаунті немає рангу.")).toBeInTheDocument();
  });

  it("takes one action", () => {
    render(
      <Callout
        tone="negative"
        action={<button type="button">Спробувати ще</button>}
      >
        Матч не прочитався.
      </Callout>,
    );
    expect(
      screen.getByRole("button", { name: "Спробувати ще" }),
    ).toBeInTheDocument();
  });

  it("does not announce itself", () => {
    // Whether a notice interrupts (alert) or merely appeared (status) is a fact
    // about the moment, not about the block — the caller wraps it, the way
    // ErrorNote does. A role baked in here would make every callout shout.
    render(<Callout tone="negative">Просто нотатка.</Callout>);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });
});
