import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import {
  QuizQuestionCard,
  type QuizQuestionCardProps,
} from "./QuizQuestionCard";

const labels = {
  correct: "Right",
  incorrect: "Not quite",
  explanation: "Why",
};

const choices = [
  { id: "a", label: "The tower switches to you" },
  { id: "b", label: "Nothing happens" },
];

const props = (
  overrides: Partial<QuizQuestionCardProps> = {},
): QuizQuestionCardProps => ({
  name: "q1",
  stem: "You attack a hero under their tower. What happens?",
  choices,
  correctChoiceId: "a",
  explanation: "An attack on a hero in range draws the tower.",
  labels,
  onSelect: vi.fn(),
  ...overrides,
});

describe("QuizQuestionCard", () => {
  it("shows the stem and every choice as a radio", () => {
    render(<QuizQuestionCard {...props()} />);
    expect(
      screen.getByRole("group", {
        name: "You attack a hero under their tower. What happens?",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "The tower switches to you" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Nothing happens" }),
    ).toBeInTheDocument();
  });

  it("says nothing about the answer before one is given", () => {
    render(<QuizQuestionCard {...props()} />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(
      screen.queryByText("An attack on a hero in range draws the tower."),
    ).not.toBeInTheDocument();
  });

  it("reports the chosen id to the caller", async () => {
    const onSelect = vi.fn();
    render(<QuizQuestionCard {...props({ onSelect })} />);
    await userEvent.click(
      screen.getByRole("radio", { name: "Nothing happens" }),
    );
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("explains a WRONG answer", () => {
    render(<QuizQuestionCard {...props({ selectedChoiceId: "b" })} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Not quite");
    expect(status).toHaveTextContent(
      "An attack on a hero in range draws the tower.",
    );
  });

  it("explains a CORRECT answer too — guessing is the common case", () => {
    render(<QuizQuestionCard {...props({ selectedChoiceId: "a" })} />);
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Right");
    expect(status).toHaveTextContent(
      "An attack on a hero in range draws the tower.",
    );
  });

  it("lets a wrong answer be retried into a right one", async () => {
    // Driven through real state so the retry is the component's behaviour and
    // not the test re-rendering with a different prop.
    function Harness() {
      const [selected, setSelected] = useState<string | undefined>(undefined);
      return (
        <QuizQuestionCard
          {...props({ selectedChoiceId: selected, onSelect: setSelected })}
        />
      );
    }
    render(<Harness />);
    await userEvent.click(
      screen.getByRole("radio", { name: "Nothing happens" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Not quite");

    await userEvent.click(
      screen.getByRole("radio", { name: "The tower switches to you" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Right");
  });
});
