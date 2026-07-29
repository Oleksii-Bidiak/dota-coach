import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LocaleProvider } from "../i18n";
import { CurriculumView } from "./CurriculumView";

/**
 * No query provider: this screen makes no request at all — that is the point
 * of SPEC-0016 §C. It does need the locale, which owns every string it draws.
 */
const renderView = (topicId?: string) =>
  render(
    <LocaleProvider>
      <CurriculumView topicId={topicId} />
    </LocaleProvider>,
  );

const FIRST_QUESTION = /Ти атакуєш ворожого героя/;
const CORRECT = "Переключиться на тебе";
const WRONG = "Нічого — вежі б'ють лише кріпів";

beforeEach(() => {
  localStorage.clear();
});

describe("CurriculumView — the index", () => {
  it("lists the shipped topics with a link into each", () => {
    renderView();
    expect(screen.getByRole("link", { name: "Механіка веж" })).toHaveAttribute(
      "href",
      "#/learn/towers",
    );
  });

  it("shows the index for a topic id nobody ships", () => {
    // A stale link is better answered by the list than by a dead end — the
    // same posture the router takes for an unknown fragment.
    renderView("no-such-topic");
    expect(
      screen.getByRole("link", { name: "Механіка веж" }),
    ).toBeInTheDocument();
  });
});

describe("CurriculumView — a topic", () => {
  it("shows the cards before the questions", () => {
    renderView("towers");
    const cards = screen.getByRole("region", { name: "Спершу прочитай" });
    expect(
      within(cards).getByText("Аґро вежі притягує атака"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Перевір себе" }),
    ).toBeInTheDocument();
  });

  it("explains a WRONG answer", async () => {
    renderView("towers");
    await userEvent.click(screen.getByRole("radio", { name: WRONG }));

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Не так");
    expect(status).toHaveTextContent(/Атака по ворожому герою/);
  });

  it("explains a CORRECT answer too", async () => {
    renderView("towers");
    await userEvent.click(screen.getByRole("radio", { name: CORRECT }));

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Правильно");
    expect(status).toHaveTextContent(/Атака по ворожому герою/);
  });

  it("lets a wrong answer be retried into a right one", async () => {
    renderView("towers");
    const question = screen.getByRole("group", { name: FIRST_QUESTION });

    await userEvent.click(within(question).getByRole("radio", { name: WRONG }));
    expect(screen.getByRole("status")).toHaveTextContent("Не так");

    await userEvent.click(
      within(question).getByRole("radio", { name: CORRECT }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Правильно");
  });

  it("counts a correct answer once, however many times it is given", async () => {
    renderView("towers");
    await userEvent.click(screen.getByRole("radio", { name: CORRECT }));
    await userEvent.click(screen.getByRole("radio", { name: WRONG }));
    await userEvent.click(screen.getByRole("radio", { name: CORRECT }));

    // Progress is "answered correctly at least once" — a later wrong answer
    // cannot take it away and a repeat cannot double it.
    expect(screen.getByText("1 з 6 питань")).toBeInTheDocument();
  });

  it("remembers progress across a remount", async () => {
    const first = renderView("towers");
    await userEvent.click(screen.getByRole("radio", { name: CORRECT }));
    expect(screen.getByText("1 з 6 питань")).toBeInTheDocument();
    first.unmount();

    renderView("towers");
    expect(screen.getByText("1 з 6 питань")).toBeInTheDocument();
  });
});

describe("CurriculumView — storage that will not cooperate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("keeps working when localStorage refuses to write", async () => {
    // Private mode, or a full quota. Only persistence is lost; the learner
    // never sees an error about it.
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    renderView("towers");

    await userEvent.click(screen.getByRole("radio", { name: CORRECT }));
    expect(screen.getByRole("status")).toHaveTextContent("Правильно");
    expect(screen.getByText("1 з 6 питань")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("treats unreadable storage as empty progress", () => {
    localStorage.setItem("dotacoach.curriculum", "not json");
    renderView("towers");
    expect(screen.getByText("0 з 6 питань")).toBeInTheDocument();
  });
});
