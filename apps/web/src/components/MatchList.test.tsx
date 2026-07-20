import type { MatchSummary } from "@dotacoach/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { MatchList } from "./MatchList";

// RTL auto-cleanup needs test globals; vitest runs without them here.
afterEach(cleanup);

const matches: MatchSummary[] = [
  {
    matchId: 8879735392,
    heroId: 42,
    won: false,
    durationSeconds: 2700,
    startDateTime: 1751500000,
    kills: 8,
    deaths: 9,
    assists: 10,
  },
];

describe("MatchList — hero name + portrait (BACKLOG hero icons)", () => {
  it("shows the real hero name, not a numeric label", () => {
    render(
      <MatchList
        matches={matches}
        selectedMatchId={null}
        onSelect={() => {}}
      />,
    );
    expect(screen.getByText("Wraith King")).toBeDefined();
    expect(screen.queryByText(/#42/)).toBeNull();
  });

  it("renders the portrait from the Valve CDN as a decorative image", () => {
    const { container } = render(
      <MatchList
        matches={matches}
        selectedMatchId={null}
        onSelect={() => {}}
      />,
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe(
      "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/skeleton_king.png",
    );
    expect(img?.getAttribute("alt")).toBe("");
  });

  it("drops the image (name text remains) when the CDN image fails", () => {
    const { container } = render(
      <MatchList
        matches={matches}
        selectedMatchId={null}
        onSelect={() => {}}
      />,
    );
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("Wraith King")).toBeDefined();
  });
});
