# Eval cases (ADR-0004 golden set)

Frozen real matches used to judge report quality. The harness lives one level
up (`eval/run.ts`) and calls the SAME `composeReport` pipeline production
serves — same detectors, groundedness gate, prompt, and transport (parity
rule). Run it with `pnpm eval`; freeze a new case with
`pnpm --filter @dotacoach/eval freeze -- --match <id> --account <steam32>`.

## Rules

- `data/{matchId}.json` (+ `.benchmark.json`) is the raw STRATZ payload,
  frozen at capture time. **Never delete or re-fetch** — comparability across
  runs depends on it.
- Each case has a `{matchId}.case.json` (machine-read: ids + `knownIssues`
  for the judge's recall check, plus an optional `expect` block — SPEC-0003:
  `insightKinds` maps insight id → `"coaching" | "observation"` and `focus`
  pins the machine part of `GameFocus`; mismatches are hard failures) and a
  `{matchId}.md` with context and expectations. A player's own story about the match (including the
  founder's) is a **hypothesis to check, not ground truth** — the tool exists
  to analyze and debug the player's self-assessment, not to confirm it.
  Expert annotation (ADR-0004 golden set) upgrades a case to ground truth
  later.
- Target set size: 15–20 matches across brackets/roles before the judge is
  trusted (old-repo guidance). Freeze costs ≤2 STRATZ calls per case.
- **Every prompt change → `pnpm eval`** and compare against
  `eval/results/latest.json` (the runner fails on regressions > 0.3).
- Judge (`JUDGE_MODEL` env) runs on the local OpenAI-compatible server — a
  weak grader; regression signal, not absolute truth (ADR-0002: validate
  final quality on real Claude interactively).
- Raw payloads stay out of AI-session context — reference them by path.
