import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ui } from "../i18n";
import type { MatchViewId } from "../routing";
import {
  MatchWindowProvider,
  WINDOWED_VIEW_IDS,
  useMatchWindow,
  type MatchWindowBounds,
} from "./MatchWindowContext";
import { MatchWindowSlider } from "./MatchWindowSlider";

/**
 * Tests `MatchWindowProvider`/`useMatchWindow`/`MatchWindowSlider` directly
 * — this codebase's FIRST page-scoped provider (07.1-PATTERNS.md § No Analog
 * Found) — via a small harness rather than the full `MatchPage.tsx` (which
 * needs `Shell`/`useAccount`/`fetchTeamLayer` mocked and is not itself a
 * declared file of this plan).
 *
 * The conditional this harness models — a view in `WINDOWED_VIEW_IDS` shows
 * the slider, a view outside it does not — MOVED in 07.1-06.7: `MatchPage`
 * used to paint it, and now a windowed view renders `MatchWindowSlider`
 * itself, inside its own pinned band, so the handles stay beside the lens
 * they are read with. `EffectMatrixSection` is the only view that does so,
 * and `WINDOWED_VIEW_IDS` is whatever that constant says — all three detail views since 07.1-08. This sentence has now been wrong twice by enumerating it, so it stops. The promise is unchanged
 * and so is this harness; only who paints it moved, which is why the
 * harness keeps the conditional rather than pretending a copy of
 * `MatchPage`'s markup still exists to copy.
 *
 * No `LocaleProvider` wraps these renders,
 * so `useUiStrings()` falls back to its default (Ukrainian) table — the
 * SAME default `EffectMatrixSection.test.tsx` relies on via `ui.uk`.
 */
const t = ui.uk;

/** A visible, accessible-by-role readout of the committed window — never a
 * data-testid, per `.claude/rules/frontend.md`. */
function CommittedReadout() {
  const { committedWindow } = useMatchWindow();
  return (
    <p role="status" aria-label="committed-window-readout">
      {committedWindow === undefined
        ? "none"
        : `${committedWindow.fromSeconds}-${committedWindow.toSeconds}`}
    </p>
  );
}

function Harness({ viewId }: { viewId: MatchViewId }) {
  return (
    <MatchWindowProvider matchBounds={{ fromSeconds: 0, toSeconds: 100 }}>
      {WINDOWED_VIEW_IDS.includes(viewId) && <MatchWindowSlider />}
      <CommittedReadout />
    </MatchWindowProvider>
  );
}

describe("MatchWindowSlider — the printed (live) bounds", () => {
  it("update on every change event, before the committed value has moved at all", () => {
    render(<Harness viewId="effects" />);

    const fromSlider = screen.getByRole("slider", {
      name: t.matchWindowFromLabel,
    });
    fireEvent.change(fromSlider, { target: { value: "20" } });

    // "0:20" is the live value's printed form — updates synchronously, no
    // debounce, no timer needed.
    expect(screen.getByText("0:20")).toBeInTheDocument();
    // The committed value has NOT moved yet (no timer advanced).
    expect(
      screen.getByRole("status", { name: "committed-window-readout" }),
    ).toHaveTextContent("none");
  });

  it("the start handle can never be moved past the end handle", () => {
    render(<Harness viewId="effects" />);

    const fromSlider = screen.getByRole("slider", {
      name: t.matchWindowFromLabel,
    });
    const toSlider = screen.getByRole("slider", {
      name: t.matchWindowToLabel,
    });

    fireEvent.change(toSlider, { target: { value: "30" } });
    fireEvent.change(fromSlider, { target: { value: "90" } }); // past the end

    expect(fromSlider).toHaveValue("30"); // clamped to the end, not 90
  });

  it("the end handle can never be moved before the start handle", () => {
    render(<Harness viewId="effects" />);

    const fromSlider = screen.getByRole("slider", {
      name: t.matchWindowFromLabel,
    });
    const toSlider = screen.getByRole("slider", {
      name: t.matchWindowToLabel,
    });

    fireEvent.change(fromSlider, { target: { value: "40" } });
    fireEvent.change(toSlider, { target: { value: "10" } }); // before the start

    expect(toSlider).toHaveValue("40"); // clamped to the start, not 10
  });

  it("both handles are reachable by their own accessible name and are keyboard-focusable", () => {
    render(<Harness viewId="effects" />);

    const fromSlider = screen.getByRole("slider", {
      name: t.matchWindowFromLabel,
    });
    const toSlider = screen.getByRole("slider", {
      name: t.matchWindowToLabel,
    });

    fromSlider.focus();
    expect(document.activeElement).toBe(fromSlider);
    toSlider.focus();
    expect(document.activeElement).toBe(toSlider);
    // Native range inputs — keyboard stepping (arrow keys) is the browser's
    // own behaviour on a real <input type="range">, not something this
    // component implements; reachability and a real range role is the
    // property this test can assert in jsdom.
    expect(fromSlider.tagName).toBe("INPUT");
    expect(fromSlider).toHaveAttribute("type", "range");
  });
});

