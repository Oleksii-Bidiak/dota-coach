# 0018. The beta does not ship under the name «DotaCoach»

- **Status:** accepted
- **Date:** 2026-08-11
- **Deciders:** founder

## Context

Web research for the H2 strategy (`docs/business/STRATEGY-2026H2.md` §2.1)
found the name occupied twice over. **dotacoach.gg** is a live, actively
maintained Overwolf overlay app (Rho Technologies; claims 1M+ users; from
$1.99/mo) whose core feature set — rune/Roshan timers, buyback tracking,
mid-match audio coaching — is live in-match assistance, the exact thing our
fair-play invariant exists to reject. **dota.coach** is a human-coaching
marketplace operating since 2020. A brand is hard to reverse: every public
artifact (deploy URL, SEO pages, testimonials, community posts) compounds
the cost of a later rename, and «DotaCoach» would contest our own brand
searches against a bigger incumbent while inheriting its live-assist
reputation.

## Decision

We will not take the product to external users under the name «DotaCoach».
Choosing the new name is a founder-queue step (candidates + domain check)
that must complete before Phase C external contact — concretely: the
ADR-0013 friends-checkpoint may run under the working name (2–3 reports
handed to friends leave no public trace), the deploy and closed beta may
not. The repo, package names, and internal docs keep the working name for
now — renaming them is mechanical and carries none of the public-trace
cost.

## Alternatives considered

- **Keep the name and compete** — rejected: the incumbent is bigger and
  older, its live-assist positioning would bleed into ours, and our own
  brand searches would land users on a product we ethically oppose.
- **Rename everything now, repo included** — rejected: pure overhead while
  zero external users exist; the public surface is what matters, and it
  does not exist yet.

## Consequences

- Positive: no public artifact is ever created under a contested name; the
  naming step has a concrete gate (before the deploy), not «someday».
- Negative / trade-offs: internal docs and the repo keep a name we know is
  temporary; nothing public-facing may ship the working name as a brand
  string in the meantime.
- Follow-ups: the founder-queue naming decision (`docs/BACKLOG.md`);
  trigger to revisit this ADR: none foreseen — a new name supersedes the
  working one by a follow-up ADR if the choice itself proves contentious.
