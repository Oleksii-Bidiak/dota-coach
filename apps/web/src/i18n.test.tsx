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
    expect(ui.uk.abilityMatrixDurationValue(548)).toBe("548.0 с");
    expect(ui.en.abilityMatrixDurationValue(548)).toBe("548.0s");
  });

  it("rounds a fractional duration to exactly one decimal place, in both locales", () => {
    expect(ui.uk.abilityMatrixDurationValue(1980.04)).toBe("1980.0 с");
    expect(ui.en.abilityMatrixDurationValue(1980.04)).toBe("1980.0s");
  });
});
