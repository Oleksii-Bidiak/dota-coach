import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SteamIdForm } from "./SteamIdForm";

/**
 * Wiring only. `parseSteamAccountId` has its own table-driven tests in core
 * (`player.test.ts`) — repeating them here would test the same function twice
 * and pin nothing about the component.
 */
const field = (): HTMLElement => screen.getByLabelText(/Steam ID/i);
const submit = (): HTMLElement =>
  screen.getByRole("button", { name: "Завантажити матчі" });

describe("SteamIdForm", () => {
  it("keeps submit disabled until the input parses", async () => {
    const user = userEvent.setup();
    render(<SteamIdForm onSubmit={vi.fn()} />);

    expect(submit()).toBeDisabled();
    await user.type(field(), "abc");
    expect(submit()).toBeDisabled();
    await user.clear(field());
    await user.type(field(), "86745912");
    expect(submit()).toBeEnabled();
  });

  it("hands up the PARSED account id, not what was typed", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SteamIdForm onSubmit={onSubmit} />);

    await user.type(
      field(),
      "https://steamcommunity.com/profiles/76561198048533224",
    );
    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledWith(88267496);
  });

  it("submits on Enter — the form, not just the button, is wired", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SteamIdForm onSubmit={onSubmit} />);

    await user.type(field(), "86745912{Enter}");

    expect(onSubmit).toHaveBeenCalledWith(86745912);
  });

  it("says nothing about why a value was rejected (today's behaviour)", async () => {
    // Pinned deliberately: the only feedback is a disabled button — no
    // message, no aria-invalid, no aria-describedby. That is a gap, and it is
    // step C's to fix. This test exists so the fix is a visible change here.
    const user = userEvent.setup();
    render(<SteamIdForm onSubmit={vi.fn()} />);

    await user.type(field(), "abc");

    expect(screen.queryByRole("alert")).toBeNull();
    expect(field()).not.toHaveAttribute("aria-invalid");
    expect(field()).not.toHaveAttribute("aria-describedby");
  });
});
