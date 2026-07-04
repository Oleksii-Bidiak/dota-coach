# Eval cases (ADR-0004 golden set — seed)

Frozen real matches used to judge report quality. The full eval harness lands
in **v1b** (port `run.ts`/`rubric.ts`/`judge.ts` from `../dota-analytics/eval`
— parity rule: eval calls the SAME functions production calls).

## Rules

- `data/{matchId}.json` is the raw STRATZ payload, frozen at capture time.
  **Never delete or re-fetch** — comparability across runs depends on it.
- Each case has a `{matchId}.md` with context and expectations. A player's
  own story about the match (including the founder's) is a **hypothesis to
  check, not ground truth** — the tool exists to analyze and debug the
  player's self-assessment, not to confirm it. Expert annotation (ADR-0004
  golden set) upgrades a case to ground truth later.
- Target set size: 15–20 matches across brackets/roles before v1b's judge is
  trusted (old-repo guidance).
- Raw payloads stay out of AI-session context — reference them by path.
