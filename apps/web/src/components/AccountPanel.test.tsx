import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { AccountPanel } from "./AccountPanel";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  deleteMyAccount: vi.fn(),
  forgetSession: vi.fn(),
}));

const fresh = () => new Date().toISOString();
const stale = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();

const ACCOUNT = 1088267496;

beforeEach(() => {
  // Setting a return value does not clear call history, and "was erase never
  // called?" is the assertion that matters most here.
  vi.clearAllMocks();
  vi.mocked(api.deleteMyAccount).mockResolvedValue({ reports: 3 });
});

describe("AccountPanel", () => {
  it("offers Steam sign-in when nobody has signed in", () => {
    render(
      <AccountPanel session={null} steamAccountId={null} onSignedOut={vi.fn()} />,
    );

    const link = screen.getByRole("link", { name: "Увійти через Steam" });
    // A browser redirect, not a fetch — OpenID cannot happen over XHR.
    expect(link).toHaveAttribute("href", "/api/auth/steam/login");
  });

  it("does NOT offer deletion to a session nobody verified", async () => {
    // The heart of ADR-0009: an account id anyone can look up is a claim, and
    // destroying data on a claim would let anyone erase anyone.
    render(
      <AccountPanel
        session={{ token: "t", steamAccountId: ACCOUNT }}
        steamAccountId={ACCOUNT}
        onSignedOut={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Видалити мої дані" }),
    ).toBeNull();
    expect(screen.getByText(/спершу увійди через Steam/)).toBeInTheDocument();
  });

  it("asks before erasing, and says what survives", async () => {
    const user = userEvent.setup();
    render(
      <AccountPanel
        session={{ token: "t", steamAccountId: ACCOUNT, verifiedAt: fresh() }}
        steamAccountId={ACCOUNT}
        onSignedOut={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));

    expect(screen.getByText(/Скасувати неможливо/)).toBeInTheDocument();
    // The honest edge, in the confirmation itself rather than only in a doc.
    expect(screen.getByText(/Кешовані матчі лишаться/)).toBeInTheDocument();
    expect(api.deleteMyAccount).not.toHaveBeenCalled();
  });

  it("erases only after the confirmation is taken", async () => {
    const onSignedOut = vi.fn();
    const user = userEvent.setup();
    render(
      <AccountPanel
        session={{ token: "t", steamAccountId: ACCOUNT, verifiedAt: fresh() }}
        steamAccountId={ACCOUNT}
        onSignedOut={onSignedOut}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));
    await user.click(screen.getByRole("button", { name: "Так, видалити все" }));

    expect(api.deleteMyAccount).toHaveBeenCalledWith(ACCOUNT);
    expect(await screen.findByRole("status")).toHaveTextContent(/видалено/);
    expect(onSignedOut).toHaveBeenCalled();
  });

  it("lets a cancelled confirmation change nothing", async () => {
    const user = userEvent.setup();
    render(
      <AccountPanel
        session={{ token: "t", steamAccountId: ACCOUNT, verifiedAt: fresh() }}
        steamAccountId={ACCOUNT}
        onSignedOut={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));
    await user.click(screen.getByRole("button", { name: "Скасувати" }));

    expect(api.deleteMyAccount).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Видалити мої дані" }),
    ).toBeInTheDocument();
  });

  it("surfaces a refused erasure instead of pretending it worked", async () => {
    vi.mocked(api.deleteMyAccount).mockRejectedValue(
      new api.ApiError("VERIFICATION_REQUIRED", "Підтверди через Steam", 403),
    );
    const user = userEvent.setup();
    render(
      <AccountPanel
        session={{ token: "t", steamAccountId: ACCOUNT, verifiedAt: fresh() }}
        steamAccountId={ACCOUNT}
        onSignedOut={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Видалити мої дані" }));
    await user.click(screen.getByRole("button", { name: "Так, видалити все" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Підтверди через Steam",
    );
  });
});

describe("AccountPanel — a verification that has gone stale", () => {
  it("offers re-authentication instead of a button the server would refuse", () => {
    // The server accepts a verification for 15 minutes. Showing the delete
    // button past that promises something that answers 403.
    render(
      <AccountPanel
        session={{ token: "t", steamAccountId: ACCOUNT, verifiedAt: stale() }}
        steamAccountId={ACCOUNT}
        onSignedOut={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Видалити мої дані" }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: /увійди через Steam ще раз/ }),
    ).toHaveAttribute("href", "/api/auth/steam/login");
    // Still signed in — sign-out is still available.
    expect(screen.getByRole("button", { name: "Вийти" })).toBeInTheDocument();
  });
});
