# Eval cases (ADR-0004 golden set)

Frozen real matches used to judge report quality. The harness lives one level
up (`eval/run.ts`) and calls the SAME `composeReport` pipeline production
serves — same detectors, groundedness gate, prompt, and transport (parity
rule). Run it with `pnpm eval`; freeze a new case with
`pnpm --filter @dotacoach/eval freeze -- --match <id> --account <steam32>`
(add `--from-cache` to read the Postgres corpus instead of the vendor — same
values, 0 calls; jsonb keeps values, not byte order; only works for matches
the corpus already holds).

## Rules

- `data/{matchId}.json` is the raw STRATZ match payload, frozen at capture
  time. **Never delete or re-fetch** — a finished match is immutable and
  comparability across runs depends on it.
- `data/{matchId}.playback.json` (new 2026-07-28) is `playbackData`: positions
  over time plus cs / buyback / rune / purchase events, for all ten players.
  **Adding this file is not re-fetching**, and the rule above is untouched —
  nothing frozen was replaced, so no existing report changed. Written compact
  rather than indented: ~2 MB of position samples nobody reads by eye.
  **Why it was captured in a hurry:** `playbackData` is PERISHABLE. Measured
  2026-07-28, STRATZ serves it for roughly two months and then stops —
  coverage was 9/12 across this set and 4/20 across the wider corpus, zero for
  anything older. **Three cases were already past the window and are
  permanently without it: 8215687652 (2025-03), 8576582862 (2025-11),
  8714787112 (2026-03).** That loss is not recoverable by any vendor call.
  Consequence for anyone adding a case: **capture playback at freeze time**
  (`pnpm --filter @dotacoach/eval capture:playback`), because a case frozen
  today and captured next quarter is a case captured never. It is also the
  reason a tier-3 detector can be validated against nine cases and not twelve —
  say which, rather than reporting an average over a set that silently differs.
  A fourth playback-less case exists ON PURPOSE: 8678912769 (played
  2026-02-05 per the frozen payload's own `startDateTime`, frozen 2026-08-03
  from the corpus cache, long past the window) — the
  2026-07-30 backlog correction froze it strictly for the tier-2
  `macro.vision-gap` purpose, so its missing playback is a recorded property,
  not a mistake to fix.
- `data/{matchId}.benchmark.json` and `.benchmark-higher.json` are bracket
  AGGREGATES, not that game. They follow the same freeze discipline day to
  day, but a change to the benchmark query's SHAPE makes them unreadable —
  the mapper rejects them and every case silently degrades to a report with
  no comparisons. Re-fetch them together, in place:
  `pnpm --filter @dotacoach/eval freeze -- --all --refresh-benchmarks`
  (24 calls), and record the date below.
  **Re-frozen 2026-07-28 (SPEC-0009: per-position + per-minute series).**
  Judged scores from before that date are not comparable — the deterministic
  layer now compares the player against their own role at the same match
  minute, so the reports themselves changed.
- Each case has a `{matchId}.case.json` (machine-read: ids + `knownIssues`
  for the judge's recall check, plus an optional `expect` block — SPEC-0003:
  `insightKinds` maps insight id → `"coaching" | "observation"` and `focus`
  pins the machine part of `GameFocus`; mismatches are hard failures) and a
  `{matchId}.md` with context and expectations. A player's own story about the match (including the
  founder's) is a **hypothesis to check, not ground truth** — the tool exists
  to analyze and debug the player's self-assessment, not to confirm it.
  Since 2026-07-27 that story lives in the optional `playerStory` field
  (Ukrainian, the player's own words; the original 12 cases filled by the
  founder from memory — case 13 legitimately carries none). It is passed to the judge next to `knownIssues` with an explicit
  "hypothesis, don't reward agreement" instruction — the interesting cases
  are where the pipeline sees X but the player remembers Y. This changed
  what the judge measures (first judged run 2026-07-27: it penalizes
  reports that ignore the story) — judged scores from before 2026-07-27
  are not comparable, same rule as the language switch below.
  Expert annotation (ADR-0004 golden set) upgrades a case to ground truth
  later.
- Target set size: 15–20 matches across brackets/roles before the judge is
  trusted (old-repo guidance). Freeze costs ≤2 STRATZ calls per case.
  **Current: 13 cases (2026-08-03)** — one account (founder), lobby brackets
  crusader/archon/legend, roles pos1–pos5, wins and losses, §1×6 / §3×4 /
  observation-only / a no-focus silence case; the 13th (8678912769,
  Venomancer pos5 legend) is the set's first `macro.vision-gap` exerciser —
  frozen 2026-08-03 at 0 vendor calls, deliberately playback-less, no
  `playerStory` (a corpus game the founder has no memory of; the field is
  optional). True cross-bracket diversity
  waits for SPEC-0004 cohorts (b)/(c). Candidates come from
  `pnpm report:candidates` (offline, 0 vendor calls); authoring helper:
  `npx tsx eval/dumpCase.ts <matchId...>` prints the frozen case's real
  template-path report.
- **Cases run with `locale: "uk"`** (the product default, SPEC-0007) — author
  `knownIssues` and the case `.md` in Ukrainian so the judge's recall check
  reads the same language as the report. Hero and bracket names stay English
  in both. Judged scores from before the 2026-07-18 language switch are not
  comparable.
- **Every prompt change → `pnpm eval`** and compare against
  `eval/results/latest.json`. PASS/FAIL comes from the deterministic layer
  only (hard checks + expect blocks); score drops > 0.3 are listed in the
  report as a signal, never an exit code.
- Judge (`JUDGE_MODEL` env) runs on the local OpenAI-compatible server — a
  SIGNAL, not a gate (founder decision 2026-07-18; measured retest noise
  ±1.5/case on the 12-case set). Read its notes, don't obey its number
  (ADR-0002: validate final quality on real Claude interactively).
- Raw payloads stay out of AI-session context — reference them by path.
