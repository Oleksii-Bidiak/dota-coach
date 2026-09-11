# API Coverage — Phase 9

No external API integration: this phase reads a local `.dem` file with the
in-repo Go parser (`services/replay-parser`, `dotabuff/manta`) and banks the
result in Postgres. It adds no vendor client, no endpoint against STRATZ or
OpenDota, and no external SDK — `pnpm replay:reparse-local` and
`pnpm probe:substrate` both make **zero vendor calls** by design, and
`09-RESEARCH.md` § Package Legitimacy Audit records that the phase adds no
external package in any ecosystem.

The one HTTP route this phase adds
(`GET /api/players/:steamAccountId/matches/:matchId/gold-ledger`, plan `09-05`)
is an endpoint this repository SERVES, not one it consumes. It reads the vendor
cache and `match_replay_derived`, and `damageService.ts`'s hard contract —
copied verbatim — forbids it from fetching.

**Detector result at plan time, 2026-09-11:**
`node gsd-core/bin/lib/api-coverage.cjs --json` over the Phase 9 ROADMAP section
returned `{"detected": false, "signals": []}`. This declaration is written
anyway, so that a seal-time re-scan over the PLAN bodies — which necessarily
contain the words "route", "endpoint" and "wiring" — cannot block the seal on a
false positive.
</content>
