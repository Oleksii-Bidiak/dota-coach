# 0001. Record architecture decisions

- **Status:** accepted
- **Date:** 2026-06-27
- **Deciders:** founder

## Context
This is a solo project heading toward beta, built heavily with AI coding agents.
Decisions made in chat or in someone's head are invisible to future-me, to AI
agents, and to the first hire. We need a durable, low-ceremony record of *why*
things are the way they are.

## Decision
We will keep Architecture Decision Records as numbered Markdown files in
`docs/adr/`, using `docs/adr/TEMPLATE.md`. Documentation is the single source of
truth (see `.claude/rules/documentation.md`); ADRs are the decision layer of that
truth. ADRs are append-only — to change a decision, add a superseding ADR.

## Alternatives considered
- **No formal record (status quo).** Cheapest now, but decisions get lost and
  re-litigated; AI agents can't see rationale. Rejected.
- **Decisions inside CLAUDE.md.** Bloats the always-loaded file (context cost) and
  has no history. Rejected — CLAUDE.md links to ADRs instead.

## Consequences
- Positive: durable rationale; AI agents and future hires stay aligned; cheap to
  write with the `write-spec` skill.
- Negative: small discipline cost — must remember to write one for cross-cutting
  decisions. The `docs-sync-reviewer` subagent helps catch missing ADRs.
- Revisit if: the project gains a team and adopts a heavier RFC process.
