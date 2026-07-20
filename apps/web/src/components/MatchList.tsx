import type { MatchSummary } from "@dotacoach/core";

import { dateLocale, useLocale, useUiStrings } from "../i18n";
import { HeroPortrait } from "./HeroPortrait";

interface MatchListProps {
  matches: MatchSummary[];
  selectedMatchId: number | null;
  onSelect: (matchId: number) => void;
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Recent ranked matches — pick one to generate its report (spec 0001 "list"). */
export function MatchList({
  matches,
  selectedMatchId,
  onSelect,
}: MatchListProps) {
  const t = useUiStrings();
  const { locale } = useLocale();
  const formatDate = (unixSeconds: number): string =>
    new Date(unixSeconds * 1000).toLocaleDateString(dateLocale(locale), {
      day: "numeric",
      month: "short",
    });

  if (matches.length === 0) {
    return <p className="text-slate-400">{t.emptyMatches}</p>;
  }
  return (
    <ul className="flex flex-col gap-2" aria-label="Recent ranked matches">
      {matches.map((match) => (
        <li key={match.matchId}>
          <button
            type="button"
            onClick={() => onSelect(match.matchId)}
            aria-pressed={match.matchId === selectedMatchId}
            className={`flex w-full items-center justify-between gap-4 rounded-lg border px-4 py-3 text-left transition ${
              match.matchId === selectedMatchId
                ? "border-emerald-500 bg-slate-900"
                : "border-slate-800 bg-slate-900/50 hover:border-slate-600"
            }`}
          >
            <span className="flex items-center gap-3">
              <span
                className={`rounded px-2 py-0.5 text-xs font-semibold ${
                  match.won
                    ? "bg-emerald-900 text-emerald-300"
                    : "bg-rose-950 text-rose-300"
                }`}
              >
                {match.won ? t.winBadge : t.lossBadge}
              </span>
              <HeroPortrait heroId={match.heroId} />
              <span className="text-slate-200">
                {t.heroLabel(match.heroId)}
              </span>
            </span>
            <span className="flex items-center gap-4 text-sm text-slate-400">
              <span>
                {match.kills}/{match.deaths}/{match.assists}
              </span>
              <span>{formatDuration(match.durationSeconds)}</span>
              <span>{formatDate(match.startDateTime)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
