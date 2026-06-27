# 0003. Launch wedge: grinder-first

- **Status:** accepted
- **Date:** 2026-06-27
- **Deciders:** founder

## Context
The product can serve a player's whole lifecycle (new player → improver →
grinder → team). For a solo founder pre-beta, building two distinct UXes at once
(onboarding for newcomers vs deep coaching for ranked players) would split focus
and delay revenue. We must pick one launch wedge. See GO-TO-MARKET §2, §11.

## Decision
Launch **grinder-first**: the paying wedge is the frustrated ranked improver
(~Archon–Divine). The new-player / onboarding experience is deferred to a later
free, SEO-driven top-of-funnel module — not built for MVP.

To keep that expansion cheap, the content/data model is **curriculum-aware from
day one**: domain concepts (last-hitting, warding, rotations, itemization, …) are
tagged with a skill level so a future "beginner" persona reuses the same engine
(`coach-report` + `dota-domain` skills) rather than requiring a second product.

## Alternatives considered
- **Beginner-first.** Bigger TAM and underserved, strong SEO funnel, but weak
  direct monetization (low willingness to pay, high churn) and more content to
  author before any revenue. Rejected for MVP; revisit as a growth module.
- **Both at once.** Splits a solo founder's focus and two UXes; rejected.

## Consequences
- Positive: revenue sooner; tighter MVP scope; clearest ICP for the first spec;
  marketing aimed at one segment.
- Negative: we leave the large newcomer TAM on the table for now (mitigated by the
  curriculum-aware data model + planned beginner module).
- Revisit when: grinder retention/monetization is proven and we want to open the
  top of the funnel; or if onboarding turns out to be the stronger differentiator
  in user research.
