import {
  formatMatchClock,
  formatMatchDate,
  type MatchSummary,
} from "@dotacoach/core";
import { Chip } from "@dotacoach/ui";

import { useLocale, useUiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";

interface MatchListProps {
  matches: MatchSummary[];
  selectedMatchId: number | null;
  onSelect: (matchId: number) => void;
}

/** Recent ranked matches — pick one to generate its report (spec 0001 "list"). */
export function MatchList({
  matches,
  selectedMatchId,
  onSelect,
}: MatchListProps) {
  const t = useUiStrings();
  const { locale } = useLocale();
  // One "now" for the whole list: rendering "today" on one row and
  // "yesterday" on the next because the clock ticked mid-render would be a
  // baffling bug to read.
  const now = Date.now();

  if (matches.length === 0) {
    return <p className="text-slate-400">{t.emptyMatches}</p>;
  }
  return (
    <ul className="flex flex-col gap-2" aria-label={t.listRecentMatches}>
      {matches.map((match) => (
        <li key={match.matchId}>
          <button
            type="button"
            onClick={() => onSelect(match.matchId)}
            aria-pressed={match.matchId === selectedMatchId}
            className={`flex w-full flex-col items-start gap-2 rounded-lg border px-4 py-3 text-left transition sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${
              match.matchId === selectedMatchId
                ? "border-emerald-500 bg-slate-900"
                : "border-slate-800 bg-slate-900/50 hover:border-slate-600"
            }`}
          >
            <span className="flex items-center gap-3">
              <Chip tone={match.won ? "positive" : "negative"}>
                {match.won ? t.winBadge : t.lossBadge}
              </Chip>
              <HeroPortrait heroId={match.heroId} />
              <span className="text-slate-200">
                {t.heroLabel(match.heroId)}
              </span>
            </span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-400">
              <span>
                {match.kills}/{match.deaths}/{match.assists}
              </span>
              <span>{formatMatchClock(match.durationSeconds)}</span>
              <span>{formatMatchDate(match.startDateTime, locale, now)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
