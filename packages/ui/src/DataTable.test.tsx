import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { DataTable, type DataColumn } from "./DataTable";

interface Row {
  id: string;
  name: string;
  value: number;
}

const ROWS: Row[] = [
  { id: "a", name: "Alpha", value: 1 },
  { id: "b", name: "Bravo", value: 2 },
];

const COLUMNS: DataColumn<Row>[] = [
  { key: "name", label: "Name", render: (row) => row.name },
  { key: "value", label: "Value", render: (row) => String(row.value) },
];

function renderTable(withExpansion: boolean) {
  return render(
    <DataTable
      label="Test table"
      columns={COLUMNS}
      rows={ROWS}
      rowKey={(row) => row.id}
      empty="Nothing here"
      expansion={
        withExpansion
          ? {
              renderExpansion: (row) => <p>Details for {row.name}</p>,
              expandLabel: (row) => `Expand ${row.name}`,
            }
          : undefined
      }
    />,
  );
}

describe("DataTable — no expansion prop (07.1-06.1 Task 4)", () => {
  it("renders exactly what it rendered before — no disclosure button anywhere", () => {
    renderTable(false);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("Bravo")).toBeInTheDocument();
  });
});

describe("DataTable — the in-place disclosure (07.1-06.1 Task 4)", () => {
  it("renders one disclosure control per row, every row collapsed, each with its own accessible name", () => {
    renderTable(true);

    const alphaButton = screen.getByRole("button", { name: "Expand Alpha" });
    const bravoButton = screen.getByRole("button", { name: "Expand Bravo" });
    expect(alphaButton).toHaveAttribute("aria-expanded", "false");
    expect(bravoButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Details for Alpha")).not.toBeInTheDocument();
    expect(screen.queryByText("Details for Bravo")).not.toBeInTheDocument();
  });

  it("activating a disclosure reveals that row's expansion content and flips its expanded state; activating it again hides it", async () => {
    const user = userEvent.setup();
    renderTable(true);

    const alphaButton = screen.getByRole("button", { name: "Expand Alpha" });
    await user.click(alphaButton);

    expect(alphaButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Details for Alpha")).toBeInTheDocument();
    // The other row's disclosure is untouched by this one's activation.
    expect(
      screen.getByRole("button", { name: "Expand Bravo" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Details for Bravo")).not.toBeInTheDocument();

    await user.click(alphaButton);
    expect(alphaButton).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Details for Alpha")).not.toBeInTheDocument();
  });
});

describe("DataTable — the hidden caption (07.1-06.2 Task 4, defect one — the heading printed twice)", () => {
  it("still exposes an accessible name via the caption when it is not painted", () => {
    render(
      <DataTable
        label="Test table"
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
        empty="Nothing here"
        hideCaption
      />,
    );

    expect(
      screen.getByRole("table", { name: "Test table" }),
    ).toBeInTheDocument();
    // Visible text is unaffected — only the caption's own paint is hidden.
    expect(screen.getByText("Alpha")).toBeInTheDocument();
  });

  it("paints the caption exactly as before when hideCaption is absent", () => {
    render(
      <DataTable
        label="Test table"
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
        empty="Nothing here"
      />,
    );

    expect(
      screen.getByRole("table", { name: "Test table" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Test table")).not.toHaveClass("sr-only");
  });
});

describe("DataTable — the per-row expansion predicate (07.1-06.2 Task 4, defect two — a disclosure that opens onto nothing)", () => {
  it("with no predicate, every row still gets a disclosure — an existing consumer is unchanged", () => {
    renderTable(true);

    expect(
      screen.getByRole("button", { name: "Expand Alpha" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Expand Bravo" }),
    ).toBeInTheDocument();
  });

  it("with a predicate rejecting one row, that row has no control while its sibling does", () => {
    render(
      <DataTable
        label="Test table"
        columns={COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
        empty="Nothing here"
        expansion={{
          renderExpansion: (row) => <p>Details for {row.name}</p>,
          expandLabel: (row) => `Expand ${row.name}`,
          canExpand: (row) => row.id !== "a",
        }}
      />,
    );

    expect(
      screen.queryByRole("button", { name: "Expand Alpha" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Expand Bravo" }),
    ).toBeInTheDocument();
    // The rejected row's cell content still renders — only the control is gone.
    expect(screen.getByText("Alpha")).toBeInTheDocument();
  });
});

describe("DataTable — per-instance expansion targets (07.1-06.2 Task 4, defect discovered while reading — no per-table id prefix)", () => {
  it("two tables whose rows share a key produce two distinct expansion targets, each resolving inside its own table", async () => {
    const user = userEvent.setup();
    const sharedExpansion = {
      renderExpansion: (row: Row) => <p>Details for {row.name}</p>,
      expandLabel: (row: Row) => `Expand ${row.name}`,
    };

    render(
      <>
        <DataTable
          label="First table"
          columns={COLUMNS}
          rows={[{ id: "shared", name: "First Alpha", value: 1 }]}
          rowKey={(row) => row.id}
          empty="Nothing here"
          expansion={sharedExpansion}
        />
        <DataTable
          label="Second table"
          columns={COLUMNS}
          rows={[{ id: "shared", name: "Second Alpha", value: 2 }]}
          rowKey={(row) => row.id}
          empty="Nothing here"
          expansion={sharedExpansion}
        />
      </>,
    );

    const firstTable = screen.getByRole("table", { name: "First table" });
    const secondTable = screen.getByRole("table", { name: "Second table" });
    const firstButton = screen.getByRole("button", {
      name: "Expand First Alpha",
    });
    const secondButton = screen.getByRole("button", {
      name: "Expand Second Alpha",
    });

    await user.click(firstButton);
    await user.click(secondButton);

    // Each opened panel resolves INSIDE its own table — never the other's —
    // asserted through accessible text scoped by `within`, never a raw id
    // lookup: the first table's own expansion content is found within it
    // and absent from the second, and vice versa.
    expect(
      within(firstTable).getByText("Details for First Alpha"),
    ).toBeInTheDocument();
    expect(
      within(secondTable).queryByText("Details for First Alpha"),
    ).not.toBeInTheDocument();
    expect(
      within(secondTable).getByText("Details for Second Alpha"),
    ).toBeInTheDocument();
    expect(
      within(firstTable).queryByText("Details for Second Alpha"),
    ).not.toBeInTheDocument();

    // The two disclosures still point at two DIFFERENT targets — the
    // per-instance id prefix, checked via the accessible relationship
    // itself rather than by reading raw DOM ids.
    expect(firstButton.getAttribute("aria-controls")).not.toBe(
      secondButton.getAttribute("aria-controls"),
    );
  });
});

describe("DataTable — the selected column mark (07.1-06.3 Task 1)", () => {
  it("announces a selected column's header via aria-current, and leaves an unselected header with no such attribute", () => {
    const columnsWithSelection: DataColumn<Row>[] = [
      { key: "name", label: "Name", render: (row) => row.name },
      {
        key: "value",
        label: "Value",
        render: (row) => String(row.value),
        selected: true,
      },
    ];
    render(
      <DataTable
        label="Test table"
        columns={columnsWithSelection}
        rows={ROWS}
        rowKey={(row) => row.id}
        empty="Nothing here"
      />,
    );

    // Found by the accessible query the acceptance criteria names — never a
    // CSS class or DOM structure.
    expect(
      screen.getByRole("columnheader", { name: "Value", current: true }),
    ).toBeInTheDocument();
    // A mark everything carries marks nothing: the SAME query rejects the
    // unselected header, and the header carries no aria-current at all.
    expect(
      screen.queryByRole("columnheader", { name: "Name", current: true }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Name" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("with no column marked selected, no header carries aria-current — every existing caller renders unchanged", () => {
    renderTable(true);

    for (const header of screen.getAllByRole("columnheader")) {
      expect(header).not.toHaveAttribute("aria-current");
    }
  });
});

describe("DataTable — a portrait heading and the row rule (07.1-06.6)", () => {
  const PORTRAIT_COLUMNS: DataColumn<Row>[] = [
    { key: "name", label: "Name", render: (row) => row.name },
    {
      key: "doom",
      // A hero column headed by art rather than by «SHADOW FIEND» wrapped
      // over two ragged lines — the column still has to say its own name.
      label: <span aria-hidden="true">▣</span>,
      labelText: "Doom",
      render: (row) => String(row.value),
    },
  ];

  function renderWithPortraitHeading(rule?: "grid" | "rows") {
    return render(
      <DataTable
        label="Test table"
        columns={PORTRAIT_COLUMNS}
        rows={ROWS}
        rowKey={(row) => row.id}
        empty="Nothing here"
        rule={rule}
      />,
    );
  }

  it("names a non-text column by its labelText, so the column is still a column to a screen reader", () => {
    renderWithPortraitHeading();
    expect(
      screen.getByRole("columnheader", { name: "Doom" }),
    ).toBeInTheDocument();
  });

  it("leaves a text heading to speak for itself — no aria-label that could drift from what is painted", () => {
    renderWithPortraitHeading();
    const heading = screen.getByRole("columnheader", { name: "Name" });
    expect(heading).not.toHaveAttribute("aria-label");
  });

  it("exposes exactly the same table to a reader under either rule — the change is ink, never structure", () => {
    const grid = renderWithPortraitHeading("grid");
    const gridShape = screen.getAllByRole("row").map((row) => row.textContent);
    const gridHeadings = screen
      .getAllByRole("columnheader")
      .map((cell) => cell.getAttribute("aria-label") ?? cell.textContent);
    grid.unmount();

    renderWithPortraitHeading("rows");
    expect(screen.getAllByRole("row").map((row) => row.textContent)).toEqual(
      gridShape,
    );
    expect(
      screen
        .getAllByRole("columnheader")
        .map((cell) => cell.getAttribute("aria-label") ?? cell.textContent),
    ).toEqual(gridHeadings);
  });
});