describe("MatchWindowProvider — commit debounce (one request per gesture, not per pixel)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("collapses many rapid change events into exactly ONE committed-window update", () => {
    render(<Harness viewId="effects" />);
    const fromSlider = screen.getByRole("slider", {
      name: t.matchWindowFromLabel,
    });
    const readout = () =>
      screen.getByRole("status", { name: "committed-window-readout" });

    // Many pixels' worth of change events, none of them settled yet.
    fireEvent.change(fromSlider, { target: { value: "5" } });
    fireEvent.change(fromSlider, { target: { value: "10" } });
    fireEvent.change(fromSlider, { target: { value: "15" } });
    fireEvent.change(fromSlider, { target: { value: "20" } });

    expect(readout()).toHaveTextContent("none"); // nothing committed yet

    act(() => {
      vi.advanceTimersByTime(300);
    });

    // Committed exactly once, to the FINAL live value — never a value from
    // one of the intermediate pixels.
    expect(readout()).toHaveTextContent("20-100");
  });
});

describe("MatchWindowSlider — rendering by view (D-07)", () => {
  it("does NOT render on a view that is not in the windowed list", () => {
    render(<Harness viewId="scoreboard" />);

    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  });

  it("renders on a view that IS in the windowed list", () => {
    render(<Harness viewId="effects" />);

    expect(
      screen.getByRole("slider", { name: t.matchWindowFromLabel }),
    ).toBeInTheDocument();
  });
});

describe("MatchWindowProvider — the window survives a view change", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("keeps the committed window when the view switches away and back", () => {
    const { rerender } = render(<Harness viewId="effects" />);
    const fromSlider = screen.getByRole("slider", {
      name: t.matchWindowFromLabel,
    });
    fireEvent.change(fromSlider, { target: { value: "20" } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(
      screen.getByRole("status", { name: "committed-window-readout" }),
    ).toHaveTextContent("20-100");

    // Navigate to a NON-windowed view — the slider disappears, but the
    // PROVIDER stays mounted (it wraps the whole view dispatch in
    // MatchPage.tsx, unconditionally).
    rerender(<Harness viewId="scoreboard" />);
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    expect(
      screen.getByRole("status", { name: "committed-window-readout" }),
    ).toHaveTextContent("20-100");

    // Back to the windowed view — the SAME committed window is still there.
    rerender(<Harness viewId="effects" />);
    expect(
      within(document.body).getByRole("status", {
        name: "committed-window-readout",
      }),
    ).toHaveTextContent("20-100");
  });
});

describe("the slider's extent comes from the stream, not from a typed-in zero (07.1-06.6)", () => {
  /**
   * Founder, 2026-09-06: «0:00 — не є правильно, 0:00 — це гонг, а гра
   * починається раніше». Measured the same day on 8978267656: the
   * `modifiers` stream runs from −89.9 s, so a floor of 0 amputated the
   * whole pre-horn period — the strategy window where the starting items
   * are bought.
   *
   * This pins the PROVIDER's half of the contract: whatever bounds arrive,
   * the untouched window equals them exactly. `MatchPage` supplies them from
   * the effects response's own `bounds`; the api side is pinned in
   * `effectsRoutes.test.ts`.
   */
  it("carries a negative floor through untouched, rather than clamping it to zero", () => {
    const bounds = { fromSeconds: -89.9, toSeconds: 2993.6 };
    const seen: MatchWindowBounds[] = [];

    function Probe() {
      const { liveWindow, committedWindow, matchBounds } = useMatchWindow();
      seen.push(liveWindow);
      // Untouched: no committed window at all, so the request carries none
      // and the server reads the whole stream.
      expect(committedWindow).toBeUndefined();
      expect(matchBounds).toEqual(bounds);
      return null;
    }

    render(
      <MatchWindowProvider matchBounds={bounds}>
        <Probe />
      </MatchWindowProvider>,
    );

    expect(seen[0]).toEqual(bounds);
    expect(seen[0]?.fromSeconds).toBeLessThan(0);
  });
});
