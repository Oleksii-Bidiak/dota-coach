import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RelationBreakdown } from "./RelationBreakdown";

describe("RelationBreakdown (07.1-06.5 Task 2 — relation per row)", () => {
  it("renders a labelled list with each row's name, share label, and value label as visible text", () => {
    render(
      <RelationBreakdown
        label="Applied to enemies"
        rows={[
          {
            name: "Juggernaut",
            relation: "enemy",
            shareLabel: "41.0%",
            valueLabel: "51",
            share: 0.41,
          },
          {
            name: "Lich",
            relation: "enemy",
            shareLabel: "24.0%",
            valueLabel: "30",
            share: 0.24,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("list", { name: "Applied to enemies" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Juggernaut")).toBeInTheDocument();
    expect(screen.getByText("41.0%")).toBeInTheDocument();
    expect(screen.getByText("51")).toBeInTheDocument();
    expect(screen.getByText("Lich")).toBeInTheDocument();
    expect(screen.getByText("24.0%")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
  });

  it("marks the track as decoration — no progressbar role, since the percentage and value are already real text", () => {
    render(
      <RelationBreakdown
        label="Self-applied"
        rows={[
          {
            name: "Juggernaut",
            relation: "self",
            shareLabel: "100.0%",
            valueLabel: "5",
            share: 1,
          },
        ]}
      />,
    );

    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("renders two rows carrying DIFFERENT relations in the same list, each with its own name and value label — the merged case a component-level relation could not express", () => {
    render(
      <RelationBreakdown
        label="Ability row breakdown"
        rows={[
          {
            name: "Juggernaut",
            relation: "enemy",
            shareLabel: "70.0%",
            valueLabel: "7",
            share: 0.7,
          },
          {
            name: "Lich",
            relation: "ally",
            shareLabel: "30.0%",
            valueLabel: "3",
            share: 0.3,
          },
        ]}
      />,
    );

    const list = screen.getByRole("list", { name: "Ability row breakdown" });
    expect(list.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByText("Juggernaut")).toBeInTheDocument();
    expect(screen.getByText("70.0%")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("Lich")).toBeInTheDocument();
    expect(screen.getByText("30.0%")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    // The two rows' tracks carry DIFFERENT classes — each reads its OWN
    // relation, not one shared by the whole list.
    const items = list.querySelectorAll("li");
    const trackFor = (li: Element) =>
      li.querySelector('[aria-hidden="true"]')!.className;
    expect(trackFor(items[0]!)).not.toBe(trackFor(items[1]!));
  });
});

describe("RelationBreakdown — the phone's narrower row (07.1-06.6)", () => {
  const ROWS = [
    {
      name: "Spectre",
      relation: "enemy" as const,
      shareLabel: "75.0%",
      valueLabel: "18.0 с",
      share: 0.75,
    },
    {
      name: "Jakiro",
      relation: "ally" as const,
      shareLabel: "25.0%",
      valueLabel: "6.0 с",
      share: 0.25,
    },
  ];

  it("keeps the percentage in the accessible name when it stops painting it", () => {
    // 358px does not hold four fields, and the bar already IS the percentage.
    // Dropping it from the ink must not drop it from what a reader hears.
    render(
      <RelationBreakdown label="Розподіл" rows={ROWS} showShare={false} />,
    );
    const list = screen.getByRole("list", { name: "Розподіл" });
    expect(within(list).getByText("75.0%")).toBeInTheDocument();
    expect(within(list).getByText("18.0 с")).toBeInTheDocument();
  });

  it("paints the percentage by default — every caller from before this prop is unchanged", () => {
    render(<RelationBreakdown label="Розподіл" rows={ROWS} />);
    expect(screen.getByText("25.0%")).toBeInTheDocument();
  });

  it("renders a caller's leading node before the target's name", () => {
    render(
      <RelationBreakdown
        label="Розподіл"
        rows={ROWS.map((row) => ({
          ...row,
          leading: <span>{`портрет ${row.name}`}</span>,
        }))}
      />,
    );
    expect(screen.getByText("портрет Spectre")).toBeInTheDocument();
  });
});

describe("RelationBreakdown — the wide layout (07.1-06.7)", () => {
  const ROWS = [
    {
      name: "Shadow Fiend",
      relation: "enemy" as const,
      valueLabel: "41.0",
      countLabel: "4",
      shareLabel: "53%",
      share: 1,
    },
    {
      name: "Lion",
      relation: "enemy" as const,
      valueLabel: "2.2",
      countLabel: "1",
      shareLabel: "3%",
      share: 0.05,
    },
  ];
  const LABELS = {
    target: "Ціль",
    value: "Секунд",
    count: "Разів",
    share: "Частка",
  };

  it("renders a real table a screen reader can navigate", () => {
    render(
      <RelationBreakdown
        label="Doom · розклад по цілях"
        rows={ROWS}
        layout="wide"
        columnLabels={LABELS}
      />,
    );

    const table = screen.getByRole("table", {
      name: "Doom · розклад по цілях",
    });
    expect(
      within(table).getByRole("columnheader", { name: "Секунд" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Разів" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("cell", { name: "Shadow Fiend" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("cell", { name: "41.0" }),
    ).toBeInTheDocument();
  });

  it("omits the count column when no row carries one, rather than printing blanks", () => {
    render(
      <RelationBreakdown
        label="Розклад"
        rows={ROWS.map((row) => ({
          name: row.name,
          relation: row.relation,
          shareLabel: row.shareLabel,
          valueLabel: row.valueLabel,
          share: row.share,
        }))}
        layout="wide"
        columnLabels={{ target: "Ціль", value: "Секунд", share: "Частка" }}
      />,
    );

    expect(
      screen.queryByRole("columnheader", { name: "Разів" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Частка" }),
    ).toBeInTheDocument();
  });

  it("drops the share column when the caller says so", () => {
    render(
      <RelationBreakdown
        label="Розклад"
        rows={ROWS}
        layout="wide"
        showShare={false}
        columnLabels={LABELS}
      />,
    );

    expect(
      screen.queryByRole("columnheader", { name: "Частка" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("cell", { name: "53%" })).not.toBeInTheDocument();
  });

  it("defaults to the phone bars, so every caller before this prop is unchanged", () => {
    render(<RelationBreakdown label="Розклад" rows={ROWS} />);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Розклад" })).toBeInTheDocument();
  });
});
