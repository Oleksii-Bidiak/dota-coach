import type { Meta, StoryObj } from "@storybook/react-vite";

import { AppShell } from "./AppShell";
import { SectionHeading } from "./SectionHeading";
import { ThemeToggle } from "./ThemeToggle";

const SURFACES = [
  { id: "matches", label: "Вхід і матчі", href: "#/matches" },
  { id: "progress", label: "Прогрес і фокус", href: "#/progress" },
  { id: "billing", label: "Підписка", href: "#/billing" },
];

const VIEWS = [
  { id: "effects", label: "Ефекти", href: "#/match/8978267656/effects" },
  { id: "damage", label: "Шкода", href: "#/match/8978267656/damage" },
  { id: "healing", label: "Лікування", href: "#/match/8978267656/healing" },
];

/**
 * The chrome around every screen. The surface row is CONSTANT, signed in or
 * out (SPEC-0060): a nav that appears and disappears with a session teaches a
 * visitor that the product changes shape. Views belong to ONE match and are
 * never siblings of the surfaces.
 */
const meta = {
  title: "Report/AppShell",
  component: AppShell,
  args: {
    wordmark: "DOTACOACH",
    screenName: "Вхід і матчі",
    surfaces: SURFACES,
    currentSurfaceId: "matches",
    surfacesLabel: "Поверхні",
    children: (
      <div className="flex flex-col gap-4">
        <SectionHeading>Останні матчі</SectionHeading>
        <p className="max-w-[60ch] text-copy-sm text-body">
          Сім матчів розпарсено локально. Реплеї живуть менше за 57 днів.
        </p>
      </div>
    ),
  },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Surface: Story = {};

/** A match page: views appear, and the context line names the match. */
export const MatchWithViews: Story = {
  args: {
    screenName: "Матч 8978267656",
    context: "Doom · позиція 3 · 46:21",
    chips: [
      { label: "Перемога", tone: "positive" },
      { label: "Пітьма", tone: "neutral" },
    ],
    currentSurfaceId: "matches",
    views: VIEWS,
    currentViewId: "effects",
    viewsLabel: "Вигляди матчу",
    children: (
      <div className="flex flex-col gap-4">
        <SectionHeading>Ефекти</SectionHeading>
        <p className="max-w-[60ch] text-copy-sm text-body">
          89 рядків × 10 героїв. 386 із 890 клітинок несуть значення.
        </p>
      </div>
    ),
  },
};

/** Nothing is current — the honest state for a page that is not a surface. */
export const NoCurrentSurface: Story = {
  args: {
    screenName: "Умови користування",
    currentSurfaceId: undefined,
    actions: (
      <ThemeToggle
        value="dark"
        onChange={() => {}}
        labels={{ group: "Тема", dark: "Темна", light: "Світла" }}
      />
    ),
  },
};
