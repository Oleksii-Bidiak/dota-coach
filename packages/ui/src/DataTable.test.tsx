import { render, screen } from "@testing-library/react";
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
