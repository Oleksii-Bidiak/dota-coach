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
