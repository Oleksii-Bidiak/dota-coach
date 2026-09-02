import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { DamageSection } from "./DamageSection";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchMatchDamage: vi.fn(),
}));

const STEAM_ID = 1088267496;
const MATCH_ID = 8916184791;

function hero(over: Partial<api.DamageHero> = {}): api.DamageHero {
  return {
    heroId: 8,
    heroName: "Juggernaut",
    // Radiant by default (01.5-06) — the DataTable adoption groups by side,
    // and a fixture with no side would land in the "unsided" fallback
    // reserved for a malformed roster, which is not what these cases mean
    // to exercise.
    isRadiant: true,
    total: 13963,
    dealtToHeroes: 13963,
    fromOwnedUnits: 0,
    selfInflicted: 0,
    takenFromHeroes: 16387,
    dealtToBuildings: 0,
    dealtToOther: 54460,
    dealtToIllusions: 1713,
    bySource: [
      { inflictor: "PLAIN_ATTACK", value: 22448, events: 300 },
      { inflictor: "juggernaut_blade_dance", value: 900, events: 12 },
    ],
    ...over,
  };
}

function render() {
  return renderWithProviders(
    <LocaleProvider>
      <DamageSection steamAccountId={STEAM_ID} matchId={MATCH_ID} />
    </LocaleProvider>,
  );
}

