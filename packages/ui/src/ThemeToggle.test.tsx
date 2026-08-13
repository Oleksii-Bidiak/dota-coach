import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeToggle } from "./ThemeToggle";

const labels = { group: "Тема", dark: "темна", light: "світла" };

describe("ThemeToggle", () => {
  it("names the group and marks the active theme as pressed", () => {
    render(<ThemeToggle value="dark" onChange={() => {}} labels={labels} />);
    expect(screen.getByRole("group", { name: "Тема" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "темна" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "світла" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("hands the choice back instead of applying it", async () => {
    // The control touches no platform: persisting the choice and setting
    // data-theme are the app's job, exactly as with locale.
    const onChange = vi.fn();
    render(<ThemeToggle value="dark" onChange={onChange} labels={labels} />);
    await userEvent.click(screen.getByRole("button", { name: "світла" }));
    expect(onChange).toHaveBeenCalledWith("light");
  });

  it("is keyboard reachable", async () => {
    const onChange = vi.fn();
    render(<ThemeToggle value="light" onChange={onChange} labels={labels} />);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("dark");
  });
});
