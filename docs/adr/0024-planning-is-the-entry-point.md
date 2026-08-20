# 0024. `.planning/` is the entry point; `docs/` keeps the record

- **Status:** accepted
- **Date:** 2026-08-20
- **Deciders:** founder (directive, verbatim: «GSD — це власний spec-driven цикл
  - головний цикл» and «.planning/ - джерело істини. перенести і структурувати
    все туди»), with the shape chosen after the citation count below was measured

## Context

The founder adopted GSD Core as the project's main spec-driven cycle on
2026-08-20 and declared `.planning/` the source of truth, asking that everything
be moved and structured there.

Taken literally, that means physically relocating `docs/` — 3.1 MB across 121
markdown files. The measurement that shapes this decision was taken before any
file moved:

- **311 citations of `docs/*.md` paths exist**, and they are not decorative.
- **73 are outside `docs/`** — in `.claude/rules/`, `.claude/skills/`,
  `.claude/agents/`, and in TSDoc inside shipped code (`episodeFacts.ts`,
  `accountDeletion.ts`, and roughly a dozen operator probes).
- **238 are inside `docs/`, of which 123 sit in `docs/specs/` and `docs/adr/`.**

That last number is the constraint. `.claude/rules/documentation.md` makes ADRs
append-only — "supersede, don't delete" — and specs are the record of what was
built and why. Rewriting 123 citations inside those files is not a link update;
it is editing the record of the past so it points at the present. A repo that
edits its own history to keep links tidy has given up the thing that makes the
history worth keeping.

There is also a narrower fact about GSD itself: it reads only its own files —
`PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `STATE.md`, `config.json`,
`codebase/`, `research/`, `todos/`, `phases/`. A directory named
`.planning/knowledge/` is inert to every GSD command. Physical location does not
confer authority on anything; being read first does.

## Decision

**We will make `.planning/` the source of truth by AUTHORITY, not by LOCATION.**

1. `.planning/` is the **entry point**. A session — human or agent — starts at
   `.planning/PROJECT.md`, `ROADMAP.md`, `STATE.md` and `.planning/codebase/`.
   What is not reachable from there is not part of the current plan.
2. `docs/` remains the **record**: `docs/adr/` stays the append-only decision log
   (new ADRs, including this one, are still written there), `docs/specs/` stays
   the per-feature contract archive, and the ledgers stay history.
3. Knowledge that must influence planning is **cited from `.planning/`**, never
   merely stored near it. A knowledge document nobody links from `.planning/` is
   not authoritative, regardless of which directory holds it.
4. Documents genuinely **superseded** are retired on purpose, one at a time, each
   with a line saying what replaced it. `docs/WORKFLOW.md` is the first: GSD is
   now the workflow.
5. Nothing in `docs/specs/` or `docs/adr/` is rewritten to accommodate any of
   this.

## Alternatives considered

- **Physical migration of everything into `.planning/`** — the literal reading of
  the directive. Rejected: it requires rewriting 123 citations inside append-only
  history, which contradicts `.claude/rules/documentation.md`, and it buys
  appearance rather than authority. Available later at lower cost: once a
  document has no live citations, moving it breaks nothing.
- **Leave `docs/` as the entry point and treat `.planning/` as GSD scratch** —
  rejected by the founder's directive, and rightly: two entry points is how the
  present confusion was reached.
- **Duplicate the knowledge documents into `.planning/`** — rejected outright.
  Two copies of one fact is the drift `services/replay-parser/contract.json`
  exists to prevent, applied to prose where nothing can test it.

## Consequences

- **Positive:** history stays intact and citable; no mass rename; GSD gets a
  clean entry point immediately; the expensive question ("what still matters?")
  is answered by what gets cited from `.planning/`, which is a decision made once
  per document instead of a bulk move.
- **Positive:** the audits keep working. `pnpm docs:path-audit` treats
  `docs/specs/` and `docs/adr/` as out of scope precisely because they are
  history; that carve-out and this ADR are the same reasoning.
- **Negative:** two directories remain, so "where does this go?" is a live
  question for every new document. Rule of thumb: a decision → `docs/adr/`; a
  feature contract → `docs/specs/`; anything about what we are doing NOW →
  `.planning/`.
- **Negative:** `docs/` will keep bulk that nobody reads. Accepted: unread bulk
  that is correctly cited costs storage, while a broken citation costs trust.
- **Revisit when:** a knowledge document has zero live citations from `docs/` and
  from code. At that point moving it into `.planning/` breaks nothing, and the
  literal migration the founder asked for becomes free. `pnpm docs:path-audit`
  is where that check belongs.

> ADRs are append-only. To change a decision, write a new ADR that supersedes
> this one and set this one's status to "superseded by ADR-XXXX".
