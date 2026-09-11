import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { AppShell, type ShellNavItem } from "./AppShell";

const SURFACES: ShellNavItem[] = [
  { id: "matches", label: "Вхід і матчі", href: "#/" },
  { id: "progress", label: "Прогрес і фокус", href: "#/progress" },
  { id: "subscription", label: "Підписка", href: "#/subscription" },
];

const VIEWS: ShellNavItem[] = [
  { id: "report", label: "Звіт", href: "#/match/8865035960/report" },
  { id: "timeline", label: "Хронологія", href: "#/match/8865035960/timeline" },
];

const SURFACES_LABEL = "Розділи застосунку";
const VIEWS_LABEL = "Ракурси матчу";

describe("AppShell", () => {
  it("works with no views at all — three of the app's surfaces have none", () => {
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Вхід і матчі"
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
      >
        <p>вміст поверхні</p>
      </AppShell>,
    );

    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(
      screen.queryByRole("navigation", { name: VIEWS_LABEL }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("вміст поверхні");
  });

  it("names both navigations once views exist", () => {
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Матч 8865035960"
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
        views={VIEWS}
        currentViewId="report"
        viewsLabel={VIEWS_LABEL}
      >
        <p>ракурс</p>
      </AppShell>,
    );

    expect(screen.getAllByRole("navigation")).toHaveLength(2);
    expect(
      screen.getByRole("navigation", { name: SURFACES_LABEL }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: VIEWS_LABEL }),
    ).toBeInTheDocument();
  });

  it("marks exactly one destination current in each navigation", () => {
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Матч 8865035960"
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
        views={VIEWS}
        currentViewId="report"
        viewsLabel={VIEWS_LABEL}
      >
        <p>ракурс</p>
      </AppShell>,
    );

    expect(
      screen.getByRole("link", { name: "Вхід і матчі", current: "page" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Звіт", current: "page" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { current: "page" })).toHaveLength(2);
  });

  it("marks nothing current on a page that is not a surface", () => {
    // The curriculum: reachable while signed out, and not one of the three
    // surfaces. Highlighting an arbitrary one would be a lie about where you are.
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Знання гри"
        surfaces={SURFACES}
        surfacesLabel={SURFACES_LABEL}
      >
        <p>тема</p>
      </AppShell>,
    );

    expect(screen.queryAllByRole("link", { current: "page" })).toHaveLength(0);
    expect(screen.getAllByRole("link")).toHaveLength(SURFACES.length);
  });

  it("renders the screen name as the page's only top-level heading", () => {
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Підписка"
        surfaces={SURFACES}
        currentSurfaceId="subscription"
        surfacesLabel={SURFACES_LABEL}
      >
        <p>вміст</p>
      </AppShell>,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Підписка" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("puts nothing of its own in the actions slot", () => {
    // The slot is how the locale toggle rides the rail today and how the theme
    // toggle will ride it (SPEC-0063) without this component's API changing.
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Вхід і матчі"
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
        actions={<button type="button">укр</button>}
      >
        <p>вміст</p>
      </AppShell>,
    );

    expect(screen.getByRole("button", { name: "укр" })).toBeInTheDocument();
  });

  it("refuses to compile a view row without an accessible name", () => {
    // Not a runtime assertion — `pnpm typecheck` is what checks this line, and
    // it goes red if the `@ts-expect-error` stops being an error. Two unlabelled
    // `nav` landmarks on one page are indistinguishable to a screen reader, so
    // the union in AppShell.tsx makes forgetting the label impossible rather
    // than merely reviewable.
    const missingLabel = (
      // @ts-expect-error `views` without `viewsLabel` and `currentViewId`
      <AppShell
        wordmark="DOTACOACH"
        screenName="Матч 8865035960"
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
        views={VIEWS}
      >
        <p>ракурс</p>
      </AppShell>
    );

    expect(missingLabel).toBeDefined();
  });

  it("shows the context line and the chips it is given", () => {
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Матч 8865035960"
        context="52:16 · POS2 · ARCHON"
        chips={[{ label: "Поразка", tone: "negative" }]}
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
      >
        <p>ракурс</p>
      </AppShell>,
    );

    expect(screen.getByText("52:16 · POS2 · ARCHON")).toBeInTheDocument();
    expect(screen.getByText("Поразка")).toBeInTheDocument();
  });
});
describe("AppShell — the second view row and the band that stays (founder ruling 2026-09-11)", () => {
  const TOP_VIEWS = [
    { id: "scoreboard", label: "Табло", href: "#/match/1/scoreboard" },
    { id: "details", label: "Подробиці", href: "#/match/1/effects" },
  ];
  const SUB_VIEWS = [
    { id: "effects", label: "Ефекти", href: "#/match/1/effects" },
    { id: "damage", label: "Шкода", href: "#/match/1/damage" },
  ];

  function renderShell(
    extra: Partial<{
      subViews: typeof SUB_VIEWS;
      currentSubViewId: string;
      subViewsLabel: string;
      pinned: React.ReactNode;
    }> = {},
  ) {
    render(
      <AppShell
        wordmark="DOTACOACH"
        screenName="Матч 1"
        surfaces={SURFACES}
        currentSurfaceId="matches"
        surfacesLabel={SURFACES_LABEL}
        views={TOP_VIEWS}
        currentViewId="details"
        viewsLabel="Ракурси матчу"
        {...(extra as Record<string, never>)}
      >
        <p>вміст</p>
      </AppShell>,
    );
  }

  it("names the two navigations differently, so a screen reader can tell them apart", () => {
    renderShell({
      subViews: SUB_VIEWS,
      currentSubViewId: "effects",
      subViewsLabel: "Подробиці матчу",
    });

    const top = screen.getByRole("navigation", { name: "Ракурси матчу" });
    const sub = screen.getByRole("navigation", { name: "Подробиці матчу" });
    expect(
      within(top).getByRole("link", { name: "Подробиці" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(sub).getByRole("link", { name: "Ефекти" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Two rows, two marks — the top says WHICH GROUP you are in and the sub
    // says which member. Both are true at once, which is the whole shape.
    expect(screen.getAllByRole("link", { current: "page" })).toHaveLength(3);
  });

  it("renders whatever the caller pins, beside the sub-row rather than under it", () => {
    renderShell({
      subViews: SUB_VIEWS,
      currentSubViewId: "effects",
      subViewsLabel: "Подробиці матчу",
      pinned: <button type="button">Лінза</button>,
    });

    expect(screen.getByRole("button", { name: "Лінза" })).toBeInTheDocument();
  });

  it("pins controls even with no second navigation — the slot does not depend on the row", () => {
    renderShell({ pinned: <button type="button">Лінза</button> });

    expect(screen.getByRole("button", { name: "Лінза" })).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Подробиці матчу" }),
    ).not.toBeInTheDocument();
  });

  it("adds no band at all to a screen that asked for neither", () => {
    renderShell();

    // A screen with nothing to pin is byte-identical to what it was before
    // the slot existed — an empty sticky strip would be a promise of
    // controls that are not there, which is the same defect the views row
    // already refuses to commit.
    expect(
      screen.queryByRole("navigation", { name: "Подробиці матчу" }),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("navigation")).toHaveLength(2);
  });
});
