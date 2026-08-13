import { FreezeFramesSection } from "../components/FreezeFramesSection";

/**
 * The «Стоп-кадри» view (SPEC-0021, given its own address by SPEC-0061).
 *
 * A wrapper and deliberately nothing more: the section already owns the whole
 * behaviour, including the invariant that matters — unrevealed enemies are
 * FILTERED out of the DOM rather than hidden by style, so dev tools cannot
 * answer the question the frame is asking.
 */
export function MatchFramesView({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  return (
    <FreezeFramesSection steamAccountId={steamAccountId} matchId={matchId} />
  );
}
