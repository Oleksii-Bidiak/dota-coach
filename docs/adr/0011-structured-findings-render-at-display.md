# 0011. Structured findings, rendered at display time

- **Status:** allocated — not yet written
- **Date:** reserved 2026-07-28
- **Deciders:** Oleksii

> **Number reserved 2026-07-28.** This repo has no ADR index and no allocator,
> so two parallel worktrees would both compute "next is 0011" and git would
> merge the two differently-slugged files without a conflict. Write this from
> `docs/adr/TEMPLATE.md` when wave 5 opens.

## Context (the shape of the problem, so the stub is not empty)

`Report` is already stored whole as JSONB. The structure is not the problem —
every user-visible **string** is rendered at generation time and frozen into
that JSON, which is what creates the "generated in the wrong language → pay to
regenerate" edge SPEC-0007 left open. `DeathPatternShare` is the tidiest
example of the disease: a `text` field holding rendered prose sitting right
next to the `count`/`total`/`games` it was rendered from.

## Why this one gets an ADR and a wave to itself

The blast radius is the whole report pipeline: `domain/report.ts` → all seven
detectors → `analyze.ts` and `buildNarrative` → `lessonGate.ts` →
`groundedness.ts` (whose `allowedNumberTokens` currently derives its whitelist
_from rendered text_, so it cannot survive the change unexamined) → all six
core i18n catalogs → the four `lessons/*` modules → a versioned payload
migration in `postgresReportStore.ts` → `reportService.ts` and
`progressService.ts` → four web components → the entire eval harness and every
frozen case.

That set is a superset of what every other P2 item touches. A worktree is not
merely unnecessary here — it is actively harmful, because there is nothing left
for a second track to own.

The LLM narrative is the deliberate exception: it stays frozen in its
generation language, because a model's prose is not a template.
