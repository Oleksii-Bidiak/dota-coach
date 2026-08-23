import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { InsightCard } from "./InsightCard";

const labels = {
  severity: "ПРОБЛЕМА",
  why: "Чому це сталось",
  action: "Що змінити",
  noMechanism: "Спостереження — механізму немає, тож припису теж немає.",
};

describe("InsightCard — the API this package now owns (SPEC-0083, Plan 07)", () => {
  it("renders the title and evidence", () => {
    render(
      <InsightCard
        title="Deaths fed the enemy's tempo"
        evidence="9 deaths vs ~5 average for crusader on this hero."
        tone="negative"
        labels={labels}
      />,
    );
    expect(
      screen.getByText("Deaths fed the enemy's tempo"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("9 deaths vs ~5 average for crusader on this hero."),
    ).toBeInTheDocument();
  });

  it("a coaching shape (lesson present) shows both headings and their content", () => {
    const { container } = render(
      <InsightCard
        title="Deaths fed the enemy's tempo"
        evidence="9 deaths."
        tone="negative"
        lesson={{
          why: "All 3 laning deaths came from the enemy mid rotating after 4:00.",
          action:
            "Place an observer on the river flank before 2:00 against a roamer.",
        }}
        labels={labels}
      />,
    );
    const row = within(container);
    expect(row.getByText("Чому це сталось")).toBeInTheDocument();
    expect(row.getByText("Що змінити")).toBeInTheDocument();
    expect(
      row.getByText(
        "All 3 laning deaths came from the enemy mid rotating after 4:00.",
      ),
    ).toBeInTheDocument();
    expect(
      row.getByText(
        "Place an observer on the river flank before 2:00 against a roamer.",
      ),
    ).toBeInTheDocument();
  });

  it("an observation shape (no lesson) shows the no-mechanism line, never the lesson headings", () => {
    const { container } = render(
      <InsightCard
        title="Map moved without you"
        evidence="Participated in 23 of 50 team kills (46%)."
        tone="attention"
        labels={labels}
      />,
    );
    const row = within(container);
    expect(row.getByText(labels.noMechanism)).toBeInTheDocument();
    expect(row.queryByText("Чому це сталось")).toBeNull();
    expect(row.queryByText("Що змінити")).toBeNull();
  });

  it("the expanded content is reachable by keyboard — a native <details>/<summary>, no useState", () => {
    const { container } = render(
      <InsightCard
        title="Deaths fed the enemy's tempo"
        evidence="9 deaths."
        tone="negative"
        lesson={{ why: "why", action: "action" }}
        labels={labels}
      />,
    );
    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.querySelector("summary")).not.toBeNull();
    // The lesson content is unconditionally present in the DOM (native
    // disclosure widget) — no click simulation needed to prove it opens in
    // place, and no `<li>` element anywhere in this component's own output.
    expect(container.querySelector("li")).toBeNull();
  });

  it("renders the severity chip and the phase badge when phase is given", () => {
    render(
      <InsightCard
        title="t"
        evidence="e"
        tone="positive"
        phase="laning"
        labels={labels}
      />,
    );
    expect(screen.getByText("ПРОБЛЕМА")).toBeInTheDocument();
    expect(screen.getByText("laning")).toBeInTheDocument();
  });

  it("renders the metric line only when one is given", () => {
    const { rerender } = render(
      <InsightCard title="t" evidence="e" tone="neutral" labels={labels} />,
    );
    expect(screen.queryByText(/vs/)).toBeNull();

    rerender(
      <InsightCard
        title="t"
        evidence="e"
        tone="neutral"
        metricLine="9 vs 5 deaths"
        labels={labels}
      />,
    );
    expect(screen.getByText("9 vs 5 deaths")).toBeInTheDocument();
  });
});
