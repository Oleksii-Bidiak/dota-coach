import { heroName } from "@dotacoach/core";

import { HeroSelectRail, Radio } from "@dotacoach/ui";

import type { EffectsRosterEntry } from "../api";
import { HeroPortrait } from "../components/HeroPortrait";
import { useUiStrings } from "../i18n";
import { useMatchLens } from "./MatchLensContext";
import { MatchWindowSlider } from "./MatchWindowSlider";

const HERO_SELECT_GROUP_NAME = "match-lens-hero-select";
const MODE_GROUP_NAME = "match-lens-mode";

/**
 * Everything a reader USES while reading a detail view, in the band that
 * stays on screen (founder ruling 2026-09-11, canvas variant B): the lens,
 * the time window and the unit.
 *
 * It lives beside the detail TABS rather than inside a view because they
 * have to share one `position: sticky` box — see `MatchLensContext` for why
 * that is a structural fact rather than a preference. Which means this is
 * also the answer to «who owns the controls when there are three views»:
 * one place, above all three, instead of each view growing its own copy that
 * can disagree with the others.
 *
 * The rail is COMPACT — ten portraits on one line, chosen one ringed, names
 * present for assistive technology and not painted. A band that must stay on
 * screen cannot spend ten lines on the control a reader touches least often,
 * and the approved canvas draws it exactly this way.
 *
 * Renders nothing at all when the response carried no roster: a lens over
 * nobody is not a degraded control, it is a control that lies about having
 * something to pick.
 */
export function MatchDetailControls({
  roster,
}: {
  roster: readonly EffectsRosterEntry[];
}) {
  const t = useUiStrings();
  const { heroId, setHeroId, mode, setMode } = useMatchLens();
  if (roster.length === 0 || heroId === undefined) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <HeroSelectRail
        name={HERO_SELECT_GROUP_NAME}
        label={t.abilityMatrixHeroSelectLabel}
        radiantHeading={t.abilityMatrixRadiantHeading}
        direHeading={t.abilityMatrixDireHeading}
        orientation="row"
        density="compact"
        entries={roster.map((entry) => ({
          heroId: entry.heroId,
          name: heroName(entry.heroId),
          isRadiant: entry.isRadiant,
          portrait: <HeroPortrait heroId={entry.heroId} />,
        }))}
        selectedHeroId={heroId}
        onSelect={setHeroId}
      />
      <div className="min-w-[240px] flex-1">
        <MatchWindowSlider />
      </div>
      {/* D-02: one control governs every panel on every detail view — never a
          per-view or per-panel toggle, which would be several places to read
          a different answer from. */}
      <fieldset className="flex flex-wrap items-center gap-4">
        <legend className="sr-only">{t.abilityMatrixModeLabel}</legend>
        <Radio
          name={MODE_GROUP_NAME}
          value="magnitude"
          label={t.abilityMatrixModeDuration}
          checked={mode === "magnitude"}
          onChange={() => setMode("magnitude")}
        />
        <Radio
          name={MODE_GROUP_NAME}
          value="count"
          label={t.abilityMatrixModeCount}
          checked={mode === "count"}
          onChange={() => setMode("count")}
        />
      </fieldset>
    </div>
  );
}
