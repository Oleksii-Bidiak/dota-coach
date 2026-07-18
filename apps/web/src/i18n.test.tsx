import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { LocaleProvider, useLocale, useUiStrings } from "./i18n";

afterEach(() => {
  cleanup();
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
