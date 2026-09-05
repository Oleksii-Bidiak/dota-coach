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
}: HeroSelectRailProps) {
  const radiant = entries.filter((entry) => entry.isRadiant);
  const dire = entries.filter((entry) => !entry.isRadiant);
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="text-copy-sm text-body">{label}</legend>
      <HeroSelectRailTeam
        heading={radiantHeading}
        entries={radiant}
        groupName={name}
        selectedHeroId={selectedHeroId}
        onSelect={onSelect}
      />
      <HeroSelectRailTeam
        heading={direHeading}
        entries={dire}
        groupName={name}
        selectedHeroId={selectedHeroId}
        onSelect={onSelect}
      />
    </fieldset>
  );
}

function HeroSelectRailTeam({
  heading,
  entries,
  groupName,
  selectedHeroId,
  onSelect,
}: {
  heading: string;
  entries: readonly HeroSelectRailEntry[];
  groupName: string;
  selectedHeroId: number;
  onSelect: (heroId: number) => void;
}) {
  return (
    <div role="group" aria-label={heading} className="flex flex-col gap-1.5">
      <p className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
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
