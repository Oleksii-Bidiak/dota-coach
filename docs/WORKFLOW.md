# Workflow (MVP — solo, pre-beta)

Deliberately minimal. Optimised for one person moving fast without losing the
ability to roll back or understand past decisions.

## Branching
- **Single branch: `develop`.** All MVP work lands here. No PRs, no feature
  branches — they'd be pure overhead for a team of one.
- `main` is reserved: it gets the **first beta release** (a tagged, deployable
  commit). Until then, `main` stays untouched.
- Reassess at beta: when the first user or contributor arrives, introduce short
  feature branches + PR review (the `code-reviewer` subagent becomes the PR gate).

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

## Releases
- Tag releases on `main`: `v0.1.0-beta`, etc. Keep a short `CHANGELOG.md`
  generated from conventional commits.

## Why so light
Process exists to coordinate people and protect against mistakes. Solo, there are
no people to coordinate, so we keep only the parts that protect against mistakes:
tests, docs-as-truth, and a review pass. Everything else waits until beta.
