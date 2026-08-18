import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ChronologyAxis, type AxisMoment } from "./ChronologyAxis";

function moment(over: Partial<AxisMoment> & { key: string }): AxisMoment {
  return {
    seconds: 60,
    clock: "1:00",
    tone: "neutral",
    level: "supporting",
    title: `title ${over.key}`,
    ...over,
  };
}

describe("ChronologyAxis (SPEC-0075)", () => {
  it("maps the tone onto clock ink, rail line and marker surface", () => {
    const { container } = render(
      <ChronologyAxis
        label="axis"
        moments={[
          moment({ key: "a", tone: "negative", clock: "5:24" }),
          moment({ key: "b", tone: "positive", clock: "5:40", seconds: 80 }),
        ]}
      />,
    );
    // The class IS the meaning (SPEC-0059) — assert tone names, not colours.
    expect(container.innerHTML).toContain("text-negative");
    expect(container.innerHTML).toContain("bg-negative-line");
    expect(container.innerHTML).toContain("bg-negative");
    expect(container.innerHTML).toContain("text-positive");
  });

  it("sizes the marker by level: 9px headline, 7px supporting", () => {
    const { container } = render(
      <ChronologyAxis
        label="axis"
        moments={[
          moment({ key: "head", level: "headline" }),
          moment({ key: "sup", level: "supporting", seconds: 70 }),
        ]}
      />,
    );
    expect(container.innerHTML).toContain("h-[9px]");
    expect(container.innerHTML).toContain("h-[7px]");
  });

  it("renders a headline title in serif at the verdict floor", () => {
    render(
      <ChronologyAxis
        label="axis"
        moments={[moment({ key: "h", level: "headline", title: "Розпад" })]}
      />,
    );
    expect(screen.getByText("Розпад").className).toContain("font-serif");
    expect(screen.getByText("Розпад").className).toContain("text-verdict-min");
  });

  it("draws an unlabelled gap stub only across a silence longer than the threshold", () => {
    const { container } = render(
      <ChronologyAxis
        label="axis"
        moments={[
          moment({ key: "a", seconds: 60 }),
          // 29 s later — no stub…
          moment({ key: "b", seconds: 89 }),
          // …then 200 s of silence — one stub.
          moment({ key: "c", seconds: 289 }),
        ]}
      />,
    );
    const stubs = container.querySelectorAll('[aria-hidden="true"].grid');
    expect(stubs).toHaveLength(1);
    expect(stubs[0]!.textContent).toBe("");
  });

  it("renders an interval moment with two stacked clocks", () => {
    render(
      <ChronologyAxis
        label="axis"
        moments={[moment({ key: "flat", clock: "11:00", endClock: "15:00" })]}
      />,
    );
    expect(screen.getByText("11:00")).toBeInTheDocument();
    expect(screen.getByText("15:00")).toBeInTheDocument();
  });

  it("selectable mode: options carry aria-selected and clicking selects", async () => {
    const onSelect = vi.fn();
    render(
      <ChronologyAxis
        label="вісь"
        moments={[moment({ key: "a" }), moment({ key: "b", seconds: 70 })]}
        selectedKey="a"
        onSelect={onSelect}
      />,
    );
    const listbox = screen.getByRole("listbox", { name: "вісь" });
    const options = within(listbox).getAllByRole("option");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(options[1]).toHaveAttribute("aria-selected", "false");
    // Selected row: raised bg; unselected supporting title reads body ink.
    expect(options[0]!.className).toContain("bg-raised");
    expect(screen.getByText("title b").className).toContain("text-body");
    expect(screen.getByText("title a").className).toContain("text-hi");

    await userEvent.click(options[1]!);
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("static mode renders a plain list — no listbox, no buttons", () => {
    render(<ChronologyAxis label="хроніка" moments={[moment({ key: "a" })]} />);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("list", { name: "хроніка" })).toBeInTheDocument();
  });

  it("mirrored geometry flips only `theirs` rows and marks sides in grey", () => {
    const { container } = render(
      <ChronologyAxis
        label="axis"
        mirrored
        moments={[
          moment({ key: "ours", side: "ours" }),
          moment({ key: "theirs", side: "theirs", seconds: 70 }),
        ]}
      />,
    );
    const items = container.querySelectorAll("li");
    expect(items[0]!.className).toContain("border-l-2");
    expect(items[1]!.className).toContain("border-r-2");
    // Colour never means team: the side marks are hairline greys, no tone.
    expect(items[0]!.className).not.toMatch(/positive|negative|attention/);
    expect(items[1]!.className).not.toMatch(/positive|negative|attention/);
  });
});
