import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { VerdictBand } from "./VerdictBand";

describe("VerdictBand", () => {
  it("renders one labelled region with the match-header line, the headline and the narrative", () => {
    render(
      <VerdictBand
        label="Вердикт"
        matchHeaderText="Матч 123 · pos3 · crusader"
        headlineText="Deaths fed the enemy's tempo"
        narrative="Template narrative."
        cells={[]}
      />,
    );
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(
      within(region).getByRole("heading", {
        name: "Матч 123 · pos3 · crusader",
      }),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("heading", {
        name: "Deaths fed the enemy's tempo",
      }),
    ).toBeInTheDocument();
    expect(within(region).getByText("Template narrative.")).toBeInTheDocument();
  });

  it("renders no headline heading when none is given — never `undefined` text", () => {
    render(
      <VerdictBand
        label="Вердикт"
        matchHeaderText="Матч 123 · без рангу"
        narrative="Template narrative."
        cells={[]}
      />,
    );
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(within(region).queryByText("undefined")).toBeNull();
  });

  it("renders the stat strip cells it is given", () => {
    render(
      <VerdictBand
        label="Вердикт"
        matchHeaderText="Матч 123"
        narrative="n"
        cells={[{ label: "CS @10", value: "23" }]}
      />,
    );
    const region = screen.getByRole("region", { name: "Вердикт" });
    expect(within(region).getByText("CS @10")).toBeInTheDocument();
    expect(within(region).getByText("23")).toBeInTheDocument();
  });
});
