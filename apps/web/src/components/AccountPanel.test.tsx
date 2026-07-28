import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { AccountPanel } from "./AccountPanel";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  currentSession: vi.fn(),
  deleteMyAccount: vi.fn(),
  forgetSession: vi.fn(),
}));

const ACCOUNT = 1088267496;

beforeEach(() => {
  // Setting a return value does not clear call history, and "was erase never
  // called?" is the assertion that matters most here.
  vi.clearAllMocks();
  vi.mocked(api.currentSession).mockReturnValue(null);
  vi.mocked(api.deleteMyAccount).mockResolvedValue({ reports: 3 });
});

describe("AccountPanel", () => {
  it("offers Steam sign-in when nobody has signed in", () => {
    render(<AccountPanel steamAccountId={null} onSignedOut={vi.fn()} />);

    const link = screen.getByRole("link", { name: "Увійти через Steam" });
    // A browser redirect, not a fetch — OpenID cannot happen over XHR.
    expect(link).toHaveAttribute("href", "/api/auth/steam/login");
  });

  it("does NOT offer deletion to a session nobody verified", async () => {
    // The heart of ADR-0009: an account id anyone can look up is a claim, and
    // destroying data on a claim would let anyone erase anyone.
    vi.mocked(api.currentSession).mockReturnValue({
      token: "t",
      steamAccountId: ACCOUNT,
    });
    render(<AccountPanel steamAccountId={ACCOUNT} onSignedOut={vi.fn()} />);

    expect(
      screen.queryByRole("button", { name: "Видалити мої дані" }),
    ).toBeNull();
    expect(screen.getByText(/спершу увійди через Steam/)).toBeInTheDocument();
  });

  it("asks before erasing, and says what survives", async () => {
    vi.mocked(api.currentSession).mockReturnValue({
      token: "t",
      steamAccountId: ACCOUNT,
      verified: true,
    });
    const user = userEvent.setup();
    render(<AccountPanel steamAccountId={ACCOUNT} onSignedOut={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));

    expect(screen.getByText(/Скасувати неможливо/)).toBeInTheDocument();
    // The honest edge, in the confirmation itself rather than only in a doc.
    expect(screen.getByText(/Кешовані матчі лишаться/)).toBeInTheDocument();
    expect(api.deleteMyAccount).not.toHaveBeenCalled();
  });

  it("erases only after the confirmation is taken", async () => {
    vi.mocked(api.currentSession).mockReturnValue({
      token: "t",
      steamAccountId: ACCOUNT,
      verified: true,
    });
    const onSignedOut = vi.fn();
    const user = userEvent.setup();
    render(<AccountPanel steamAccountId={ACCOUNT} onSignedOut={onSignedOut} />);

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));
    await user.click(screen.getByRole("button", { name: "Так, видалити все" }));

    expect(api.deleteMyAccount).toHaveBeenCalledWith(ACCOUNT);
    expect(await screen.findByRole("status")).toHaveTextContent(/видалено/);
    expect(onSignedOut).toHaveBeenCalled();
  });

  it("lets a cancelled confirmation change nothing", async () => {
    vi.mocked(api.currentSession).mockReturnValue({
      token: "t",
      steamAccountId: ACCOUNT,
      verified: true,
    });
    const user = userEvent.setup();
    render(<AccountPanel steamAccountId={ACCOUNT} onSignedOut={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));
    await user.click(screen.getByRole("button", { name: "Скасувати" }));

    expect(api.deleteMyAccount).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Видалити мої дані" }),
    ).toBeInTheDocument();
  });

  it("surfaces a refused erasure instead of pretending it worked", async () => {
    vi.mocked(api.currentSession).mockReturnValue({
      token: "t",
      steamAccountId: ACCOUNT,
      verified: true,
    });
    vi.mocked(api.deleteMyAccount).mockRejectedValue(
      new api.ApiError("VERIFICATION_REQUIRED", "Підтверди через Steam", 403),
    );
    const user = userEvent.setup();
    render(<AccountPanel steamAccountId={ACCOUNT} onSignedOut={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));
    await user.click(screen.getByRole("button", { name: "Так, видалити все" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Підтверди через Steam",
    );
  });
});
