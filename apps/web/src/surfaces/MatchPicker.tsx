import { PLAYER_STORY_MAX_CHARS } from "@dotacoach/core";
import { SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchRecentMatches } from "../api";
import { MatchList } from "../components/MatchList";
import { ErrorNote, Loading } from "../components/Notices";
import { useUiStrings } from "../i18n";

export interface MatchPickerProps {
  steamAccountId: number | null;
  /**
   * The story is the SNAPSHOT taken at pick time, never the live draft.
   * Navigation is the row's own `href` (SPEC-0075: rows are links —
   * middle-click and copy work); this callback only records the story.
   */
  onPick: (matchId: number, story: string | undefined) => void;
}

/** Choose a match, and optionally say what you thought happened (SPEC-0018). */
export function MatchPicker({ steamAccountId, onPick }: MatchPickerProps) {
  const t = useUiStrings();
  const [storyDraft, setStoryDraft] = useState("");

  const matches = useQuery({
    queryKey: ["matches", steamAccountId],
    queryFn: () => fetchRecentMatches(steamAccountId!),
    enabled: steamAccountId !== null,
  });

  return (
    <>
      {matches.isError && <ErrorNote error={matches.error} />}
      {matches.isLoading && <Loading>{t.loadingMatches}</Loading>}
      {matches.isSuccess && (
        <section
          aria-label={t.regionMatchPicker}
          className="flex flex-col gap-3"
        >
          <SectionHeading>{t.pickMatch}</SectionHeading>
          {/* SPEC-0076: the stored window is honest data, not an error state —
              one plain sentence, no tone drama. */}
          {matches.data.source === "cache" && (
            <p className="text-sm text-muted">{t.matchesStoredWindowNote}</p>
          )}
          <label className="flex flex-col gap-1 text-sm text-body">
            {t.storyLabel}
            <textarea
              value={storyDraft}
              onChange={(event) => setStoryDraft(event.target.value)}
              maxLength={PLAYER_STORY_MAX_CHARS}
              rows={3}
              placeholder={t.storyPlaceholder}
              className="border border-hairline-hi bg-panel p-2 text-hi placeholder:text-dim"
            />
          </label>
          <MatchList
            matches={matches.data.matches}
            onPick={(matchId) => {
              const story = storyDraft.trim();
              onPick(matchId, story === "" ? undefined : story);
            }}
          />
        </section>
      )}
    </>
  );
}
