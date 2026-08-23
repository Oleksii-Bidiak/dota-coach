import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FindingsBand } from "./FindingsBand";

describe("FindingsBand", () => {
  it("renders the empty-state sentence, never a blank list, when isEmpty is true", () => {
    render(
      <FindingsBand
        label="Розбір · за важливістю"
        isEmpty
        emptyText="Тут нічого не знайшлося, що варто записати."
      />,
    );
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    expect(within(region).queryAllByRole("listitem")).toHaveLength(0);
    expect(
      within(region).getByText("Тут нічого не знайшлося, що варто записати."),
    ).toBeInTheDocument();
  });

  it("renders the given rows as a list when isEmpty is false", () => {
    render(
      <FindingsBand
        label="Розбір · за важливістю"
        isEmpty={false}
        emptyText="empty"
      >
        <li>Row one</li>
        <li>Row two</li>
      </FindingsBand>,
    );
    const region = screen.getByRole("region", {
      name: "Розбір · за важливістю",
    });
    expect(within(region).getAllByRole("listitem")).toHaveLength(2);
    expect(within(region).queryByText("empty")).toBeNull();
  });
});
