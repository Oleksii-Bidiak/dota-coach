import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "./api";
import { App } from "./App";
import { renderWithProviders } from "./test/renderWithProviders";

// Same boundary the other App test mocks: these are App's contract, and
// mocking `fetch` instead would drag URL shapes into assertions about routing.
vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api")>()),
  fetchRecentMatches: vi.fn(),
  requestReport: vi.fn(),
  fetchProgress: vi.fn(),
  requestPeriodReport: vi.fn(),
  exchangeSteamCode: vi.fn(),
}));

function signedIn(): void {
  localStorage.setItem(
    "dotacoach.session",
    JSON.stringify({
      token: "tok",
      steamAccountId: 1088267496,
      verifiedAt: new Date().toISOString(),
    }),
  );
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
  vi.mocked(api.fetchRecentMatches).mockResolvedValue([]);
  vi.mocked(api.fetchProgress).mockRejectedValue(new Error("not under test"));
  vi.mocked(api.exchangeSteamCode).mockRejectedValue(new Error("spent"));
});

describe("routing (SPEC-0016 §A)", () => {
  it("serves the curriculum at #/learn and suppresses the match picker", async () => {
    // Signed in on purpose: the picker must be gone because of the ROUTE, not
    // because there is no account.
    signedIn();
    window.location.hash = "#/learn";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("region", { name: "Знання гри" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Вибір матчу" })).toBeNull();
    expect(api.fetchRecentMatches).not.toHaveBeenCalled();
  });

  it.each(["#admin", "#/admin"])(
    "reaches the operator console at %s",
    async (hash) => {
      // The legacy spelling is in SPEC-0011, the RUNBOOK and a bookmark.
      window.location.hash = hash;
      renderWithProviders(<App />);
      expect(
        await screen.findByRole("heading", { name: /оператор/ }),
      ).toBeInTheDocument();
    },
  );

  it("treats a Steam sign-in code as the app and still exchanges it", async () => {
    // The fragment is a credential transport. A 404 here would land in the
    // middle of a successful sign-in.
    window.location.hash = "#code=abc123";
    renderWithProviders(<App />);

    await waitFor(() =>
      expect(api.exchangeSteamCode).toHaveBeenCalledWith("abc123"),
    );
    expect(screen.queryByRole("region", { name: "Знання гри" })).toBeNull();
  });

  it("renders the app for an unrecognised fragment — no 404", async () => {
    window.location.hash = "#nonsense";
    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", { name: "DotaCoach" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Знання гри" })).toBeNull();
  });

  it("follows a hash change WITHOUT a reload", async () => {
    renderWithProviders(<App />);
    expect(
      await screen.findByRole("heading", { name: "DotaCoach" }),
    ).toBeInTheDocument();

    window.location.hash = "#/learn";

    expect(
      await screen.findByRole("region", { name: "Знання гри" }),
    ).toBeInTheDocument();
  });

  it("lets a signed-OUT visitor answer a question end to end", async () => {
    // The whole premise of SPEC-0016: since SPEC-0014 a signed-out visitor saw
    // a sign-in button and nothing else.
    window.location.hash = "#/learn/towers";
    renderWithProviders(<App />);

    const question = await screen.findByRole("group", {
      name: /Ти атакуєш ворожого героя/,
    });
    expect(question).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("radio", { name: "Переключиться на тебе" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Правильно");
  });
});
