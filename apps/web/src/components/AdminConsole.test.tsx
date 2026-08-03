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
  fetchEntitlements: vi.fn(),
  grantEntitlement: vi.fn(),
  revokeEntitlement: vi.fn(),
  startCapture: vi.fn(),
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

/** Today's date in the shape the usage table keys on. */
const TODAY = new Date().toISOString().slice(0, 10);

const entitlement = (
  overrides: Partial<api.CaptureEntitlementRow> = {},
): api.CaptureEntitlementRow => ({
  steamAccountId: 1_088_267_496,
  plan: "pro",
  activeUntil: "2027-01-01T00:00:00.000Z",
  entitled: true,
  coverage: { inWindow: 40, captured: 30, pct: 75 },
  lastCaptureAt: "2026-08-02T04:00:00.000Z",
  ...overrides,
});

beforeEach(() => {
  vi.mocked(api.fetchIngestRuns).mockResolvedValue([run()]);
  vi.mocked(api.fetchAdminStats).mockResolvedValue({
    corpus: [{ cohort: "public", matches: 132, lastAddedAt: 0 }],
    usage: [{ vendor: "stratz", day: TODAY, calls: 277 }],
    caps: { stratz: 8000, opendota: 3000 },
    beta: { totals: {} },
  });
  vi.mocked(api.startIngest).mockResolvedValue(run({ status: "running" }));
  vi.mocked(api.fetchEntitlements).mockResolvedValue({
    entitlements: [entitlement()],
    capacity: { granted: 1, max: 70, formulaInputs: {} },
  });
  vi.mocked(api.grantEntitlement).mockResolvedValue(entitlement());
  vi.mocked(api.revokeEntitlement).mockResolvedValue(undefined);
  vi.mocked(api.startCapture).mockResolvedValue(run({ status: "running" }));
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

  it("shows a subscription with its coverage and capacity", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);

    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });
    // Scoped to the row: "pro" is also an <option> in the grant form below.
    const row = within(panel).getAllByRole("listitem")[0]!;
    expect(within(row).getByText("pro")).toBeInTheDocument();
    expect(within(row).getByText(/1088267496/)).toBeInTheDocument();
    expect(within(row).getByText(/30\/40 \(75%\)/)).toBeInTheDocument();
    expect(within(panel).getByText(/Надано 1 з 70/)).toBeInTheDocument();
  });

  it("says 'немає даних' rather than a percentage on an empty window", async () => {
    // 0 of 0 must never render as 100% — that is the one wrong answer that
    // would look like the right one.
    vi.mocked(api.fetchEntitlements).mockResolvedValue({
      entitlements: [entitlement({ coverage: { status: "no-data" } })],
      capacity: { granted: 1, max: 70, formulaInputs: {} },
    });
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);

    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });
    expect(within(panel).getByText(/немає даних/)).toBeInTheDocument();
    expect(within(panel).queryByText(/%\)/)).not.toBeInTheDocument();
  });

  it("grants a subscription with the plan and date that were chosen", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });

    await user.type(within(panel).getByLabelText("steam32"), "42");
    await user.selectOptions(within(panel).getByLabelText("план"), "comp");
    await user.type(within(panel).getByLabelText("активний до"), "2027-03-01");
    await user.click(within(panel).getByRole("button", { name: "Надати" }));

    await waitFor(() => {
      expect(api.grantEntitlement).toHaveBeenCalledWith(OPERATOR, 42, {
        plan: "comp",
        activeUntil: new Date("2027-03-01").toISOString(),
      });
    });
  });

  it("shows the capacity refusal verbatim instead of failing quietly", async () => {
    vi.mocked(api.grantEntitlement).mockRejectedValue(
      new api.ApiError("CAPACITY_EXCEEDED", "Надано 70 з 70", 422),
    );
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });

    await user.type(within(panel).getByLabelText("steam32"), "42");
    await user.type(within(panel).getByLabelText("активний до"), "2027-03-01");
    await user.click(within(panel).getByRole("button", { name: "Надати" }));

    expect(await within(panel).findByRole("alert")).toHaveTextContent(
      "Надано 70 з 70",
    );
  });

  it("starts a capture for one account", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });

    await user.click(
      within(panel).getByRole("button", { name: "Захопити зараз" }),
    );

    await waitFor(() => {
      expect(api.startCapture).toHaveBeenCalledWith(OPERATOR, {
        steamAccountId: 1_088_267_496,
      });
    });
  });

  it("disables capture below the interactive floor, and says why", async () => {
    vi.mocked(api.fetchAdminStats).mockResolvedValue({
      corpus: [],
      usage: [{ vendor: "stratz", day: TODAY, calls: 7600 }],
      caps: { stratz: 8000, opendota: 3000 },
      beta: { totals: {} },
    });
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });

    await waitFor(() => {
      expect(
        within(panel).getByRole("button", { name: "Захопити всіх" }),
      ).toBeDisabled();
    });
    // Budget-gated with a visible reason, never a silent no-op — the server
    // would answer 429 here anyway.
    expect(
      within(panel).getByText(/тримаємо для живого трафіку/),
    ).toBeInTheDocument();
  });

  it("blocks capture while a run holds the shared lock", async () => {
    vi.mocked(api.fetchIngestRuns).mockResolvedValue([
      run({ status: "running" }),
    ]);
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });

    await waitFor(() => {
      expect(
        within(panel).getByRole("button", { name: "Захопити всіх" }),
      ).toBeDisabled();
    });
    expect(within(panel).getByText(/ділять одну квоту/)).toBeInTheDocument();
  });

  it("shows the per-vendor burn-down with a denominator", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AdminConsole />);
    await unlock(user);
    const panel = await screen.findByRole("region", {
      name: "Захоплення playback",
    });

    // Per vendor, because one shared scalar was the ADR-0012 defect.
    expect(within(panel).getByText(/stratz: 277 \/ 8000/)).toBeInTheDocument();
    expect(within(panel).getByText(/opendota: 0 \/ 3000/)).toBeInTheDocument();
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
