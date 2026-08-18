import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "../api";
import { LocaleProvider } from "../i18n";
import { renderWithProviders } from "../test/renderWithProviders";
import { RoomControls } from "./RoomControls";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  createRoom: vi.fn(),
}));

const TOKEN = "r".repeat(43);

function renderControls() {
  return renderWithProviders(
    <LocaleProvider>
      <RoomControls steamAccountId={111} matchId={42} />
    </LocaleProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("RoomControls (SPEC-0073)", () => {
  it("opens the room on click and hands over the link", async () => {
    vi.mocked(api.createRoom).mockResolvedValue(TOKEN);
    renderControls();

    await userEvent.click(
      screen.getByRole("button", { name: "Відкрити кімнату" }),
    );

    const link = await screen.findByRole("link", {
      name: "Перейти в кімнату",
    });
    expect(link).toHaveAttribute("href", `#/room/${TOKEN}`);
    expect(api.createRoom).toHaveBeenCalledWith(111, 42);
  });

  it("surfaces a refusal as the API's own sentence", async () => {
    vi.mocked(api.createRoom).mockRejectedValue(
      new api.ApiError("NOT_PARTICIPANT", "Only a player of this match", 403),
    );
    renderControls();

    await userEvent.click(
      screen.getByRole("button", { name: "Відкрити кімнату" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Only a player of this match",
    );
  });
});
