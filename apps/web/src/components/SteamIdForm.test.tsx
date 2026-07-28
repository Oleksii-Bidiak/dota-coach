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

  it("says why a value was rejected, and says it with the field", async () => {
    const user = userEvent.setup();
    render(<SteamIdForm onSubmit={vi.fn()} />);

    await user.type(field(), "abc");

    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent(/Steam ID/);
    expect(field()).toHaveAttribute("aria-invalid", "true");
    // Described BY the error, not merely near it — otherwise a screen reader
    // reads the field and never mentions what is wrong with it.
    expect(field()).toHaveAttribute("aria-describedby", error.id);
  });

  it("stays quiet until something has actually been typed", async () => {
    const user = userEvent.setup();
    render(<SteamIdForm onSubmit={vi.fn()} />);

    expect(screen.queryByRole("alert")).toBeNull();
    expect(field()).toHaveAttribute("aria-invalid", "false");

    await user.type(field(), "abc");
    expect(screen.getByRole("alert")).toBeInTheDocument();

    // Clearing it is not a mistake either — the error goes away.
    await user.clear(field());
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
