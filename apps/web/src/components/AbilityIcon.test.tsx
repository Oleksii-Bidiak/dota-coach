import { displayNameForKey } from "@dotacoach/core";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LocaleProvider } from "../i18n";
import { AbilityIcon, AbilityLabel } from "./AbilityIcon";

// Real ability key, read out of `data/mechanics-snapshot.json` at
// test-authoring time (2026-09-04, patch 7.41e). No display-name STRING is
// hardcoded as an expectation anywhere below — `07.1-RESEARCH.md` Trap 8
// found `07.1-CONTEXT.md`'s own D-03 prose stale against this exact key
// ("Trueshot Aura" is no longer current), so every expectation calls
// `displayNameForKey` at runtime instead of copying its output.
const RESOLVABLE_KEY = "drow_ranger_trueshot";
const UNRESOLVED_KEY = "not_a_real_ability_key_zzz";

function renderLabel(abilityKey: string) {
  return render(
    <LocaleProvider>
      <AbilityLabel abilityKey={abilityKey} />
    </LocaleProvider>,
  );
}

describe("AbilityIcon", () => {
  it("drops the image (nothing else) when the CDN asset errors", () => {
    const { container } = render(<AbilityIcon abilityKey={RESOLVABLE_KEY} />);
    const img = container.querySelector("img");
    expect(img).not.toBeNull();
    fireEvent.error(img!);
    expect(container.querySelector("img")).toBeNull();
  });

  it('contributes no accessible name — the image is decorative (alt="")', () => {
    render(<AbilityIcon abilityKey={RESOLVABLE_KEY} />);
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });
});

describe("AbilityLabel", () => {
  it("shows the resolved display name as visible text, with the icon", () => {
    renderLabel(RESOLVABLE_KEY);
    const name = displayNameForKey(RESOLVABLE_KEY);
    expect(name).toBeDefined();
    expect(screen.getByText(name!)).toBeInTheDocument();
  });

  it("renders the raw key as visible text when no name is verified, and nothing else in its place", () => {
    expect(displayNameForKey(UNRESOLVED_KEY)).toBeUndefined();

    renderLabel(UNRESOLVED_KEY);

    expect(screen.getByText(UNRESOLVED_KEY)).toBeInTheDocument();
    expect(screen.getAllByText(UNRESOLVED_KEY)).toHaveLength(1);
  });

  it("keeps the ability's text findable after the icon's image errors, image gone from the accessibility tree", () => {
    const { container } = renderLabel(RESOLVABLE_KEY);
    const name = displayNameForKey(RESOLVABLE_KEY)!;

    fireEvent.error(container.querySelector("img")!);

    expect(screen.getByText(name)).toBeInTheDocument();
    expect(screen.queryAllByRole("img")).toHaveLength(0);
    expect(container.querySelector("img")).toBeNull();
  });

  it("keeps the raw key reachable as a tooltip even when the name resolved", () => {
    renderLabel(RESOLVABLE_KEY);
    expect(screen.getByTitle(new RegExp(RESOLVABLE_KEY))).toBeInTheDocument();
  });

  it("contributes no accessible name from the image — the row's accessible name is the ability text alone", () => {
    renderLabel(RESOLVABLE_KEY);
    expect(screen.queryAllByRole("img")).toHaveLength(0);
  });
});
