import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LocaleProvider, ui, useLocale, useUiStrings } from "./i18n";

afterEach(() => {
  localStorage.removeItem("dotacoach.locale");
});

function Probe() {
  const { locale, setLocale } = useLocale();
  const t = useUiStrings();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="tagline">{t.tagline}</span>
      <button type="button" onClick={() => setLocale("en")}>
        switch-en
      </button>
    </div>
  );
}

describe("LocaleProvider (SPEC-0007)", () => {
  it("defaults to Ukrainian and flips the chrome instantly on toggle", () => {
    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>,
    );
    expect(screen.getByTestId("locale").textContent).toBe("uk");
    expect(screen.getByTestId("tagline").textContent).toContain("коучинг");

    fireEvent.click(screen.getByText("switch-en"));
    expect(screen.getByTestId("locale").textContent).toBe("en");
    expect(screen.getByTestId("tagline").textContent).toContain("coaching");
  });

  it("persists the choice for the next mount (reload)", () => {
    const first = render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>,
    );
    fireEvent.click(screen.getByText("switch-en"));
    first.unmount();

    render(
      <LocaleProvider>
        <Probe />
      </LocaleProvider>,
    );
    expect(screen.getByTestId("locale").textContent).toBe("en");
  });
});

describe("abilityMatrixDurationValue (07.1-06.3 Task 3, founder ruling 2026-09-05 item 5)", () => {
  it("prints exactly one decimal place even for a whole number of seconds, in both locales", () => {
    // The one decimal is the founder's own ruling and is unchanged. What
    // moved in 07.1-06.6 is the UNIT: sixty repetitions of «с» cost the hero
    // column 14px each, so the figure is now bare and the unit is stated once
    // above the grid and spoken per cell — see abilityMatrixDurationUnit.
    expect(ui.uk.abilityMatrixDurationValue(548)).toBe("548.0");
    expect(ui.en.abilityMatrixDurationValue(548)).toBe("548.0");
  });

  it("rounds a fractional duration to exactly one decimal place, in both locales", () => {
    expect(ui.uk.abilityMatrixDurationValue(1980.04)).toBe("1980.0");
    expect(ui.en.abilityMatrixDurationValue(1980.04)).toBe("1980.0");
  });

  it("keeps the unit a real word in both locales, so a bare figure is never all a screen reader hears", () => {
    // A decimal takes the genitive singular in Ukrainian — «41,0 секунди» —
    // and abilityMatrixDurationValue always prints a decimal, so one form
    // covers every value.
    expect(ui.uk.abilityMatrixDurationUnit(548)).toBe("секунди");
    expect(ui.en.abilityMatrixDurationUnit(548)).toBe("seconds");
  });

  it("counts in the plural form the number actually takes", () => {
    expect(ui.uk.abilityMatrixCountUnit(1)).toBe("раз");
    expect(ui.uk.abilityMatrixCountUnit(3)).toBe("рази");
    expect(ui.uk.abilityMatrixCountUnit(5)).toBe("разів");
    expect(ui.en.abilityMatrixCountUnit(1)).toBe("time");
    expect(ui.en.abilityMatrixCountUnit(3)).toBe("times");
  });
});
