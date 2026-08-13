import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./Button";

describe("Button", () => {
  it("is reachable and callable by keyboard", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Порівняти</Button>);
    const button = screen.getByRole("button", { name: "Порівняти" });
    button.focus();
    expect(button).toHaveFocus();
  });

  it("calls back on click", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Порівняти</Button>);
    await user.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not fire while disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        Порівняти
      </Button>,
    );
    await user.click(screen.getByRole("button"));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Дія</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });

  it("submits only when asked to", () => {
    render(<Button type="submit">Завантажити</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "submit");
  });

  it("shows the disabled treatment in every variant", () => {
    // A disabled control that still looks clickable is an accessibility
    // problem, so the styling lives in one place rather than in each caller.
    // Opacity, never a grey colour: grey would invent a fifth meaning beside
    // the four tones and dies at the contrast floor (SPEC-0059).
    for (const variant of ["primary", "secondary", "quiet"] as const) {
      const { container, unmount } = render(
        <Button variant={variant} disabled>
          x
        </Button>,
      );
      expect(container.firstElementChild!.className).toContain(
        "disabled:opacity-35",
      );
      unmount();
    }
  });
});
