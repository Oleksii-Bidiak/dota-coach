import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Avatar } from "./Avatar";
import { Breadcrumbs } from "./Breadcrumbs";
import { Checkbox } from "./Checkbox";
import { DataTable } from "./DataTable";
import { Dialog } from "./Dialog";
import { IconButton } from "./IconButton";
import { Link } from "./Link";
import { NavItem } from "./NavItem";
import { Pagination, pageWindow } from "./Pagination";
import { Quote } from "./Quote";
import { Radio } from "./Radio";
import { Select } from "./Select";
import { Switch } from "./Switch";
import { Tabs } from "./Tabs";
import { Tag } from "./Tag";
import { Textarea } from "./Textarea";
import { Toast } from "./Toast";
import { Tooltip } from "./Tooltip";

/**
 * The eighteen components no screen uses yet (SPEC-0062 §b), in one file.
 *
 * One file rather than eighteen on purpose: these are transcriptions whose APIs
 * no usage has argued with, so what is worth pinning is the property each one
 * had to CHANGE to live here — a name where the design system had none, a real
 * control where it had a styled div, a border where it had a shadow. When a
 * screen takes one of them, its test moves out and grows.
 */
describe("Avatar", () => {
  it("falls back to initials and still carries the name", () => {
    render(<Avatar name="Ogre Magi" />);
    expect(screen.getByText("OM")).toBeInTheDocument();
  });

  it("gives a picture the name as its alt text", () => {
    // An image with no alt is invisible to a screen reader, and there is no
    // second place to get one — which is why `name` is required either way.
    render(<Avatar name="Ogre Magi" src="/o.png" />);
    expect(screen.getByRole("img", { name: "Ogre Magi" })).toBeInTheDocument();
  });
});

