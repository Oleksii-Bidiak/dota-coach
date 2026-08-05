import type { MatchPlayback, PlayerPlayback, PositionSample } from "./playback";

/**
 * Our own parser's output, mapped into the SAME vocabulary the vendor playback
 * produces (SPEC-0037 ⚠ Q2).
 *
 * That sameness is the whole point of the decision, not a convenience: a
 * detector must not be able to tell which source it read. If it could, every
 * detector would eventually grow a branch per source, the §E fire-rate
 * comparison would be measuring two different programs, and the parser would
 * be a parallel universe rather than a replacement.
 *
 * Lives in `core` rather than beside `mapStratzPlayback` in `dota-client`
 * because this is not a vendor payload — it is ours. Plain data in, plain data
 * out, no validation: narrowing the stored jsonb is the caller's job at the
 * edge, since `core` carries no runtime dependencies and therefore no zod.
 */

/** One line of the Go parser's JSONL output, already on the STRATZ grid. */
export interface DerivedPositionSample {
  timeSeconds: number;
  heroId: number;
  x: number;
  y: number;
}

/** The `match_replay_derived` payload as our parser writes it. */
export interface DerivedReplay {
  positions: DerivedPositionSample[];
}

/**
 * Who played which hero. The replay identifies heroes; only the cached match
 * payload knows the people behind them, and detectors address players by
 * `steamAccountId`.
 */
export interface ReplayRosterEntry {
  steamAccountId: number;
  heroId: number;
  isRadiant: boolean;
}

export interface MapReplayDerivedInput {
  matchId: number;
  durationSeconds: number;
  derived: DerivedReplay;
  /** Players in payload order — the mapped output keeps that order. */
  roster: readonly ReplayRosterEntry[];
}

/**
 * Builds a `MatchPlayback` from parser output.
 *
 * **Only `positions` is populated, and the other four streams stay absent.**
 * This is a combination the vendor never produces — STRATZ serves all five
 * streams together or none — so it is worth stating why it is honest rather
 * than lossy: absent means "this source does not carry it", which is exactly
 * true here, and every detector already treats an absent stream as a reason to
 * stay silent (`.claude/rules/analysis-quality.md`: missing data ⇒ the
 * detector is silent and the gap is reported, never estimated).
 *
 * **Two of the three shipped finders tolerate that; the third does not, and
 * the corpus measurement is what found it.** `findDeadMapDeaths` and
 * `findRotationDeaths` read `positions` and guard on it alone.
 * `findSpaceCreationRuns` also reads `csEvents`, through `?? []` — so on a
 * positions-only source it does not stay silent, it reports
 * `selfCsCount: 0 / alliedCsCount: 0 / alliedCsGold: 0`. Those zeros are
 * FABRICATED, which is the one thing `.claude/rules/analysis-quality.md`
 * forbids outright, and no caller can tell them from a real zero.
 *
 * Nothing user-facing is affected today — no production path points that
 * finder at this source — and the fix belongs to whichever spec first does
 * (SPEC-0037 §E report, founder queue). Recorded here because the next person
 * to wire a detector to parser output will read this file first.
 *
 * A roster hero with no samples gets NO `positions` array rather than an empty
 * one — an empty array would claim the parser looked and found the hero
 * nowhere, which is a different (and false) statement.
 *
 * **Samples past `durationSeconds` are kept, not trimmed** — and this is the
 * one place the two sources are genuinely distinguishable, so it is stated
 * rather than hidden. A `.dem` carries a post-game tail (measured on match
 * 8845485881: positions to 2918 s against a reported duration of 2773 s — the
 * ~145 s tail SPEC-0033 already characterised), while vendor playback stops at
 * the horn. Trimming would make the sources look identical by destroying data
 * we actually have, which is the wrong direction: the shipped finders all
 * bound their scans by a death time or by `durationSeconds`, so the tail
 * reaches none of them today, and whether it ever changes a finding is a
 * question for the SPEC-0037 §E comparison to MEASURE rather than for this
 * mapper to pre-empt.
 */
export function mapReplayDerived(input: MapReplayDerivedInput): MatchPlayback {
  const byHero = new Map<number, PositionSample[]>();
  for (const sample of input.derived.positions) {
    const samples = byHero.get(sample.heroId);
    const mapped: PositionSample = {
      timeSeconds: sample.timeSeconds,
      x: sample.x,
      y: sample.y,
    };
    if (samples === undefined) byHero.set(sample.heroId, [mapped]);
    else samples.push(mapped);
  }

  return {
    matchId: input.matchId,
    durationSeconds: input.durationSeconds,
    players: input.roster.map((entry): PlayerPlayback => {
      const player: PlayerPlayback = {
        steamAccountId: entry.steamAccountId,
        heroId: entry.heroId,
        isRadiant: entry.isRadiant,
      };
      const samples = byHero.get(entry.heroId);
      if (samples !== undefined) {
        // Sorted here for the same reason the vendor mapper sorts: the type's
        // contract promises ascending time so that no consumer re-sorts.
        player.positions = [...samples].sort(
          (a, b) => a.timeSeconds - b.timeSeconds,
        );
      }
      return player;
    }),
  };
}
