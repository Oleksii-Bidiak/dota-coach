import {
  formatMatchClock,
  formatMatchDate,
  type MatchSummary,
} from "@dotacoach/core";
import { Chip } from "@dotacoach/ui";

import { useLocale, useUiStrings } from "../i18n";
import { matchHref } from "../routing";
import { HeroPortrait } from "./HeroPortrait";

interface MatchListProps {
  matches: MatchSummary[];
  /** Fires as the row is taken — the story snapshot; the `href` navigates. */
  onPick: (matchId: number) => void;
}

/** Recent ranked matches — a row is a LINK to the match page (SPEC-0075). */
export function MatchList({ matches, onPick }: MatchListProps) {
  const t = useUiStrings();
  const { locale } = useLocale();
  // One "now" for the whole list: rendering "today" on one row and
  // "yesterday" on the next because the clock ticked mid-render would be a
  // baffling bug to read.
  const now = Date.now();

  if (matches.length === 0) {
    return <p className="text-muted">{t.emptyMatches}</p>;
  }
  return (
    <ul className="flex flex-col gap-2" aria-label={t.listRecentMatches}>
      {matches.map((match) => (
        <li key={match.matchId}>
          <a
            href={matchHref(match.matchId, "report")}
            onClick={() => onPick(match.matchId)}
            className="flex w-full flex-col items-start gap-2 border border-hairline bg-panel px-4 py-3 text-left no-underline transition hover:border-hairline-hi sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <span className="flex items-center gap-3">
              <Chip tone={match.won ? "positive" : "negative"}>
                {match.won ? t.winBadge : t.lossBadge}
              </Chip>
              <HeroPortrait heroId={match.heroId} />
              <span className="text-hi">{t.heroLabel(match.heroId)}</span>
              {/* SPEC-0075: role + bracket off the same history call; absent
                  fields drop from the line, never guessed. */}
              {(match.role !== undefined || match.bracket !== undefined) && (
                <span className="font-mono text-copy-3xs tracking-label text-dim uppercase">
                  {[match.role, match.bracket]
                    .filter((part) => part !== undefined)
                    .join(" · ")}
                </span>
              )}
            </span>
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              <span>
                {match.kills}/{match.deaths}/{match.assists}
              </span>
              <span>{formatMatchClock(match.durationSeconds)}</span>
              <span>{formatMatchDate(match.startDateTime, locale, now)}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
