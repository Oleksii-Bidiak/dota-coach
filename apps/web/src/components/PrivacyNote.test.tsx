import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PrivacyNote } from "./PrivacyNote";

describe("PrivacyNote", () => {
  it("gives a working way to ask for deletion", () => {
    // There is no self-service delete (ADR-0009), so the manual channel IS the
    // GDPR route — a note without a reachable contact would not be one.
    render(<PrivacyNote />);
    const contact = screen.getByRole("link");
    expect(contact.getAttribute("href")).toMatch(/^mailto:.+@.+/);
  });

  it("says what is kept, not only what is deleted", () => {
    // The `matches` table survives an erasure. Saying so is the difference
    // between an honest note and a comfortable one.
    render(<PrivacyNote />);
    expect(screen.getByText(/Кешовані матчі лишаються/)).toBeInTheDocument();
  });

  it("names what is stored, including that the model runs locally", () => {
    // Both paragraphs mention the Steam32 ID; this is the one that lists what
    // we hold and what we deliberately do not.
    render(<PrivacyNote />);
    const stored = screen.getByText(/Ні пошти, ні пароля, ні IP/);
    expect(stored).toHaveTextContent(/Steam32 ID/);
    expect(stored).toHaveTextContent(/локально/);
  });
});
