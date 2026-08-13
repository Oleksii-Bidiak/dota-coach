import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Input } from "./Input";

describe("Input", () => {
  it("is reachable by its label", () => {
    render(<Input label="Steam ID" value="1088267496" onChange={() => {}} />);
    expect(screen.getByLabelText("Steam ID")).toHaveValue("1088267496");
  });

  it("keeps its accessible name when the label is not drawn", () => {
    // A placeholder is not a label: it disappears the moment someone types.
    // Hiding the label must not cost the field its name.
    render(
      <Input
        label="Steam ID"
        hideLabel
        placeholder="Steam ID або посилання на профіль"
        value=""
        onChange={() => {}}
      />,
    );
    expect(screen.getByLabelText("Steam ID")).toBeInTheDocument();
  });

  it("reports what was typed", async () => {
    const onChange = vi.fn();
    render(<Input label="Steam ID" value="" onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Steam ID"), "10");
    expect(onChange).toHaveBeenCalledWith("1");
  });

  it("marks a negative tone as invalid and says why", () => {
    render(
      <Input
        label="Steam ID"
        value="abc"
        onChange={() => {}}
        tone="negative"
        hint="Тільки цифри"
      />,
    );
    const field = screen.getByLabelText("Steam ID");
    expect(field).toHaveAttribute("aria-invalid", "true");
    // The hint DESCRIBES the field; it is not part of its name. Inside the
    // label it would be, and «Steam ID» would announce as «Steam ID Тільки
    // цифри» — measured, and the reason the hint sits outside the wrapper.
    expect(field).toHaveAccessibleDescription("Тільки цифри");
  });

  it("is not typeable when disabled", () => {
    render(<Input label="Steam ID" value="" onChange={() => {}} disabled />);
    expect(screen.getByLabelText("Steam ID")).toBeDisabled();
  });
});
