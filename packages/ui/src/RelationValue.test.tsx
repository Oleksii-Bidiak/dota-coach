import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RelationValue } from "./RelationValue";

/** Real usage renders this inside a `<td>` (`AbilityMatrixTable.tsx`'s hero columns) — wrapping in a minimal table here is what lets `getByRole("cell", { name })` compute the SAME accessible name a real screen would carry. */
function renderInCell(props: {
  relation: "self" | "ally" | "enemy";
  valueLabel: string;
  relationLabel: string;
}) {
  return render(
    <table>
      <tbody>
        <tr>
          <td>
            <RelationValue {...props} />
          </td>
        </tr>
      </tbody>
    </table>,
  );
}

describe("RelationValue (07.1-06.5 Task 2)", () => {
  it("carries the relation's own words in its accessible name, for all three relations, while the visible text is the value label alone", () => {
    const { unmount: unmountSelf } = renderInCell({
      relation: "self",
      valueLabel: "12.0 с",
      relationLabel: "На себе",
    });
    expect(
      screen.getByRole("cell", { name: "12.0 с На себе" }),
    ).toBeInTheDocument();
    expect(screen.getByText("12.0 с")).toBeInTheDocument();
    unmountSelf();

    const { unmount: unmountAlly } = renderInCell({
      relation: "ally",
      valueLabel: "5",
      relationLabel: "На союзників",
    });
    expect(
      screen.getByRole("cell", { name: "5 На союзників" }),
    ).toBeInTheDocument();
    unmountAlly();

    renderInCell({
      relation: "enemy",
      valueLabel: "41.0 с",
      relationLabel: "На ворогів",
    });
    expect(
      screen.getByRole("cell", { name: "41.0 с На ворогів" }),
    ).toBeInTheDocument();
  });

  it("gives self and ally the same ink, and enemy a different one — no caller passes a class", () => {
    // Component-level test of RelationValue's OWN DOM — `RelationPanel.tsx`'s
    // (now-deleted) "gives self and ally the same colour classes" test is the
    // precedent this follows, over the value span's own class.
    function markClassFor(relation: "self" | "ally" | "enemy"): string {
      const { container, unmount } = render(
        <RelationValue
          relation={relation}
          valueLabel="1"
          relationLabel="words"
        />,
      );
      const value = container.querySelector("span");
      expect(value).not.toBeNull();
      const className = value!.className;
      unmount();
      return className;
    }

    const selfClass = markClassFor("self");
    const allyClass = markClassFor("ally");
    const enemyClass = markClassFor("enemy");

    expect(selfClass).toBe(allyClass);
    expect(selfClass).not.toBe(enemyClass);
  });
});

describe("RelationValue — the unit and the share bar (07.1-06.6)", () => {
  it("speaks the unit the cell stopped painting, so a bare number is never read out alone", () => {
    // The matrix states «секунд» once, above the table, because sixty
    // repetitions cost the hero column 14px each. A screen reader hears one
    // cell at a time and has no heading in earshot, so the unit rejoins the
    // accessible name.
    render(
      <table>
        <tbody>
          <tr>
            <td>
              <RelationValue
                relation="enemy"
                valueLabel="41.0"
                relationLabel="На ворогів"
                unitLabel="секунд"
              />
            </td>
          </tr>
        </tbody>
      </table>,
    );
    expect(
      screen.getByRole("cell", { name: "41.0 секунд, На ворогів" }),
    ).toBeInTheDocument();
    expect(screen.getByText("41.0")).toBeInTheDocument();
    expect(screen.queryByText("41.0 секунд")).not.toBeInTheDocument();
  });

  it("adds nothing to the accessible name when a share bar is drawn — the bar is decoration, the number is the value", () => {
    const withoutBar = render(
      <table>
        <tbody>
          <tr>
            <td>
              <RelationValue
                relation="self"
                valueLabel="30.0"
                relationLabel="На себе"
                unitLabel="секунд"
              />
            </td>
          </tr>
        </tbody>
      </table>,
    );
    const plain = screen.getByRole("cell").textContent;
    withoutBar.unmount();

    render(
      <table>
        <tbody>
          <tr>
            <td>
              <RelationValue
                relation="self"
                valueLabel="30.0"
                relationLabel="На себе"
                unitLabel="секунд"
                share={0.42}
              />
            </td>
          </tr>
        </tbody>
      </table>,
    );
    expect(screen.getByRole("cell").textContent).toBe(plain);
  });

  it("clamps a share outside 0..1 rather than drawing a bar past its own cell", () => {
    // A share arrives already divided; a caller that hands over 1.4 has a bug,
    // and the honest failure is a full bar rather than one that overhangs the
    // column and reopens the horizontal-overflow defect this phase just closed.
    const { container } = render(
      <RelationValue
        relation="ally"
        valueLabel="9"
        relationLabel="На союзників"
        share={1.4}
      />,
    );
    const bar = container.querySelector("[aria-hidden='true']");
    expect(bar).not.toBeNull();
    expect((bar as HTMLElement).style.width).toBe("100%");
  });
});
