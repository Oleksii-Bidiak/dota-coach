> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: OpenDota parsed-match source (P2 item 4a) — WITHDRAWN

- **Status:** **withdrawn 2026-07-28, never written** — see ADR-0012
- **Owner:** was worktree `wt/opendota`, wave 1
- **Related:** ADR-0012 (the decision), SPEC-0023 (withdrawn with it),
  SPEC-0024 / SPEC-0025 (what replaced it)

## Why this number is burned rather than reused

The spec was going to describe adopting OpenDota's parsed-match payload as our
tier-2 source. The verify-first probe it opened with killed its own premise:
`od_data.has_parsed` is `false` on every match probed, including one taken from
`/proMatches`, and not one of `lh_t`, `purchase_log`, `obs_log`, `teamfights`
or `lane_efficiency_pct` appears in any response. Full evidence and reasoning
in ADR-0012.

Two things worth keeping from the work, since they are the reason the answer
came before the code:

1. **The five fields were never verified.** `docs/SKILL-CATALOG.md` marked them
   `(verify)` and deferred verification into this item, while `docs/BACKLOG.md`
   described them as "probe-verified". The backlog was wrong, and a spec written
   from it would have been built against fields nobody had seen.
2. **The probe survives** as `pnpm --filter @dotacoach/dota-client probe:opendota`.
   It is the re-runnable answer to "did OpenDota start parsing again", which is
   the only trigger that would revive this number's subject.

The number stays burned. A future OpenDota integration gets a fresh spec, so
that this record of a rejected direction keeps pointing at what was actually
checked and when.
