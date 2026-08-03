# Documentation is the single source of truth (always loaded)

In this project, **docs lead and code follows.** The spec describes the intended
behaviour and contract; the code is one implementation of it. When they disagree,
the doc is right and the code is a bug — or the doc must be updated first, on
purpose. This is the most important workflow rule here.

## The loop (Spec-Driven Development)

1. **Spec before code.** Any non-trivial feature starts with a spec in
   `docs/specs/` (use the `write-spec` skill + `docs/specs/TEMPLATE.md`). For a
   tiny fix, a spec isn't required — use judgment.
2. **Implement to the spec.** Code realises the spec; the spec is the acceptance
   criteria. Tests assert the spec.
3. **Behaviour changes? Doc changes in the SAME commit.** Never let an endpoint,
   schema, or user-facing behaviour drift from its doc. A PR/commit that changes
   behaviour without touching docs is incomplete.
4. **Decisions → ADRs.** Cross-cutting or hard-to-reverse choices (stack,
   data source, auth model, fair-play boundary) get an Architecture Decision
   Record in `docs/adr/` (`docs/adr/TEMPLATE.md`). ADRs are append-only: don't
   rewrite history, add a superseding ADR.

## Where docs live (the map)

- `docs/ARCHITECTURE.md` — system shape, stack, portability seams. **Always
  current.**
- `docs/ROADMAP.md` — phased plan.
- `docs/adr/` — decision log (immutable; supersede, don't delete).
- `docs/specs/` — per-feature behaviour + contract (the acceptance criteria).
- `docs/protocols/` — reproducible demo-lobby verification procedures for
  emergent-tier (M3) content; each is named by a
  `ContentProvenance.verifiedBy.protocol` path and updated with every run.
- `docs/business/` — go-to-market, monetization, metrics.
- `docs/WORKFLOW.md` — how we work (branching, commits, releases).
- Inline: TSDoc on public functions/types; comments explain **why**.

## Standards

- Docs are prose + tables, not walls of text. Keep each doc focused; link rather
  than duplicate (one fact, one home).
- Code examples in docs must compile / match real signatures.
- When you finish a feature, run the `docs-sync-reviewer` subagent: it checks the
  code matches its spec and flags drift.
- A soft Stop hook reminds you if source changed but `docs/` didn't.

> Why this matters for a solo founder heading to beta: the docs are your future
> teammate, your onboarding, your contract with paying users, and the thing AI
> agents read to stay aligned. Cheap to maintain now, priceless later.
