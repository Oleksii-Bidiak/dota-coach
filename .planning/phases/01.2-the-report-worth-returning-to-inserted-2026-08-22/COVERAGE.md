# API Coverage — Phase 1.2: The Report Worth Returning To

No external API integration: this phase adds a **guard at an already-integrated
vendor's mapping edge** and rebuilds a rendering surface. `deathEvents` is a
STRATZ field this repo has fetched and mapped since long before this phase
(`packages/dota-client/src/stratz/queries.ts:222`, `schemas.ts:48`,
`map.ts:164`); the fix sanitizes a payload that is **already in the Postgres
jsonb cache**, re-mapped on every request per ADR-0006. No query is widened, no
new endpoint is consumed, and **no vendor call is made by any task in this
phase** — which is the whole reason the fix is retroactive across the existing
corpus at zero cost.

Recorded rather than skipped silently: the deterministic detector returned
`detected: false` over this phase's ROADMAP scope at plan time. This
declaration exists so a seal-time re-run over the PLAN bodies — which
necessarily contain the words «api», «vendor», «GraphQL» and «integrate»,
the workspace package being named `apps/api` and the defect living in
`packages/dota-client` — cannot produce a false block on a phase that makes no
vendor call at all.

**The one thing that would change this verdict:** `killEvents` is named in
`01.2-RESEARCH.md` as the richest reachable trade-context signal for Trust
Defect ①, and it is **fetched but never validated**. Mapping it would be a new
vendor-surface commitment requiring a pre-registered bar and a
`docs/DATA-VERDICTS.md` entry before it may back a rule. The research
recommends it stay out of this phase for exactly that reason. If a plan ever
brings it in, this file is wrong and must be rewritten, not amended.
