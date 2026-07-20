import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FeedbackBox } from "./FeedbackBox";

// RTL auto-cleanup needs test globals; vitest runs without them here.
afterEach(cleanup);
afterEach(() => {
  vi.restoreAllMocks();
});

vi.mock("../api", () => ({ sendFeedback: vi.fn() }));
const { sendFeedback } = await import("../api");
const sendFeedbackMock = vi.mocked(sendFeedback);

const field = (): HTMLTextAreaElement =>
  screen.getByRole("textbox") as HTMLTextAreaElement;

const type = (value: string) =>
  fireEvent.change(field(), { target: { value } });

describe("FeedbackBox (SPEC-0008)", () => {
  it("sends trimmed text with the active locale, clears the box and thanks", async () => {
    sendFeedbackMock.mockResolvedValueOnce(undefined);
    render(<FeedbackBox steamAccountId={111} />);

    type("  дуже класно  ");
    fireEvent.click(screen.getByRole("button", { name: "Надіслати" }));

    await waitFor(() =>
      expect(
        screen.getByText("Дякую! Кожен відгук впливає на те, що буде далі."),
      ).toBeDefined(),
    );
    expect(sendFeedbackMock).toHaveBeenCalledWith(111, "дуже класно", "uk");
    expect(field().value).toBe("");
  });

  it("keeps the typed text and shows the error note on a failed send", async () => {
    sendFeedbackMock.mockRejectedValueOnce(new Error("network down"));
    render(<FeedbackBox steamAccountId={111} />);

    type("цінний відгук");
    fireEvent.click(screen.getByRole("button", { name: "Надіслати" }));

    await waitFor(() => expect(screen.getByRole("alert")).toBeDefined());
    expect(screen.getByRole("alert").textContent).toBe(
      "Не вдалося надіслати — текст збережено, спробуй ще раз.",
    );
    expect(field().value).toBe("цінний відгук");
  });

  it("does not send empty or whitespace-only text", () => {
    render(<FeedbackBox steamAccountId={111} />);
    type("   ");
    const button = screen.getByRole("button", { name: "Надіслати" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(sendFeedbackMock).not.toHaveBeenCalled();
  });
});
