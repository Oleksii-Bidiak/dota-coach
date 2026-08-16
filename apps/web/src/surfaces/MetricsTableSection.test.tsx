import type { MetricsTableRow, MetricsTableView } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { MetricsTableSection } from "./MetricsTableSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMetricsTable: vi.fn(),
}));

const STEAM_ID = 1088267496;
const T0 = 1_750_000_000;
const HOUR = 3600;

const row = (
  matchId: number,
  over: Partial<MetricsTableRow> = {},
): MetricsTableRow => ({
  matchId,
  startDateTime: T0 + matchId * 6 * HOUR,
  heroId: 14, // Pudge — a name a test can read back.
  won: false,
  role: "pos1",
  metrics: { deaths: 4, gpm: 400 },
  ...over,
});

/** Newest first, as the api serves them. */
const view = (rows: MetricsTableRow[]): MetricsTableView => ({
  steamAccountId: STEAM_ID,
  rows,
});

const THREE_ROWS = [
  row(3, {
    won: true,
    metrics: { deaths: 2, gpm: 600 },
    focusActive: {
      text: "У 6 іграх із 10 — щонайбільше 6 смертей.",
      metricId: "deaths",
      comparator: "<=",
      target: 6,
    },
  }),
  row(2, { role: "pos5", metrics: { deaths: 9, killParticipation: 0.7 } }),
  row(1, { metrics: { deaths: 4, gpm: 400, csAtTen: 30 } }),
];

const renderSection = () =>
  renderWithProviders(
    <LocaleProvider>
      <MetricsTableSection steamAccountId={STEAM_ID} />
    </LocaleProvider>,
  );

const section = () => screen.getByRole("region", { name: "Таблиця метрик" });

beforeEach(() => {
  vi.mocked(api.fetchMetricsTable).mockResolvedValue(view(THREE_ROWS));
});

describe("MetricsTableSection — query states", () => {
  it("announces the wait while the table loads", async () => {
    let release: ((value: MetricsTableView) => void) | undefined;
    vi.mocked(api.fetchMetricsTable).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    renderSection();
    expect(within(section()).getByRole("status")).toBeInTheDocument();
    release?.(view(THREE_ROWS));
    await screen.findByRole("table");
  });

  it("shows an error instead of an empty table when the fetch fails", async () => {
    vi.mocked(api.fetchMetricsTable).mockRejectedValue(new Error("boom"));
    renderSection();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("explains an empty history rather than rendering a bare table", async () => {
    vi.mocked(api.fetchMetricsTable).mockResolvedValue(view([]));
    renderSection();
    expect(
      await screen.findByText(/Збережених ранкед-ігор ще немає/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });
});

describe("MetricsTableSection — the rows (SPEC-0071 §B)", () => {
  it("renders stored values, links each row to its match, and leaves gaps EMPTY", async () => {
    renderSection();
    const table = await screen.findByRole("table");
    const newest = within(table)
      .getAllByRole("row")
      .find((r) => within(r).queryByRole("link") !== null)!;
    expect(within(newest).getByRole("link", { name: "Pudge" })).toHaveAttribute(
      "href",
      "#/match/3/report",
    );
    expect(within(newest).getByText("перемога")).toBeInTheDocument();

    // Cells: date, hero, role, result, deaths, laningDeaths, cs@10, kp, gpm, focus.
    const cells = within(newest).getAllByRole("cell");
    expect(cells[4]).toHaveTextContent("2");
    expect(cells[5]).toHaveTextContent(/^$/); // laningDeaths — absent, not 0
    expect(cells[6]).toHaveTextContent(/^$/); // cs@10 — absent, not 0
    expect(cells[8]).toHaveTextContent("600");
  });

  it("marks the row with the focus that was active at match time", async () => {
    renderSection();
    const table = await screen.findByRole("table");
    // One row ran under the deaths focus; the chip's title is the full goal
    // sentence, so the mark stays checkable against what was actually set.
    const chip = within(table).getByTitle(/щонайбільше 6 смертей/);
    expect(chip).toHaveTextContent("смерті");
  });

  it("shows a percent for kill participation", async () => {
    renderSection();
    const table = await screen.findByRole("table");
    expect(within(table).getByText("70%")).toBeInTheDocument();
  });

  it("names the metrics the visible rows only partially carry", async () => {
    renderSection();
    await screen.findByRole("table");
    // cs@10 is on 1 of 3 visible rows — the empty cells get their explanation.
    expect(
      within(section()).getByText(/cs@10: дані є у 1 з 3 ігор/),
    ).toBeInTheDocument();
  });
});

describe("MetricsTableSection — filters and aggregates", () => {
  it("aggregates the VISIBLE rows and recomputes on a position filter", async () => {
    renderSection();
    await screen.findByRole("table");
    // deaths over all three rows: median(2, 9, 4) = 4, n=3.
    expect(within(section()).getByText("медіана 4 · n=3")).toBeInTheDocument();

    await userEvent.click(
      within(section()).getByRole("button", { name: "pos1" }),
    );
    // pos5's row left the visible set: median(2, 4) = 3, n=2 — and the
    // coverage line now says 1 of 2.
    expect(within(section()).getByText("медіана 3 · n=2")).toBeInTheDocument();
    expect(
      within(section()).getByText(/cs@10: дані є у 1 з 2 ігор/),
    ).toBeInTheDocument();
  });

  it("caps the visible rows at the period and lifts the cap on «вся історія»", async () => {
    const many = Array.from({ length: 16 }, (_, i) => row(16 - i));
    vi.mocked(api.fetchMetricsTable).mockResolvedValue(view(many));
    renderSection();
    const table = await screen.findByRole("table");
    const bodyRows = () =>
      within(table)
        .getAllByRole("row")
        .filter((r) => within(r).queryByRole("link") !== null);

    // The default period is the newest 15 (the analysis-quality floor) —
    // and the aggregate header describes those 15, not the whole history.
    expect(bodyRows()).toHaveLength(15);
    expect(within(section()).getByText("медіана 4 · n=15")).toBeInTheDocument();
    await userEvent.click(
      within(section()).getByRole("button", { name: "вся історія" }),
    );
    expect(bodyRows()).toHaveLength(16);
    expect(within(section()).getByText("медіана 4 · n=16")).toBeInTheDocument();
  });
});
