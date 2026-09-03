# Documentation — contracts are written, journals are generated

Two kinds of document exist here and they follow opposite rules.

## Contracts (hand-written, few, small)

What the system does and what its data means: `CLAUDE.md`, `.claude/rules/`,
`docs/ARCHITECTURE.md`, `docs/PRODUCT.md`, a spec in `docs/specs/`, an ADR in
`docs/adr/`. A behaviour or contract change updates its contract in the same
commit.

A spec is required only when a non-trivial feature has a **contract someone
else must implement against** — a data shape, an endpoint, a user-visible
output. It is not required to start work, and it is not the entry point to
thinking. Use `docs/specs/TEMPLATE.md`; every spec carries a **Premise** and a
**Verify** command. If the premise cannot be checked by running something, it
is a note, not a spec — put it in the commit message.

Decisions that are cross-cutting or hard to reverse (stack, data source, auth
model, fair-play boundary) get an ADR. ADRs are append-only: supersede, never
rewrite.

## Journals (generated, never hand-written)

What was measured, what a field holds, what coverage exists, what a route
produced. These belong under `docs/generated/`, computed by a command, with the
command named in the file. A measurement written by hand is a memory of a
measurement: it ages silently and then gets cited as current.

If you are about to hand-write a table of results, stop and write the script
that prints it instead.

## The archive is not a source

`docs/archive/` holds the pre-2026-09-03 corpus: 93 specs, five registries,
five journals. Every file carries a HISTORICAL banner.

**Nothing in `docs/archive/` is normative.** It may be read for history — what
was tried, what a number was on a date — and it may never be cited to justify
or refuse work. A sentence there is not a rule, a prohibition, or a licence.
Git holds the full history either way.

## Planning artifacts age too — a blocker carries a Verify command

`.planning/phases/**/*.md` — CONTEXT, RESEARCH, PLAN, SUMMARY, LEARNINGS — are
hand-written journals. They were deliberately NOT quarantined, because GSD reads
them and a phase's own decisions are worth keeping. That makes them the one
remaining place where an expired premise can still govern today's work.

**A sentence that BLOCKS or GATES future work carries a Premise and a Verify
command, or it does not block.** Without a command, "this cannot be planned
yet" is a note about how things looked on the day it was written, and the next
reader has no way to tell a live blocker from a discharged one except by
re-deriving it.

- **Premise:** what must be true for the block to hold.
- **Verify:** the command that answers it today, in one line.
- **When it is checked, stamp the outcome in place** — date, command, result —
  so the next reader inherits an answer instead of a question.

**The case that produced this rule.** `01.9-CONTEXT.md` § "The one thing that
must be true before this phase can be planned honestly" carried two premises
and no command. Checked 2026-09-03: one was DISCHARGED (the preservation pass
ran — 40 `.dem` on disk) and the other was STILL TRUE but never a blocker (the
`stun_duration` referee is unbuilt because `messages` is not a banked stream,
which gates one rung of one task — and the founder's own D-06 ruling already
chose to ship durations behind a structural label rather than wait for it). The
sentence read as a hard stop on a whole phase; neither half of it was one. It
took a measurement to find that out, and the measurement was two greps.

This is the same failure the doc quarantine addressed, in the one directory the
quarantine could not touch. The fix is not to archive planning artifacts — it is
to make their blocking claims checkable.

## One home per fact (unified 2026-09-03)

Two roadmaps existed with colliding phase numbers — "Phase 2" meant «Depth +
features» in `docs/ROADMAP.md` and «Deploy» in `.planning/ROADMAP.md`. The
split is now by LIFECYCLE: `.planning/` is execution state that changes every
phase; `docs/` is product truth that changes rarely.

| fact | its one home |
| --- | --- |
| Committed phases, goals, success criteria | `.planning/ROADMAP.md` |
| Which phase is open and why | `.planning/STATE.md` |
| Requirements traced to phases | `.planning/REQUIREMENTS.md` |
| Cross-phase defects blocking a ship | `.planning/WINDOWS.md` |
| What an executor must know before planning | `.planning/PROJECT.md` (bounded by `docs/PRODUCT.md`) |
| Personas, stories, success criteria, horizons | `docs/PRODUCT.md` |
| Unphased work, one line each | `docs/BACKLOG.md` |
| System shape and portability seams | `docs/ARCHITECTURE.md` |
| Operator procedures | `docs/RUNBOOK.md` |
| Measurements, inventories, coverage | `docs/generated/` (computed) |
| History | `docs/archive/` (non-normative) |

**Numbered phases exist in exactly one file.** A direction with no committed
phase is a horizon in `docs/PRODUCT.md` § 7 and carries no number. The
strategy document's Phases A–D are DIRECTIONS, not phases, and say so.

## Standards

- Prose plus tables, not walls of text. One fact, one home; link, don't repeat.
- Code examples must compile and match real signatures.
- A document that tells the reader what NOT to do is written as a requirement
  on the result instead (see `.claude/rules/analysis-quality.md`).
- Length is a defect signal. A 300-line spec is describing a process, not a
  contract.