describe("IconButton", () => {
  it("has a name even though its content is a picture", async () => {
    const onClick = vi.fn();
    render(<IconButton icon={<svg />} label="Закрити" onClick={onClick} />);
    await userEvent.click(screen.getByRole("button", { name: "Закрити" }));
    expect(onClick).toHaveBeenCalled();
  });

  it("is a toggle only when the caller says it is one", () => {
    // A close button announced as «toggle, off» is a lie about what pressing
    // it does — and the first version said exactly that on every button,
    // because `active` defaulted to false.
    render(<IconButton icon={<svg />} label="Закрити" />);
    expect(screen.getByRole("button", { name: "Закрити" })).not.toHaveAttribute(
      "aria-pressed",
    );
  });

  it("states the pressed state when it IS a toggle", () => {
    render(<IconButton icon={<svg />} label="Фільтр" active />);
    expect(screen.getByRole("button", { name: "Фільтр" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

describe("Link", () => {
  it("marks an external link so the new tab cannot reach back", () => {
    render(
      <Link href="https://dota2.com" external>
        Dota
      </Link>,
    );
    const link = screen.getByRole("link", { name: "Dota" });
    expect(link).toHaveAttribute("rel", "noreferrer noopener");
  });
});

describe("Quote", () => {
  it("keeps the attribution part of the quote", () => {
    render(<Quote cite="Фаундер, 2026-08-13">Все пригодиться.</Quote>);
    expect(screen.getByText("Все пригодиться.")).toBeInTheDocument();
    expect(screen.getByText("Фаундер, 2026-08-13")).toBeInTheDocument();
  });
});

describe("Tag", () => {
  it("presses and removes as two separate controls", async () => {
    // The design system nested one button inside the other, which browsers
    // resolve by dropping one — and which one is not predictable.
    const onClick = vi.fn();
    const onRemove = vi.fn();
    render(
      <Tag active onClick={onClick} onRemove={onRemove} removeLabel="Прибрати">
        pos2
      </Tag>,
    );
    await userEvent.click(screen.getByRole("button", { name: "pos2" }));
    await userEvent.click(screen.getByRole("button", { name: "Прибрати" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});

describe("Checkbox", () => {
  it("stays a real checkbox behind its paint", async () => {
    const onChange = vi.fn();
    render(
      <Checkbox
        label="Показувати покриття"
        checked={false}
        onChange={onChange}
      />,
    );
    const box = screen.getByRole("checkbox", { name: /Показувати покриття/ });
    await userEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("Radio", () => {
  it("reports the value it stands for", async () => {
    const onChange = vi.fn();
    render(
      <Radio
        label="Керрі"
        name="role"
        value="pos1"
        checked={false}
        onChange={onChange}
      />,
    );
    await userEvent.click(screen.getByRole("radio", { name: "Керрі" }));
    expect(onChange).toHaveBeenCalledWith("pos1");
  });
});

describe("Switch", () => {
  it("announces itself as a switch, not as a checkbox", async () => {
    const onChange = vi.fn();
    render(<Switch label="Світла тема" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("switch", { name: "Світла тема" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("Select", () => {
  it("is reachable by its label and reports the chosen value", async () => {
    const onChange = vi.fn();
    render(
      <Select
        label="Роль"
        value="pos1"
        onChange={onChange}
        options={[
          { value: "pos1", label: "Керрі" },
          { value: "pos5", label: "Хард-сапорт" },
        ]}
      />,
    );
    await userEvent.selectOptions(screen.getByLabelText("Роль"), "pos5");
    expect(onChange).toHaveBeenCalledWith("pos5");
  });

  it("keeps its hint a DESCRIPTION, not part of its name", () => {
    // The third of three fields to get this wrong. Inside the label wrapper the
    // hint folds into the accessible name, so «Роль» announces as «Роль обери
    // роль, у якій грав». The first version of this component did exactly that
    // and no test passed a hint, which is how it got through.
    render(
      <Select
        label="Роль"
        value="pos1"
        onChange={() => {}}
        hint="Обери роль, у якій грав"
        options={[{ value: "pos1", label: "Керрі" }]}
      />,
    );
    const field = screen.getByLabelText("Роль");
    expect(field).toHaveAccessibleName("Роль");
    expect(field).toHaveAccessibleDescription("Обери роль, у якій грав");
  });
});

describe("Textarea", () => {
  it("counts what is actually in the field, not what it remembers typing", () => {
    // The design system kept its own length in state and updated it on change,
    // which drifts the moment a caller clears the field from outside.
    const { rerender } = render(
      <Textarea
        label="Твоя версія"
        value="12345"
        onChange={() => {}}
        maxLength={100}
        counter
      />,
    );
    expect(screen.getByText("5 / 100")).toBeInTheDocument();
    rerender(
      <Textarea
        label="Твоя версія"
        value=""
        onChange={() => {}}
        maxLength={100}
        counter
      />,
    );
    expect(screen.getByText("0 / 100")).toBeInTheDocument();
  });
});

describe("Toast", () => {
  it("reports rather than interrupts", () => {
    render(<Toast tone="positive" label="Готово" message="Звіт збережено." />);
    const toast = screen.getByRole("status");
    expect(within(toast).getByText("Звіт збережено.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("Tooltip", () => {
  it("opens on FOCUS, not only on hover", async () => {
    // A hover-only tooltip does not exist for a keyboard.
    render(
      <Tooltip label="Секунди матчу">
        <button type="button">12:42</button>
      </Tooltip>,
    );
    expect(screen.queryByRole("tooltip")).toBeNull();
    await userEvent.tab();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Секунди матчу");
  });

  it("ties the explanation to the CONTROL, not to a wrapper around it", () => {
    // The whole point of the component, and the first version got it wrong:
    // `aria-describedby` does not flow from an ancestor down to whatever
    // descendant has focus, so a wrapper carrying it announces nothing. The
    // earlier test asserted the tooltip EXISTS, which stayed true throughout.
    render(
      <Tooltip label="Секунди матчу">
        <button type="button">12:42</button>
      </Tooltip>,
    );
    fireEvent.focus(screen.getByRole("button", { name: "12:42" }));
    expect(
      screen.getByRole("button", { name: "12:42" }),
    ).toHaveAccessibleDescription("Секунди матчу");
  });
});

describe("Dialog", () => {
  it("is named by its own heading and closes on Escape", async () => {
    const onClose = vi.fn();
    render(
      <Dialog
        open
        title="Видалити дані?"
        onClose={onClose}
        footer={<button type="button">Скасувати</button>}
      >
        Це незворотно.
      </Dialog>,
    );
    expect(
      screen.getByRole("dialog", { name: "Видалити дані?" }),
    ).toBeInTheDocument();
    // Focus first: the handler lives on the dialog, not on the document — a
    // limit the component states rather than hides, because catching a key
    // pressed on the page behind needs a document listener this package may
    // not add.
    await userEvent.tab();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    render(
      <Dialog open={false} title="Видалити дані?" onClose={() => {}}>
        Це незворотно.
      </Dialog>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("DataTable", () => {
  it("is a real table, so a figure keeps its column's name", () => {
    render(
      <DataTable
        label="Шкода за матч"
        columns={[
          { key: "hero", label: "Герой", render: (row) => row.hero },
          {
            key: "damage",
            label: "Шкода",
            mono: true,
            align: "right",
            render: (row) => row.damage,
          },
        ]}
        rows={[{ hero: "Ogre Magi", damage: "12 400" }]}
        rowKey={(row) => row.hero}
        empty="Немає рядків"
      />,
    );
    const table = screen.getByRole("table", { name: "Шкода за матч" });
    expect(
      within(table).getByRole("columnheader", { name: "Шкода" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("cell", { name: "12 400" }),
    ).toBeInTheDocument();
  });

  it("says there is nothing rather than drawing an empty grid", () => {
    render(
      <DataTable
        label="Шкода за матч"
        columns={[{ key: "hero", label: "Герой", render: () => null }]}
        rows={[]}
        rowKey={() => "x"}
        empty="Немає рядків"
      />,
    );
    expect(screen.getByText("Немає рядків")).toBeInTheDocument();
  });
});

describe("Tabs", () => {
  it("states the selection instead of only colouring it", async () => {
    const onChange = vi.fn();
    render(
      <Tabs
        label="Розділи"
        value="a"
        onChange={onChange}
        items={[
          { value: "a", label: "Перший" },
          { value: "b", label: "Другий" },
        ]}
      />,
    );
    expect(screen.getByRole("tab", { name: "Перший" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await userEvent.click(screen.getByRole("tab", { name: "Другий" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});

describe("Breadcrumbs", () => {
  it("does not link to where you already are", () => {
    render(
      <Breadcrumbs
        label="Шлях"
        items={[{ label: "Матчі", href: "#/" }, { label: "8879735392" }]}
      />,
    );
    expect(screen.getByRole("link", { name: "Матчі" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "8879735392" })).toBeNull();
  });
});

describe("NavItem", () => {
  it("marks the current entry as a fact, not as a colour", () => {
    render(<NavItem label="Прогрес" href="#/progress" active />);
    expect(screen.getByRole("link", { name: /Прогрес/ })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("Pagination", () => {
  it("windows long ranges and shows short ones whole", () => {
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageWindow(1, 20)).toEqual([1, 2, "gap", 20]);
    expect(pageWindow(10, 20)).toEqual([1, "gap", 9, 10, 11, "gap", 20]);
    expect(pageWindow(20, 20)).toEqual([1, "gap", 19, 20]);
  });

  const labels = {
    nav: "Сторінки",
    previous: "Назад",
    next: "Далі",
    page: (n: number) => `Сторінка ${n}`,
  };

  it("names every page button and disables the ends", () => {
    render(
      <Pagination page={1} total={3} onChange={() => {}} labels={labels} />,
    );
    const nav = screen.getByRole("navigation", { name: "Сторінки" });
    expect(within(nav).getByRole("button", { name: "Назад" })).toBeDisabled();
    expect(
      within(nav).getByRole("button", { name: "Сторінка 1" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("steps forward", async () => {
    const onChange = vi.fn();
    render(
      <Pagination page={2} total={9} onChange={onChange} labels={labels} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Далі" }));
    expect(onChange).toHaveBeenCalledWith(3);
  });
});
