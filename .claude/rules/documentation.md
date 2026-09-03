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

## Standards

- Prose plus tables, not walls of text. One fact, one home; link, don't repeat.
- Code examples must compile and match real signatures.
- A document that tells the reader what NOT to do is written as a requirement
  on the result instead (see `.claude/rules/analysis-quality.md`).
- Length is a defect signal. A 300-line spec is describing a process, not a
  contract.
