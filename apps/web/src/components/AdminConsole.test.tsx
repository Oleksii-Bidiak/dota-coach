import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { renderWithProviders } from "../test/renderWithProviders";
import { AdminConsole } from "./AdminConsole";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchAdminStats: vi.fn(),
  fetchIngestRuns: vi.fn(),
  startIngest: vi.fn(),
}));

const OPERATOR = "op-test-1";

const run = (overrides: Partial<api.IngestRun> = {}): api.IngestRun => ({
  id: "run-1",
  cohort: "public",
  requested: 100,
  status: "done",
  discovered: 120,
  alreadyCached: 20,
  fetched: 100,
  skipped: 0,
  callsSpent: 100,
  stoppedEarly: null,
  error: null,
  startedAt: "2026-07-28T12:00:00.000Z",
  heartbeatAt: "2026-07-28T12:10:00.000Z",
  finishedAt: "2026-07-28T12:10:00.000Z",
  ...overrides,
});

beforeEach(() => {
  vi.mocked(api.fetchIngestRuns).mockResolvedValue([run()]);
  vi.mocked(api.fetchAdminStats).mockResolvedValue({
    corpus: [{ cohort: "public", matches: 132, lastAddedAt: 0 }],
    usage: [{ vendor: "stratz", day: "2026-07-28", calls: 277 }],
    beta: { totals: {} },
  });
  vi.mocked(api.startIngest).mockResolvedValue(run({ status: "running" }));
});

async function unlock(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("OPERATOR_TOKEN"), OPERATOR);
  await user.click(screen.getByRole("button", { name: "Увійти" }));
}

describe("AdminConsole", () => {
  it("asks for the operator secret before touching any admin endpoint", () => {
    renderWithProviders(<AdminConsole />);

    expect(api.fetchIngestRuns).not.toHaveBeenCalled();
    expect(api.fetchAdminStats).not.toHaveBeenCalled();
    expect(screen.getByLabelText("OPERATOR_TOKEN")).toHaveAttribute(
      "type",
      "password",
    );
  });

  it("never writes the secret to storage", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);

    // Memory only: a refresh costs one re-type, which is the right price for
    // a credential whose loss means someone can burn the day's vendor quota.
    expect(JSON.stringify(localStorage)).not.toContain(OPERATOR);
    expect(JSON.stringify(sessionStorage)).not.toContain(OPERATOR);
  });

  it("passes the secret to every admin call once unlocked", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);

    await waitFor(() => {
      expect(api.fetchIngestRuns).toHaveBeenCalledWith(OPERATOR);
    });
    expect(api.fetchAdminStats).toHaveBeenCalledWith(OPERATOR);
  });

  it("shows a run with its counters", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);

    const list = await screen.findByRole("region", { name: "Прогони" });
    expect(within(list).getByText("done")).toBeInTheDocument();
    expect(within(list).getByText(/завантажено 100/)).toBeInTheDocument();
  });

  it("blocks a second start while one run is active", async () => {
    vi.mocked(api.fetchIngestRuns).mockResolvedValue([
      run({ status: "running" }),
    ]);
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Запустити" })).toBeDisabled();
    });
    // The button is a courtesy; the database index is the actual guarantee.
    expect(screen.getByText(/Один за раз/)).toBeInTheDocument();
  });

  it("starts the cohort that was chosen", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    await screen.findByRole("region", { name: "Прогони" });

    await user.selectOptions(screen.getByLabelText("когорта"), "high-mmr");
    await user.click(screen.getByRole("button", { name: "Запустити" }));

    await waitFor(() => {
      expect(api.startIngest).toHaveBeenCalledWith(OPERATOR, {
        cohort: "high-mmr",
        count: 100,
      });
    });
  });

  it("surfaces a refused start instead of looking like it worked", async () => {
    vi.mocked(api.startIngest).mockRejectedValue(
      new api.ApiError("RUN_IN_PROGRESS", "Уже йде прогін abc", 409),
    );
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    await screen.findByRole("region", { name: "Прогони" });

    await user.click(screen.getByRole("button", { name: "Запустити" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Уже йде прогін abc",
    );
  });
});
