import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RelationPanel } from "./RelationPanel";

describe("RelationPanel", () => {
  it("renders a labelled region, addressable by the heading text, with its children inside", () => {
    render(
      <RelationPanel relation="enemy" heading="Applied to enemies">
        <p>row content</p>
      </RelationPanel>,
    );
    expect(
      screen.getByRole("region", { name: "Applied to enemies" }),
    ).toBeInTheDocument();
    expect(screen.getByText("row content")).toBeInTheDocument();
  });

  it("gives self and ally the same colour classes, and enemy a different one", () => {
    // Component-level test of RelationPanel's OWN DOM — never a rendered app
    // screen, which `.claude/rules/frontend.md` reserves for accessible
    // queries only. `Card.test.tsx`'s "gives each tone its own surface" is
    // the precedent this follows.
    function markClassFor(relation: "self" | "ally" | "enemy"): string {
      const { container, unmount } = render(
        <RelationPanel relation={relation} heading="heading">
          content
        </RelationPanel>,
      );
      const mark = container.querySelector('[aria-hidden="true"]');
      expect(mark).not.toBeNull();
      const className = mark!.className;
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
