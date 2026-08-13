import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ThemeToggle } from "./components/ThemeToggle";
import { LocaleProvider } from "./i18n";
import { ThemeProvider } from "./theme";

function renderToggle() {
  return render(
    <LocaleProvider>
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>
    </LocaleProvider>,
  );
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
});

describe("the theme switch (SPEC-0063)", () => {
  it("starts dark, and dark is the ABSENCE of an attribute", () => {
    // The design system's own formulation, kept literally true: a subtree can
    // then be previewed in the other theme, which is what makes a parity screen
    // possible at all. `data-theme="dark"` would work today and break that.
    renderToggle();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(screen.getByRole("button", { name: "темна" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("ignores what the OS asked for", () => {
    // Rejected FOR NOW with the reason on record: nobody has looked at the
    // light theme on a single screen, so following the OS would hand a share of
    // first-time visitors an unreviewed product.
    window.matchMedia = ((query: string) => ({
      matches: query.includes("dark") === false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    renderToggle();
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });

  it("switches to light and back", async () => {
    renderToggle();
    await userEvent.click(screen.getByRole("button", { name: "світла" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    await userEvent.click(screen.getByRole("button", { name: "темна" }));
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });

  it("survives a reload", async () => {
    const { unmount } = renderToggle();
    await userEvent.click(screen.getByRole("button", { name: "світла" }));
    unmount();
    document.documentElement.removeAttribute("data-theme");

    renderToggle();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(screen.getByRole("button", { name: "світла" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("is named in the other dictionary too", () => {
    localStorage.setItem("dotacoach.locale", "en");
    renderToggle();
    expect(screen.getByRole("group", { name: "Theme" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "light" })).toBeInTheDocument();
  });
});
