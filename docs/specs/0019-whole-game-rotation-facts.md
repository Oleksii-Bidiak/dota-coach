# Spec: Whole-game rotation facts — v0

- **Status:** allocated — not yet written
- **Owner:** worktree `wt/rotation`, wave 3
- **Related:** SPEC-0005 §1 (death attribution) and §4 (cross-match patterns),
  SPEC-0022 (the v1 field this deliberately does without),
  `.claude/rules/analysis-quality.md` (the insight ladder)

> **Number reserved 2026-07-28** — see the note in SPEC-0015. Write this from
> `docs/specs/TEMPLATE.md` when the wave opens.

## Problem / why

Surface ally/enemy rotation FACTS as game context. Observation-only by the
insight ladder: a teammate's successful gank is context, not the player's
lesson, and "you didn't use the space" counterfactuals stay banned on tier-2
data.

## Why this is v0, and what v0 means precisely

The backlog used to claim this was free because `killEvents.isGank` sat in the
cached payload. It does not, and never did — `MATCH_FOR_REPORT_QUERY` selects
only `stats { lastHitsPerMinute, deathEvents{time,attacker}, wards{time,type} }`,
verified against the frozen payload `eval/cases/data/8879735392.json`. (SPEC-0005
§1 was right and careful about this: it notes `isGank` exists in the STRATZ
_schema_ and deliberately builds the rotation rule without it.)

**v0 uses only what is genuinely cached** — `deathEvents.attacker`, timestamps,
and the SPEC-0005 §1 lane rule. Zero vendor calls. If v0 turns out to be
enough, the item retires without ever paying for a refetch.

**v1** (`isGank` corroboration) belongs to the SPEC-0022 batch, not here.

## Scheduling constraint worth keeping

Being observation-only is what makes this safe to run in the same wave as
SPEC-0017: an observation emits no focus, so the two tracks never contend for
`pickFocus` in `packages/core/src/analysis/analyze.ts`. If v0 grows a focus,
that pairing is void.
