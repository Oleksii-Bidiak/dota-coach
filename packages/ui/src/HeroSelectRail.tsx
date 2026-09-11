import type { ReactNode } from "react";

import { Radio } from "./Radio";

/**
 * One selectable hero (07.1-06.2 Task 3, founder ruling 2026-09-05: «героїв
 * перекинути із шапки в ліву частину із функцією вибору»). `name` and
 * `portrait` arrive already resolved — this component computes nothing and
 * makes no vendor/CDN decision of its own.
 */
export interface HeroSelectRailEntry {
  heroId: number;
  /** Already-resolved display name — this is what a screen reader hears as the option's accessible name. */
  name: string;
  isRadiant: boolean;
  /** Optional — the caller supplies its own portrait node (`HeroPortrait` in `apps/web`, which already owns its own missing-asset degradation). Keeps this package free of an image dependency it would have to port to React Native twice. */
  portrait?: ReactNode;
}

/**
 * Which way the two team blocks run (07.1-06.6, founder ruling 2026-09-06:
 * «беремо D на десктопі»). A NAMED PARAMETER rather than a responsive prefix
 * — `packages/ui/CLAUDE.md`: a viewport-dependent decision is a parameter,
 * never a media query, and the caller in `apps/web` is the only place allowed
 * to know how wide the screen is.
 *
 * `"column"` is the shipped sidebar. `"row"` lays each team out horizontally
 * so the whole selector sits ABOVE the table instead of beside it — which is
 * what buys the table the 280px the sidebar used to take, and with it all ten
 * hero columns at 1280 with no scrollbar.
 */
export type HeroSelectRailOrientation = "column" | "row";

/**
 * How much of each option is PAINTED (07.1-06.7, founder 2026-09-10 —
 * «верстка не відповідає заявленому в артефакті»).
 *
 * `"comfortable"` is the shipped rail: a radio square, the portrait and the
 * hero's name, in two team blocks. Correct when the selector is the thing
 * you came to the screen for.
 *
 * `"compact"` is the approved canvas's own «Лінза»: ten portraits on ONE
 * line, chosen one ringed in the accent and the rest dimmed, team headings
 * and hero names present for assistive technology and not drawn. It costs
 * three lines of height where the comfortable rail costs ten, which is what
 * lets it sit in a band that has to stay on screen. Nothing is lost to a
 * screen reader: every option's accessible name is still the hero's name.
 */
export type HeroSelectRailDensity = "comfortable" | "compact";

export interface HeroSelectRailProps {
  /** Ties every option to the same radio group, so arrow-key navigation moves between ALL ten, not just within one team. */
  name: string;
  /** The rail's own accessible label — rendered as the enclosing `fieldset`'s `legend`. */
  label: string;
  radiantHeading: string;
  direHeading: string;
  entries: readonly HeroSelectRailEntry[];
  selectedHeroId: number;
  onSelect: (heroId: number) => void;
  /** Defaults to the shipped `"column"` sidebar, so every existing caller is byte-identical. */
  orientation?: HeroSelectRailOrientation;
  /** Defaults to the shipped `"comfortable"` paint, so every existing caller is byte-identical. */
  density?: HeroSelectRailDensity;
}

/**
 * The left-side hero selector (07.1-06.2 Task 3) — Valve's own «Подробиці»
 * sidebar (`screens/photo_2026-08-20_15-49-34.jpg` /
 * `-36.jpg`): two team blocks, ten players, a radio per row.
 *
 * **Reuses `Radio`, never a second implementation.** `Radio` already owns
 * the real input (arrow-key navigation within the group is native, not
 * reimplemented here) and its own accessible name; this component only
 * decides which hero each option names and which team block it sits under.
 * `Radio`'s own `label` prop is a `string`, so a hero's portrait is rendered
 * as a SIBLING before the control rather than nested inside it — the
 * accessible name stays exactly the hero's name either way.
 *
 * **Renders NO relation colour.** A roster is not a caster relation — a
 * hero selector that borrowed `casterRelationPalette`'s classes would join
 * `polarityFence.test.ts`'s discovered colour-module set and start
 * asserting things about a hero LIST that are only ever true about an
 * EFFECT. The only colour this file paints is whatever the shipped `Radio`
 * already paints for a selected/unselected option.
 *
 * **No responsive utility prefix and no viewport unit anywhere in this
 * file** — `packages/ui/CLAUDE.md` bans both; the layout that places this
 * rail beside the relation panels belongs to the caller in `apps/web`.
 */
export function HeroSelectRail({
  name,
  label,
  radiantHeading,
  direHeading,
  entries,
  selectedHeroId,
  onSelect,
  orientation = "column",
  density = "comfortable",
}: HeroSelectRailProps) {
  const radiant = entries.filter((entry) => entry.isRadiant);
  const dire = entries.filter((entry) => !entry.isRadiant);
  const isCompact = density === "compact";
  const team = (
    heading: string,
    teamEntries: readonly HeroSelectRailEntry[],
  ) => (
    <HeroSelectRailTeam
      heading={heading}
      entries={teamEntries}
      groupName={name}
      selectedHeroId={selectedHeroId}
      onSelect={onSelect}
      orientation={orientation}
      density={density}
    />
  );
  if (isCompact) {
    // One line: the rail's own name, then the two teams with a gap between
    // them that is wider than the gap inside either — which is the only
    // thing left saying where one side ends, now that the headings are not
    // painted.
    return (
      <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <legend className="sr-only">{label}</legend>
        <span className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {label}
        </span>
        {team(radiantHeading, radiant)}
        {team(direHeading, dire)}
      </fieldset>
    );
  }
  return (
    <fieldset
      className={
        orientation === "row" ? "flex flex-col gap-3" : "flex flex-col gap-4"
      }
    >
      <legend className="text-copy-sm text-body">{label}</legend>
      {team(radiantHeading, radiant)}
      {team(direHeading, dire)}
    </fieldset>
  );
}

function HeroSelectRailTeam({
  heading,
  entries,
  groupName,
  selectedHeroId,
  onSelect,
  orientation,
  density,
}: {
  heading: string;
  entries: readonly HeroSelectRailEntry[];
  groupName: string;
  selectedHeroId: number;
  onSelect: (heroId: number) => void;
  orientation: HeroSelectRailOrientation;
  density: HeroSelectRailDensity;
}) {
  const isRow = orientation === "row";
  if (density === "compact") {
    return (
      <div
        role="group"
        aria-label={heading}
        className="flex flex-wrap items-center gap-1.5"
      >
        {entries.map((entry) => (
          <Radio
            key={entry.heroId}
            name={groupName}
            value={String(entry.heroId)}
            label={entry.name}
            checked={entry.heroId === selectedHeroId}
            onChange={(value) => onSelect(Number(value))}
            visual={entry.portrait}
          />
        ))}
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label={heading}
      className={
        isRow
          ? "flex flex-wrap items-center gap-x-5 gap-y-2"
          : "flex flex-col gap-1.5"
      }
    >
      <p
        className={`font-mono text-label-sm tracking-label-sm text-dim uppercase ${
          isRow ? "w-14 flex-none" : ""
        }`}
      >
        {heading}
      </p>
      {entries.map((entry) => (
        <div key={entry.heroId} className="flex items-center gap-2">
          {entry.portrait}
          <Radio
            name={groupName}
            value={String(entry.heroId)}
            label={entry.name}
            checked={entry.heroId === selectedHeroId}
            onChange={(value) => onSelect(Number(value))}
          />
        </div>
      ))}
    </div>
  );
}
