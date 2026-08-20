# API Coverage — Phase 1: A Sixth Teaching Source

No external API integration: every task reads the already-banked corpus at 0 vendor calls — the STRATZ fields this phase touches (`stats.killEvents`, `stats.networthPerMinute`) are already requested by the existing `MATCH_FOR_REPORT_QUERY` and already stored verbatim in the durable `matches.raw` jsonb cache under ADR-0006, so no query, client, schema or endpoint under `packages/dota-client/` is added or changed.

Recorded for the seal-time gate. The detector was run over this phase's ROADMAP
section and returned `{"detected":false,"signals":[]}`; this declaration exists
because the PLAN bodies use the words «wiring» and «GraphQL» when citing
existing code, which can trip the re-run at seal time. Corroborating evidence:
`01-RESEARCH.md` § Standard Stack ("This phase installs no new external
package") and § Package Legitimacy Audit ("Not applicable — no external package
is installed by this phase"). Every plan's `<threat_model>` carries the matching
`T-01-SC` row with disposition `accept` and the same reason.
</content>
