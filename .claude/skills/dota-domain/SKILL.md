---
name: dota-domain
description: >-
  Authoritative Dota 2 domain vocabulary and conventions for this codebase: roles
  and position numbers, lanes, game phases, core metrics, and common terms.
  Consult this whenever modelling Dota concepts, naming domain types, writing
  coaching logic, or interpreting match data, so terminology stays correct and
  consistent across the app.
---

# Dota 2 domain knowledge

Use these definitions when naming types, writing logic, or generating coaching
text. Consistency here keeps `packages/core` coherent.

## Roles (positions)

- **Pos 1 — Carry / Safelane core.** Farm-dependent, scales late.
- **Pos 2 — Mid.** Tempo/space, often the early playmaker.
- **Pos 3 — Offlane.** Durable initiator/space-creator.
- **Pos 4 — Soft support / roamer.** Tempo, ganks, vision.
- **Pos 5 — Hard support.** Vision, saves, sacrifices farm.

## Lanes & sides

- Radiant (bottom-left) vs Dire (top-right).
- Safelane / offlane are relative to the team; the safelane has the closer tier-1
  and easier creep equilibrium.

## Game phases (used by coach-report)

- **Laning** ~0–10 min · **Mid** ~10–25 · **Late** ~25+. Coaching is evaluated
  per phase, never as a single blended score.

## Core metrics

- **CS / last hits / denies** — laning economy and lane control.
- **GPM / XPM** — gold/experience per minute (benchmark by bracket+role).
- **Net worth**, **stuns**, **hero damage**, **building damage**, **camps
  stacked**, **wards placed/dewarded** — role-weighted (don't judge a pos 5 on
  net worth).
- **IMP** — STRATZ contribution score (−100..+100). **Removed from the product
  2026-08-12 (SPEC-0051):** not fetched, not shown, not a headline. Know the
  term because players use it; never reintroduce it as a metric of ours.

## Macro concepts (coaching surface area)

- Wave management, tempo/power spikes, rotations, vision control, objective
  control (towers, Roshan), high-ground sieging, buyback economy, smoke ganks.

## Brackets (benchmark cohorts)

Herald, Guardian, Crusader, Archon, Legend, Ancient, Divine, Immortal. Always
benchmark a player against their own bracket and role.

> If you're unsure whether a term/metric is real or how it maps, check STRATZ via
> the schema explorer rather than inventing it.
