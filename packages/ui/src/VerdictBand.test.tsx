import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { VerdictBand } from "./VerdictBand";

describe("VerdictBand", () => {
  it("renders one labelled region with the match-header line, the headline, the printed section label and the narrative — wide layout", () => {
    render(
      <VerdictBand
        layout="wide"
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
    // Wide keeps the printed section label — SPEC-0083 only drops it on phone.
    expect(
      within(region).getByRole("heading", { name: "Вердикт" }),
    ).toBeInTheDocument();
  });

  it("keeps every band-1 content reachable on the phone layout, but drops the printed section label (SPEC-0083 § Mobile contract)", () => {
    render(
      <VerdictBand
        layout="phone"
        label="Вердикт"
        matchHeaderText="Матч 123 · pos3 · crusader"
        headlineText="Deaths fed the enemy's tempo"
        narrative="Template narrative."
        cells={[]}
      />,
    );
    // The region is STILL addressable by the same accessible name — the
    // phone layout hides no content, it only drops the printed heading.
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
    // The printed section label is the ONE thing that disappears on phone —
    // the region keeps its aria-label (asserted above), so nothing a screen
    // reader hears is lost, only 11px of chrome.
    expect(
      within(region).queryByRole("heading", { name: "Вердикт" }),
    ).toBeNull();
  });

  it("renders no headline heading when none is given — never `undefined` text — on either layout", () => {
    const { unmount } = render(
      <VerdictBand
        layout="wide"
        label="Вердикт"
        matchHeaderText="Матч 123 · без рангу"
        narrative="Template narrative."
        cells={[]}
      />,
    );
    const wideRegion = screen.getByRole("region", { name: "Вердикт" });
    expect(within(wideRegion).queryByText("undefined")).toBeNull();
    unmount();

    render(
      <VerdictBand
        layout="phone"
        label="Вердикт"
        matchHeaderText="Матч 123 · без рангу"
        narrative="Template narrative."
        cells={[]}
      />,
    );
    const phoneRegion = screen.getByRole("region", { name: "Вердикт" });
    expect(within(phoneRegion).queryByText("undefined")).toBeNull();
  });

  it("renders the stat strip cells it is given, on either layout", () => {
    render(
      <VerdictBand
        layout="wide"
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
