import { formatMatchClock, type EpisodeReconstruction } from "@dotacoach/core";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { EpisodeReconstructionView } from "./EpisodeReconstructionView";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchReconstruction: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8_900_000_003;

/** Death at 600 (clock 510), window 570..605, one hero of each side state. */
const episode = (): EpisodeReconstruction => ({
  clockSeconds: 510,
  deathTimeSeconds: 600,
  windowStartSeconds: 570,
  windowEndSeconds: 605,
  victimHeroId: 14, // Pudge
  tracks: [
    {
      heroId: 14,
      isRadiant: true,
      isSelf: true,
      samples: [
        { timeSeconds: 570, x: 0.2, y: 0.4 },
        { timeSeconds: 600, x: 0.4, y: 0.4 },
      ],
    },
    {
      heroId: 2, // Axe
      isRadiant: true,
      isSelf: false,
      samples: [{ timeSeconds: 570, x: 0.3, y: 0.5 }],
    },
    {
      heroId: 21, // Windranger
      isRadiant: false,
      isSelf: false,
      samples: [{ timeSeconds: 570, x: 0.7, y: 0.6 }],
    },
  ],
  missingHeroIds: [10], // Morphling
  marks: [
    { kind: "burst-start", timeSeconds: 594, clockSeconds: 504 },
    { kind: "death", timeSeconds: 600, clockSeconds: 510 },
  ],
});

const renderView = () =>
  renderWithProviders(
    <LocaleProvider>
      <EpisodeReconstructionView
        steamAccountId={STEAM_ID}
        matchId={MATCH_ID}
        clockSeconds={510}
      />
    </LocaleProvider>,
  );

beforeEach(() => {
  vi.mocked(api.fetchReconstruction).mockResolvedValue({
    coverage: "ok",
    episodes: [episode()],
  });
});

describe("EpisodeReconstructionView", () => {
  it("renders the map with every tracked hero labelled by side", async () => {
    renderView();
    const map = await screen.findByRole("img", { name: /Мапа епізоду/ });
    expect(
      within(map).getByRole("img", { name: "Pudge (ти)" }),
    ).toBeInTheDocument();
    expect(
      within(map).getByRole("img", { name: "Axe (союзник)" }),
    ).toBeInTheDocument();
    expect(
      within(map).getByRole("img", { name: "Windranger (ворог)" }),
    ).toBeInTheDocument();
  });

  it("states the heroes whose positions are missing — never silently", async () => {
    renderView();
    expect(
      await screen.findByText("Позицій немає: Morphling"),
    ).toBeInTheDocument();
  });

  it("starts at the window start and scrubs to any moment", async () => {
    renderView();
    const scrubber = await screen.findByRole("slider", {
      name: "Час епізоду",
    });
    // The readout speaks match clock: window start 570 = clock 480.
    expect(screen.getByRole("status")).toHaveTextContent(formatMatchClock(480));
    // jsdom fires change through fireEvent semantics inside userEvent's
    // pointer model poorly for range inputs — set the value directly.
    const { fireEvent } = await import("@testing-library/react");
    fireEvent.change(scrubber, { target: { value: "600" } });
    expect(screen.getByRole("status")).toHaveTextContent(formatMatchClock(510));
  });

  it("jumps the scrubber to a clicked mark", async () => {
    renderView();
    await screen.findByRole("img", { name: /Мапа епізоду/ });
    await userEvent.click(
      screen.getByRole("button", { name: /початок вибуху/ }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(formatMatchClock(504));
  });

  it("plays through mocked animation frames and pauses cleanly", async () => {
    // rAF is MOCKED (the spec's own criterion): jsdom's timer-backed real
    // one firing mid-test is exactly the latent-flake class the per-package
    // testTimeout exists to fight. Frames are driven by hand instead.
    let queued: FrameRequestCallback | undefined;
    const raf = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        queued = cb;
        return 1;
      });
    const caf = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {});
    try {
      renderView();
      const play = await screen.findByRole("button", { name: "Відтворити" });
      await userEvent.click(play);
      expect(screen.getByRole("button", { name: "Пауза" })).toBeInTheDocument();

      // Two hand-driven frames one second apart: 570 → 571 on the clock.
      const { act } = await import("@testing-library/react");
      act(() => queued?.(1000));
      act(() => queued?.(2000));
      expect(screen.getByRole("status")).toHaveTextContent(
        formatMatchClock(481),
      );

      await userEvent.click(screen.getByRole("button", { name: "Пауза" }));
      expect(
        screen.getByRole("button", { name: "Відтворити" }),
      ).toBeInTheDocument();
      expect(caf).toHaveBeenCalled();
    } finally {
      raf.mockRestore();
      caf.mockRestore();
    }
  });

  it("says why there is nothing to play when positions were never banked", async () => {
    vi.mocked(api.fetchReconstruction).mockResolvedValue({
      coverage: "no-positions",
      episodes: [],
    });
    renderView();
    expect(
      await screen.findByText(/позиції не забанковані/),
    ).toBeInTheDocument();
  });
});
