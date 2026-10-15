# State

- **Updated:** 2026-10-15
- **Current phase:** 1 — Coach v0 (dossier + model bake-off). Not started.
- **Last decision:** the reset (ADR-0031). The model is the coach; metrics are
  evidence; the statistics base stays and ships. Pre-reset docs and planning
  deleted; history at git tag `pre-reset-2026-10-15`.

## Next step

Build `buildMatchDossier` for Doom 8978267656 (founder's account) from the
banked streams, look at the dossier, then wire the CLI and run the first model.

## Open questions for the founder

- Model and per-match price ceiling — answered by the phase 1 bake-off.
- Push the `pre-reset-2026-10-15` tag to the remote?

## Known operational debt

See `docs/BACKLOG.md` — replay/playback capture cadence lapsed since
2026-08-27; Postgres OOM on large derived rows.

Rules of this file: ≤40 lines; overwritten, not appended.
