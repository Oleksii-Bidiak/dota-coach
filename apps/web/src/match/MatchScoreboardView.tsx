import { useId, useState } from "react";

import { CountersSection } from "../components/CountersSection";
import { EconomyCurveSection } from "../components/EconomyCurveSection";
import { ItemisationTimelineSection } from "../components/ItemisationTimelineSection";
import { ScoreboardSection } from "../components/ScoreboardSection";
import { useUiStrings } from "../i18n";

type ScoreboardTab = "scoreboard" | "economy" | "itemisation";

/**
 * «Табло» (Phase 7, D-07) — the FIRST view in the row: the Dota-client
 * parity floor, all ten players, two team blocks. Copies `MatchDamageView`'s
 * shape — a labelled section, a lead paragraph, the data section below it.
 *
 * `CountersSection` (D-18) mounts below the scoreboard — Valve's four
 * scores in their OWN block, never mixed into the scoreboard's columns.
 *
 * **D-13's tab shell (07-05 Task 3).** The economy curve lives in its OWN
 * tab here, never inline in the scoreboard — the founder's own resolution
 * of the marker-noise objection: «Крива стає повною історією економіки в
 * одному місці… можна зробити окремою вкладкою в таблиці.» A tab is a state
 * of THIS view, not a new address (`.claude/rules/frontend.md`) — it does
 * not touch `MATCH_VIEW_IDS` or the hash, and all panels stay mounted with
 * `hidden` toggled, so switching tabs never re-fetches the shared query.
 *
 * **D-09's itemisation timeline (07-07 Task 3)** is the THIRD tab, on the
 * same shell — one shared time axis, one row per player, the only shape
 * where "what did the enemies have at that second" is readable.
 */
export function MatchScoreboardView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const t = useUiStrings();
  const [tab, setTab] = useState<ScoreboardTab>("scoreboard");
  const baseId = useId();
  const scoreboardTabId = `${baseId}-scoreboard-tab`;
  const scoreboardPanelId = `${baseId}-scoreboard-panel`;
  const economyTabId = `${baseId}-economy-tab`;
  const economyPanelId = `${baseId}-economy-panel`;
  const itemisationTabId = `${baseId}-itemisation-tab`;
  const itemisationPanelId = `${baseId}-itemisation-panel`;

  const tabButtonClass = (active: boolean) =>
    `-mb-px inline-flex items-center gap-2 border-b pb-2 font-mono text-label tracking-label uppercase transition-colors ${
      active
        ? "border-accent text-hi"
        : "border-transparent text-dim hover:text-body"
    }`;

  return (
    <section
      aria-label={t.regionScoreboardView}
      className="flex flex-col gap-4"
    >
      <p className="max-w-[66ch] text-copy-sm text-muted">
        {t.scoreboardViewLead}
      </p>

      <div
        role="tablist"
        aria-label={t.scoreboardViewTabsLabel}
        className="relative flex flex-wrap gap-4 overflow-x-auto border-b border-hairline"
      >
        <button
          type="button"
          role="tab"
          id={scoreboardTabId}
          aria-selected={tab === "scoreboard"}
          aria-controls={scoreboardPanelId}
          onClick={() => setTab("scoreboard")}
          className={tabButtonClass(tab === "scoreboard")}
        >
          {t.scoreboardTabLabel}
        </button>
        <button
          type="button"
          role="tab"
          id={economyTabId}
          aria-selected={tab === "economy"}
          aria-controls={economyPanelId}
          onClick={() => setTab("economy")}
          className={tabButtonClass(tab === "economy")}
        >
          {t.economyTabLabel}
        </button>
        <button
          type="button"
          role="tab"
          id={itemisationTabId}
          aria-selected={tab === "itemisation"}
          aria-controls={itemisationPanelId}
          onClick={() => setTab("itemisation")}
          className={tabButtonClass(tab === "itemisation")}
        >
          {t.itemisationTabLabel}
        </button>
      </div>

      <div
        role="tabpanel"
        id={scoreboardPanelId}
        aria-labelledby={scoreboardTabId}
        hidden={tab !== "scoreboard"}
        className="flex flex-col gap-4"
      >
        <ScoreboardSection steamAccountId={steamAccountId} matchId={matchId} />
        <CountersSection steamAccountId={steamAccountId} matchId={matchId} />
      </div>

      <div
        role="tabpanel"
        id={economyPanelId}
        aria-labelledby={economyTabId}
        hidden={tab !== "economy"}
        className="flex flex-col gap-4"
      >
        <EconomyCurveSection
          steamAccountId={steamAccountId}
          matchId={matchId}
        />
      </div>

      <div
        role="tabpanel"
        id={itemisationPanelId}
        aria-labelledby={itemisationTabId}
        hidden={tab !== "itemisation"}
        className="flex flex-col gap-4"
      >
        <ItemisationTimelineSection
          steamAccountId={steamAccountId}
          matchId={matchId}
        />
      </div>
    </section>
  );
}