describe("DamageSection", () => {
  it("renders every player of the match", async () => {
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "ok",
      heroes: [hero(), hero({ heroId: 31, heroName: "Lich" })],
      unattributed: [],
      events: 28098,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(within(section).getByText("Juggernaut")).toBeInTheDocument();
    expect(within(section).getByText("Lich")).toBeInTheDocument();
  });

  it("names the absent stream instead of rendering an empty table", async () => {
    // The distinction the read edge carries from the parser to the screen: a
    // Dota match with no damage does not exist, so an empty table here would be
    // a lie about the game rather than a gap in our data. Today this is the
    // COMMON case — the stream is forward-only.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "no-damage-stream",
      heroes: [],
      unattributed: [],
      events: 0,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(
      within(section).getByText(/потік шкоди не забанковано/),
    ).toBeInTheDocument();
    expect(within(section).queryByText("Juggernaut")).not.toBeInTheDocument();
  });

  it("shows what we cannot credit to a hero, with the reason (REPORT-07)", async () => {
    // The honesty block, on the page rather than in a comment. Since SPEC-0058
    // illusions and owned wards already credit their owner, so this is no
    // longer a statement about the vendor's own reach — it names what OUR
    // join still cannot follow (chiefly a dominated neutral creep whose
    // owner changed mid-match), rather than blaming the vendor for a bucket
    // it has already mostly resolved.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "ok",
      heroes: [hero()],
      unattributed: [
        { unit: "npc_dota_creep_badguys_melee", value: 18018, events: 640 },
      ],
      events: 28098,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(
      within(section).getByText(/не можемо приписати герою/),
    ).toBeInTheDocument();
    expect(
      within(section).getByText(/creep badguys melee/),
    ).toBeInTheDocument();
    expect(
      within(section).getByText(/домінований нейтрал/),
    ).toBeInTheDocument();
  });

  it("shows self-damage only for the hero who has it", async () => {
    // Pudge's Rot is the reason this column exists — and eight of ten heroes
    // showing "0" would be noise around the one number worth seeing.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "ok",
      heroes: [
        hero({ heroId: 14, heroName: "Pudge", selfInflicted: 9441 }),
        hero(),
      ],
      unattributed: [],
      events: 28098,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(within(section).getAllByText(/По собі/)).toHaveLength(1);
    // The separator is the LOCALE's, not ours — uk renders a narrow space —
    // so the assertion tolerates any of them rather than pinning en-US commas.
    expect(within(section).getByText(/9\D441/)).toBeInTheDocument();
  });

  it("shows illusion damage only where there is any", async () => {
    // Banked, excluded from `dealtToHeroes` — which is what makes that column
    // equal Valve's counter — and therefore a number that would be silently
    // gone from the only screen a person reads if nobody rendered it. Review
    // caught exactly that, before this test existed.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "ok",
      heroes: [
        hero({ heroId: 41, heroName: "Faceless Void", dealtToIllusions: 2007 }),
        hero({ dealtToIllusions: 0 }),
      ],
      unattributed: [],
      events: 28098,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(within(section).getAllByText(/По ілюзіях/)).toHaveLength(1);
    expect(within(section).getByText(/2\D007/)).toBeInTheDocument();
  });

  it("shows the summon breakdown only for a hero who owns units", async () => {
    // The whole of SPEC-0048 on the screen: the shaman's client says 6,640, and
    // the two rows underneath say which half his own hands did. A hero who owns
    // nothing renders no breakdown line at all — the same rule the illusion and
    // self-damage rows follow.
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "ok",
      heroes: [
        hero({
          heroId: 27,
          heroName: "Shadow Shaman",
          total: 6640,
          dealtToHeroes: 3843,
          fromOwnedUnits: 2797,
        }),
        hero(),
      ],
      unattributed: [],
      events: 28098,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(within(section).getAllByText(/Від його юнітів/)).toHaveLength(1);
    expect(within(section).getByText(/2\D797/)).toBeInTheDocument();
    // And the client's number leads, for both heroes.
    expect(within(section).getByText(/6\D640/)).toBeInTheDocument();
    // The label is a table HEADER now (01.5-06's DataTable adoption) — it
    // names the column once for the whole side, not once per hero the way
    // the old <dl> layout repeated it.
    expect(within(section).getAllByText(/По героях, разом/)).toHaveLength(1);
  });

  it("names the damage source instead of showing Valve's key", async () => {
    // The beta blocker, on the screen: `juggernaut_blade_dance` was what a
    // person saw. Both branches are asserted together because the fallback is
    // the half that must survive — a key absent from the table renders as the
    // key, never as an invented label (SPEC-0047).
    vi.mocked(api.fetchMatchDamage).mockResolvedValue({
      coverage: "ok",
      heroes: [
        hero({
          bySource: [
            { inflictor: "juggernaut_blade_dance", value: 900, events: 12 },
            { inflictor: "item_blink", value: 800, events: 4 },
            { inflictor: "not_a_real_key", value: 700, events: 3 },
          ],
        }),
      ],
      unattributed: [],
      events: 28098,
    });

    render();

    const section = await screen.findByRole("region", { name: /Шкода/ });
    expect(within(section).getByText(/Blade Dance/)).toBeInTheDocument();
    expect(within(section).getByText(/Blink Dagger/)).toBeInTheDocument();
    expect(within(section).getByText(/not a real key/)).toBeInTheDocument();
    expect(
      within(section).queryByText(/juggernaut_blade_dance/),
    ).not.toBeInTheDocument();
  });

  it("renders nothing at all while the query is loading", async () => {
    // Pinned as today's behaviour and as a GAP: a section that vanishes and
    // reappears is not a loading state. The fix belongs with a shared skeleton,
    // not in this component alone.
    let resolve: (value: api.MatchDamageResponse) => void = () => {};
    vi.mocked(api.fetchMatchDamage).mockReturnValue(
      new Promise<api.MatchDamageResponse>((r) => {
        resolve = r;
      }),
    );

    render();

    expect(screen.queryByRole("region", { name: /Шкода/ })).toBeNull();
    resolve({ coverage: "ok", heroes: [hero()], unattributed: [], events: 1 });
    await waitFor(() =>
      expect(screen.getByRole("region", { name: /Шкода/ })).toBeDefined(),
    );
  });

  it("renders nothing when the request fails", async () => {
    // Also a pinned gap: the damage view is a companion, so a failure hides it
    // rather than breaking the report. A user-visible error message is the
    // right fix and it belongs to a shared pattern.
    vi.mocked(api.fetchMatchDamage).mockRejectedValue(new Error("boom"));

    render();

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: /Шкода/ })).toBeNull(),
    );
  });
});
