import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SectionHeading } from "./SectionHeading";

describe("SectionHeading", () => {
  it("is a level-2 heading by default", () => {
    // The level is the document outline a screen reader announces, not a size
    // — which is why it is a prop and not a class.
    render(<SectionHeading>Обери матч</SectionHeading>);
    expect(
      screen.getByRole("heading", { level: 2, name: "Обери матч" }),
    ).toBeInTheDocument();
  });

  it("drops to level 3 for a block inside a panel", () => {
    render(<SectionHeading level="sub">Динаміка</SectionHeading>);
    expect(
      screen.getByRole("heading", { level: 3, name: "Динаміка" }),
    ).toBeInTheDocument();
  });

  it("can wrap interactive content without swallowing it", () => {
    // FeedbackBox puts a <label> inside its heading so the textarea keeps its
    // accessible name.
    render(
      <SectionHeading>
        <label htmlFor="x">Відгук</label>
      </SectionHeading>,
    );
    expect(screen.getByText("Відгук").tagName).toBe("LABEL");
  });
});
