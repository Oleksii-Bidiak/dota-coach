---
name: implement-spec
description: >-
  Implement an approved spec from docs/specs/ end-to-end, in this repo's house
  process: surface unknowns first, plan riskiest-decisions-first, record
  deviations inline in the spec, finish with quality gates and a founder
  handoff quiz. Use whenever a session picks a BACKLOG item that links to an
  approved spec (SPEC-0003+). Trigger on "implement the spec", "реалізуй
  спеку", or starting any coding task whose contract lives in docs/specs/.
---

# Implement an approved spec

The spec is the contract; the founder approved that exact text. **Implement
strictly to it — do not redesign.** The steps below exist to surface the
gaps between the spec (the map) and the code (the territory) _before_ they
become expensive.

## Step 0 — Load the territory

Read, in full: the spec, everything in its "Related" line, the rules that
apply to the packages you'll touch, and the current code the spec amends.
Only then form an opinion.

## Step 1 — Unknowns pass (before any code)

List what the spec does **not** decide but the implementation must. Sort
each item into exactly one bucket:

- **Ask the founder** — anything that changes the data model, a public
  contract, or what the user sees. Ask in Ukrainian, one question at a
  time, highest-impact first. Do not proceed past an unanswered
  architecture question.
- **Conservative default** — mechanical choices. Pick the smallest option
  that satisfies the spec, and record it (Step 3).

## Step 2 — Plan, riskiest first

Write a short plan ordered by "what the founder is most likely to correct":
data-model / schema changes and user-visible behaviour at the top,
mechanical routine at the bottom. For a non-trivial spec, show the plan
before editing code.

## Step 3 — Implement with a deviations log

- Small commits, Conventional Commits, one logical step each.
- When reality forces a departure from the spec text, take the conservative
  option and record it **inline in the spec** as `_[implemented as: …]_`
  (house precedent: SPEC-0002), in the same commit as the code. A deviation
  that changes behaviour or a contract is not yours to make — stop and ask.
- Never fabricate data or thresholds the spec left open — that's an
  unknown; go back to Step 1.

## Step 4 — Gates (all of them, before "done")

1. `pnpm lint && pnpm typecheck && pnpm test` green; `pnpm eval` if the
   report pipeline or prompts changed.
2. `code-reviewer` subagent on the diff; `docs-sync-reviewer` after the
   feature.
3. Tick the spec's acceptance-criteria boxes and flip its status line in
   the same commit; move the BACKLOG line to Done with the commit hash.

## Step 5 — Founder handoff (his eye on claims and decisions, NOT an exam)

In Ukrainian, provide:

1. What changed and why, in plain words (no codenames from the session).
2. Every deviation and conservative default taken (copy of the
   `_[implemented as]_` notes).
3. Exact commands to see it working by hand (curl / pnpm / browser steps).
4. A quiz block of 2–4 questions drawn from EXACTLY THREE allowed types
   (founder decision 2026-08-15 — the exam half was measured useless twice:
   open recall 0/13 on 2026-08-10, all 13 «не знаю» about engineering
   rationale on 2026-08-12 — while claim-critique found real defects no
   spec, probe or review caught):
   - **«знайди діру»** in a SHIPPED claim, given with no hint — the only
     type that has ever produced a defect;
   - **a returned decision** — one the session took FOR the founder (a gate
     repaired/loosened, a denominator chosen, a strictness trade), handed
     back as «підтверджую / переграємо»;
   - **game/product** — an open question his player experience or product
     taste answers, never his memory of the code.
     NO implementation-recall questions, no options-that-encode-rationale, no
     «знання, яке лишилось» lectures — reference knowledge lives in the spec
     and the Done entry, which sessions read and the founder does not have to.

The quiz runs as a **live walkthrough** (founder decision 2026-07-20 — the
written-exam form failed). Append the questions to `docs/QUIZZES.md`
(newest on top, `status: awaiting walkthrough`, a `> Відповідь:` slot per
question) so they survive between sessions; run in conversation, 2–3 at a
time, «не знаю» is valid on the game/product type and triggers an
explanation with an example from the founder's own matches. **`accepted`
means «the founder's eye passed over the block's claims and decisions» —
never «the founder learned the implementation».** Record a one-line
protocol per question and flip the status to
`accepted via walkthrough (<date>)`. An unwalked quiz does NOT block the
next BACKLOG item — acceptance is deferred, not skipped.

**Walkthroughs run BATCHED, at wave boundaries** (founder decision
2026-07-30 — his synchronous time is the scarcest resource in the project):
do not open a walkthrough per spec as it lands. Instead, when a wave closes
or ≥3 quizzes sit at `awaiting walkthrough`, the next session OPENS with one
combined walkthrough covering the whole queue — related questions merged,
still 2–3 at a time. Every founder-synchronous ask (quiz, card review,
demo-lobby M3 question) is appended to the **Founder queue** section in
`docs/BACKLOG.md` rather than raised as its own blocking request.
