# Root-docs triage — executable brief

**Written:** 2026-08-20, at the end of the session that adopted GSD.
**For:** a later session that will NOT remember the conversation this came from.
Everything needed is here or cited; do not reconstruct intent from chat history,
there is none.

**Governing decision:** `docs/adr/0024-planning-is-the-entry-point.md`. Read it
first. Short version: `.planning/` is the source of truth by AUTHORITY, not by
LOCATION. Do not mass-move `docs/`. Do not rewrite anything in `docs/specs/` or
`docs/adr/` — 123 of the 311 live citations sit in that append-only history, and
editing it to tidy links is forbidden.

## Preconditions — verify before starting

This task is blocked until both are true:

```bash
ls .planning/PROJECT.md .planning/REQUIREMENTS.md .planning/ROADMAP.md
ls .planning/INGEST-CONFLICTS.md    # produced by /gsd:ingest-docs
```

- `/gsd:ingest-docs` has run (103 candidates: 79 specs + 24 ADRs).
- `/gsd:new-project` has run and produced PROJECT / REQUIREMENTS / ROADMAP.

If either is missing, stop and say so. Running them is not part of this task.

**Founder input that must shape the work, verbatim from 2026-08-20:** «зараз
проект не надає продуктової цінності». The triage question for every document is
therefore _does this help decide what makes the product worth a player's
attention_ — not _is it tidy_.

## What to do, file by file

`docs/` root only. `docs/specs/`, `docs/adr/`, `docs/business/`,
`docs/protocols/`, `PRIVACY*.md` and both `*-ARCHIVE.md` files are **not in
scope** — history, published text, or already handled by ingest.

| Document                                                                                                   | Action                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WORKFLOW.md`                                                                                              | **Retire.** GSD is the workflow now. Replace the file's body with a one-line pointer to `.planning/` and ADR-0024, or delete it and update the 3 citations — either way, say what replaced it.                                                                      |
| `PRODUCT.md`, `ROADMAP.md`                                                                                 | **Absorbed** by `.planning/PROJECT.md` / `REQUIREMENTS.md` / `ROADMAP.md`. Verify the absorption actually happened; if a thesis survives only in `PRODUCT.md`, cite it from `.planning/PROJECT.md` rather than copying it.                                          |
| `DATA-VERDICTS.md`                                                                                         | **Cite from `.planning/`, leave in place.** This is the anti-confabulation index and the highest-value document in the repo. It must be reachable in one hop from `PROJECT.md`.                                                                                     |
| `REPLAY-INVENTORY.md`, `EVENT-SOURCES.md`, `ANALYSIS-ROUTES.md`, `VENDOR-INVENTORY.md`, `SKILL-CATALOG.md` | **Cite from `.planning/`, leave in place.** Add a `.planning/KNOWLEDGE.md` index naming each, one line each, saying what question it answers.                                                                                                                       |
| `RUNBOOK.md`                                                                                               | **Cite from `.planning/`, leave in place.** Operator-facing, Ukrainian, still current.                                                                                                                                                                              |
| `AUDIT-2026-08.md`                                                                                         | **Mark superseded in its header**, pointing at `.planning/codebase/CONCERNS.md`. Its own header already warns its numbers do not self-update, and the 2026-08-20 map found it is where two stale figures came from. Keep the file — it is a dated snapshot.         |
| `ARCHITECTURE.md`                                                                                          | **Keep as intent.** `.planning/codebase/ARCHITECTURE.md` is derived from the code; this one is what we meant. Cross-link both so neither is mistaken for the other.                                                                                                 |
| `BACKLOG.md` (256 KB)                                                                                      | **Propose a cut, do not make it.** Extract the live head rows into `.planning/todos/pending/`, one file per item. Everything below the head: leave alone, list what you would drop, and put that list in front of the founder. Never delete a backlog row silently. |
| `QUIZZES.md`                                                                                               | See the verdict below.                                                                                                                                                                                                                                              |

## Quizzes — verdict recorded 2026-08-20 (founder decision)

The protocol allowed three question types. Two of them are planning questions
asked too late:

- **Type 1, «ось зашиплена заява — знайди діру»: LIVES.** It is the only
  mechanism in the project with a proven catch record (travel boots → detector
  withdrawn; «свіжий семпл ≠ живий» → 369 corpses; the lotus illusion → M3 lab
  trigger). It becomes a short ledger of OPEN claims awaiting the founder's eye —
  not a block appended to every wave.
- **Types 2 and 3 (a decision the session made FOR the founder; a game/product
  question): MOVE FORWARD into `/gsd:discuss-phase`,** where they change what
  gets built instead of auditing what already shipped.

Implement that: create the type-1 ledger, and state in the new location that
types 2–3 are now discuss-phase inputs. `QUIZZES.md` itself becomes history.

## You may decide alone

Everything in the table above, plus: link updates, index creation, header notes,
and the retirement of `WORKFLOW.md`. Use judgement; the shape is decided.

## STOP and ask the founder

1. **Blockers in `INGEST-CONFLICTS.md`.** GSD deliberately surfaces
   LOCKED-vs-LOCKED conflicts as unresolved. Those are owner rulings, never
   yours.
2. **Which `BACKLOG.md` rows are dead.** Propose; do not cut.
3. **Whether `docs/` stays a public folder.** `PRIVACY.md` / `PRIVACY.en.md` are
   published text, not planning, and their home is a product decision.
4. **Anything where two documents disagree and neither is obviously newer.** The
   repo's rule is that the doc wins over code, but between two docs there is no
   rule — ask.

## Gates before committing

```bash
pnpm docs:path-audit     # every cited source path exists
pnpm docs:field-audit    # every replay-field claim is in the dump
pnpm lint                # 12/12
pnpm test                # needs the dev DB: docker compose up -d postgres
pnpm build:smoke         # the artifact still starts and serves
```

**If you move or retire a document, add its new location to `LIVING_DOCS` in
`apps/api/src/scripts/docsPathAudit.ts`.** A gate that stops seeing a file goes
green about nothing, which is the exact failure this repo was bitten by twice on
2026-08-20 (`pnpm build` green on a dead artifact; `pnpm test:e2e` green on
nothing).

## Definition of done

- `.planning/PROJECT.md` reaches every still-authoritative knowledge document in
  one hop.
- Every retired document says what replaced it.
- No file under `docs/specs/` or `docs/adr/` was modified.
- All five gates green, and the founder has answered the STOP list.
