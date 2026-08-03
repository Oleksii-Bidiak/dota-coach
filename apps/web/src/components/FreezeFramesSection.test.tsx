import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { FreezeFramesSection } from "./FreezeFramesSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchFreezeFrames: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8890274107;

/** Ten positions: Ogre (self, radiant), 4 allies, 5 enemies led by Mirana. */
function positions(): api.FreezeFramePosition[] {
  const at = (heroId: number, over: Partial<api.FreezeFramePosition> = {}) => ({
    heroId,
    heroName: `Hero ${heroId}`,
    isRadiant: heroId < 50,
    isSelf: false,
    x: 0.3,
    y: 0.4,
    ...over,
  });
  return [
    at(84, { heroName: "Ogre Magi", isRadiant: true, isSelf: true }),
    at(2),
    at(3),
    at(4),
    at(5),
    at(51, { heroName: "Mirana", isRadiant: false }),
    at(52),
    at(53),
    at(54),
    at(55),
  ];
}

const response = (
  over: Partial<api.FreezeFramesResponse> = {},
): api.FreezeFramesResponse => ({
  coverage: "ok",
  frames: [
    {
      deathTimeSeconds: 200,
      frameTimeSeconds: 195,
      victimHeroId: 84,
      victimHeroName: "Ogre Magi",
      killerHeroId: 51,
      killerHeroName: "Mirana",
      positions: positions(),
    },
    {
      // No attacker recorded for this death — no killer, never guessed.
      deathTimeSeconds: 434,
      frameTimeSeconds: 429,
      victimHeroId: 84,
      victimHeroName: "Ogre Magi",
      positions: positions(),
    },
  ],
  ...over,
});

const renderSection = () =>
  renderWithProviders(
    <LocaleProvider>
      <FreezeFramesSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );

const querySection = () => screen.queryByRole("region", { name: "Стоп-кадри" });

beforeEach(() => {
  vi.mocked(api.fetchFreezeFrames).mockResolvedValue(response());
});

describe("FreezeFramesSection — query states", () => {
  it("renders nothing while loading — a companion never blocks the report", async () => {
    let release: ((value: api.FreezeFramesResponse) => void) | undefined;
    vi.mocked(api.fetchFreezeFrames).mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    renderSection();

    expect(querySection()).not.toBeInTheDocument();
    release?.(response());
    expect(
      await screen.findByRole("region", { name: "Стоп-кадри" }),
    ).toBeInTheDocument();
  });

  it("renders nothing on error — deliberate silence, not a gap: an error banner for a nice-to-have would be noise under the report", async () => {
    vi.mocked(api.fetchFreezeFrames).mockRejectedValue(
      new api.ApiError("INTERNAL", "boom", 500),
    );
    renderSection();

    await waitFor(() =>
      expect(api.fetchFreezeFrames).toHaveBeenCalledWith(STEAM_ID, MATCH_ID),
    );
    expect(querySection()).not.toBeInTheDocument();
  });

  it("renders NO section for coverage no-playback — the normal case for a non-corpus player", async () => {
    vi.mocked(api.fetchFreezeFrames).mockResolvedValue({
      coverage: "no-playback",
      frames: [],
    });
    renderSection();

    await waitFor(() =>
      expect(api.fetchFreezeFrames).toHaveBeenCalledWith(STEAM_ID, MATCH_ID),
    );
    expect(querySection()).not.toBeInTheDocument();
  });

  it("renders an honest note for coverage no-deaths — this player HAS capture, so silence would read as a broken section", async () => {
    vi.mocked(api.fetchFreezeFrames).mockResolvedValue({
      coverage: "no-deaths",
      frames: [],
    });
    renderSection();
    const section = await screen.findByRole("region", { name: "Стоп-кадри" });

    // Disjunctive by contract: "no-deaths" also covers a death whose frame was
    // skipped for a missing position, so the note may not claim which happened.
    expect(within(section).getByRole("status")).toHaveTextContent(
      "Стоп-кадрів для цього матчу немає: або смертей на лінії не було, або на той момент бракує позицій.",
    );
    expect(within(section).queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("FreezeFramesSection — the reveal contract", () => {
  it("shows each frame with its moment, question, and NO enemies in the DOM", async () => {
    renderSection();
    const section = await screen.findByRole("region", { name: "Стоп-кадри" });

    // Both frames, addressed by their captions (times from the payload).
    expect(
      within(section).getByText("3:15 — за 5 секунд до твоєї смерті"),
    ).toBeInTheDocument();
    expect(
      within(section).getByText("7:09 — за 5 секунд до твоєї смерті"),
    ).toBeInTheDocument();

    const map = within(section).getByRole("img", { name: "Мінімапа на 3:15" });
    expect(
      within(map).getByRole("img", { name: "Ogre Magi (ти)" }),
    ).toBeInTheDocument();
    // Absent, not hidden: an enemy dot styled invisible would still answer
    // the question through dev tools.
    expect(
      within(map).queryByRole("img", { name: /ворог/ }),
    ).not.toBeInTheDocument();
    expect(within(map).getAllByRole("img")).toHaveLength(5); // self + 4 allies

    expect(
      within(section).getAllByText("Де в цей момент були вороги?"),
    ).toHaveLength(2);
  });

  it("reveals enemies + killer for THAT frame only, and announces it", async () => {
    renderSection();
    const section = await screen.findByRole("region", { name: "Стоп-кадри" });

    await userEvent.click(
      within(section).getAllByRole("button", { name: "Показати" })[0]!,
    );

    const revealed = within(section).getByRole("img", {
      name: "Мінімапа на 3:15",
    });
    expect(within(revealed).getAllByRole("img")).toHaveLength(10);
    // The killer is distinguishable by its accessible label, not colour alone.
    expect(
      within(revealed).getByRole("img", {
        name: "Mirana (ворог, забрав вбивство)",
      }),
    ).toBeInTheDocument();
    expect(within(section).getByRole("status")).toHaveTextContent(
      "Вороги показані. Вбивство забрав Mirana.",
    );

    // The second frame keeps its own question — reveal state is per frame.
    const other = within(section).getByRole("img", {
      name: "Мінімапа на 7:09",
    });
    expect(within(other).getAllByRole("img")).toHaveLength(5);
    expect(
      within(section).getByRole("button", { name: "Показати" }),
    ).toBeInTheDocument();
  });

  it("a frame without a recorded killer reveals plain enemies and no killer line", async () => {
    renderSection();
    const section = await screen.findByRole("region", { name: "Стоп-кадри" });

    await userEvent.click(
      within(section).getAllByRole("button", { name: "Показати" })[1]!,
    );

    const map = within(section).getByRole("img", { name: "Мінімапа на 7:09" });
    expect(
      within(map).getByRole("img", { name: "Mirana (ворог)" }),
    ).toBeInTheDocument();
    expect(
      within(map).queryByRole("img", { name: /забрав вбивство/ }),
    ).not.toBeInTheDocument();
    expect(within(section).getByRole("status")).toHaveTextContent(
      /^Вороги показані\.$/,
    );
  });
});
