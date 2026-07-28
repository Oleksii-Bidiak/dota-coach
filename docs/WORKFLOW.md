# Workflow (MVP — solo, pre-beta)

Deliberately minimal. Optimised for one person moving fast without losing the
ability to roll back or understand past decisions.

## Branching

- **Single branch: `develop`.** All MVP work lands here. No PRs, no feature
  branches — they'd be pure overhead for a team of one.
- `main` is reserved: it gets the **first beta release** (a tagged, deployable
  commit). Until then, `main` stays untouched.
- **Closed beta deploys from `develop`** (ADR-0008): the beta URL tracks
  `develop` — it's a feedback channel, not a release. `main` and the first
  tag stay reserved for the public beta.
- Reassess at beta: when the first user or contributor arrives, introduce short
  feature branches + PR review (the `code-reviewer` subagent becomes the PR gate).
- **One deliberate exception, from 2026-07-28: P2 runs in short-lived
  worktrees** (`wt/<name>`, at most two at a time). Two AI sessions editing one
  checkout is not a thing; the branches exist to give each a tree, not to gate
  anything. They stay short, rebase onto `develop`, and land **`--ff-only`**, so
  `develop` remains the straight line that `git log --oneline -15` relies on.
  Still no PRs, still no review gate — the rule that changed is "one checkout",
  not "one line of history". Setup and the merge protocol:
  `docs/RUNBOOK.md` §7 and the P2 execution order in `docs/BACKLOG.md`.

## Commits

- **Commit early and often** — one logical step per commit so either you or the
  agent can revert cleanly.
- **Conventional Commits:** `feat:`, `fix:`, `refactor:`, `docs:`, `test:`,
  `chore:`. This gives you a free changelog later.
- **Behaviour change ⇒ docs change in the same commit** (single source of truth).

## Quality gates (enforced, even solo)

1. `pnpm lint && pnpm typecheck && pnpm test` green before a commit is "done"
   (the `test-gate` Stop hook enforces it when source changed).
2. Non-trivial change → run the `code-reviewer` subagent before committing.
3. Finished a feature → run the `docs-sync-reviewer` subagent.
4. The `docs-reminder` hook nudges if you changed code but not docs.

## Spec-first

- Non-trivial feature → write the spec (`write-spec` skill) and get it right
  before coding. Tiny fixes skip this — use judgment.
- Approved spec → implement via the `implement-spec` skill: unknowns pass →
  plan riskiest-first → deviations recorded inline in the spec
  (`_[implemented as: …]_`) → gates → founder handoff with a quiz.

## Working across AI sessions (context survival)

Context lives in three layers; a fresh session reconstructs state from them —
never from chat history:

1. **The repo is the truth.** `docs/BACKLOG.md` = what's next (sessions pick
   from the top and move finished lines to Done with the commit hash);
   specs/ADRs = contracts and decisions; `git log --oneline -15` = what just
   happened. If work isn't committed and reflected in docs, it didn't happen.
2. **Claude's persistent memory** (auto-loaded each session) holds what the
   repo can't: founder context, product theses, cross-repo pointers.
3. **Session resumption:** `claude --continue` reopens the last conversation
   in this directory with full history; `claude --resume` shows a picker;
   `/compact` mid-session compresses per the policy in CLAUDE.md.

Rituals that make this work:

- **Session start:** state the goal in one line (e.g. "беклог: v1b auth") —
  the session reads BACKLOG + the relevant spec itself; no need to re-explain.
- **Session end:** gates green, docs synced, BACKLOG updated, everything
  committed. A session that ends with uncommitted work leaves the next one
  guessing.
- **Mid-task crash/handoff:** commits are per logical step, so the next
  session continues from `git log` + the unticked spec criteria.

## Releases

- Tag releases on `main`: `v0.1.0-beta`, etc. Keep a short `CHANGELOG.md`
  generated from conventional commits.

## Why so light

Process exists to coordinate people and protect against mistakes. Solo, there are
no people to coordinate, so we keep only the parts that protect against mistakes:
tests, docs-as-truth, and a review pass. Everything else waits until beta.
