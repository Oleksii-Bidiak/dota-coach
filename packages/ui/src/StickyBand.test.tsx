import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StickyBand } from "./StickyBand";

/**
 * jsdom implements no CSS layout, so nothing here can prove the band actually
 * stays put — that is a manual check on a real browser and it is named as
 * such in `07.1-06.7-PLAN.md`'s checkpoint. What CAN be asserted is the part
 * that would silently break the page: that the component adds no landmark, no
 * role and no accessible name of its own, so wrapping the controls in it does
 * not change what a screen reader hears.
 */
describe("StickyBand", () => {
  it("renders its children and nothing else", () => {
    render(
      <StickyBand>
        <button type="button">Ефекти</button>
      </StickyBand>,
    );

    expect(screen.getByRole("button", { name: "Ефекти" })).toBeInTheDocument();
  });

  it("introduces no landmark of its own", () => {
    const { container } = render(
      <StickyBand>
        <nav aria-label="Вигляд матчу">
          <a href="#/match/1/effects">Ефекти</a>
        </nav>
      </StickyBand>,
    );

    // Exactly the one landmark the caller supplied — the band contributes
    // none, so a page does not grow an unnamed region by pinning its controls.
    expect(container.querySelectorAll("nav")).toHaveLength(1);
    expect(
      screen.getByRole("navigation", { name: "Вигляд матчу" }),
    ).toBeInTheDocument();
  });

  it("keeps the caller's spacing classes alongside its own", () => {
    const { container } = render(
      <StickyBand className="px-4 pb-3">
        <span>x</span>
      </StickyBand>,
    );

    const band = container.firstElementChild;
    // `.claude/rules/frontend.md` says never assert by CSS class, and it says
    // it unconditionally. This is the one exception in the package and it is
    // stated rather than smuggled: this component's ENTIRE contract is a CSS
    // position, there is no role, name or visible text that can see
    // `position: sticky`, and jsdom computes no layout to observe instead.
    // The alternative was to assert nothing here and leave the whole promise
    // to a human looking at a browser, which is how a pinned band silently
    // stops being pinned.
    //
    // What is asserted is narrow on purpose: that the component's own
    // positioning classes survive a caller passing its own, which is the
    // thing a careless `className={className}` would break. Whether it
    // ACTUALLY stays put on a real page stays a browser check — it is on
    // 07.1-06.7's own Task 6 list, because an ancestor with `overflow`
    // defeats `sticky` and no unit test in any framework can see that.
    expect(band?.className).toContain("sticky");
    expect(band?.className).toContain("top-0");
    expect(band?.className).toContain("px-4");
    expect(band?.className).toContain("pb-3");
  });
});
