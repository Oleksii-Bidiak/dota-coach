# Backlog

Rewritten 2026-10-15 at the reset (ADR-0031). Unphased work, one entry each,
≤80 lines. Phased work lives in `.planning/ROADMAP.md`. A done item is
deleted, not ticked — git remembers.

## Operations — the corpus is perishable

- **Replay and playback capture lapsed.** Last weekly run 2026-08-20; next
  was due 2026-08-27. Replays die in <57 days, STRATZ playback in ~2 months,
  backfill is impossible. Run `pnpm replay:acquire` and `pnpm
playback:capture` for the founder's recent matches before phase 1 needs
  them (`docs/RUNBOOK.md`).
- **Parser-version drift.** ~1,127 banked matches were parsed by older parser
  versions and carry fewer streams. `pnpm replay:reparse-local` covers only
  `.dem` still on disk (40 files, 2.1 GB).
- **Probe scripts still call `derivedPayload()` directly** and get the local
  Postgres killed (signal 9) on fresh rows. Migrate each to
  `derivedRowSelection()` + `foldDerivedRow()` (`db/derivedPayload.ts`) on
  contact — the dossier builder must use the folded read from day one.

## Storage — needs an ADR before beta

- `match_replay_derived` is ~94% of the database at ~8 MB per match
  (`item_states` 39%, `modifiers` 22%, `damage` 19%). Projection at 100
  accounts: hundreds of GB per year, cumulative. ADR-0029 tiers storage; the
  remaining decision is what the coach needs kept raw versus derived. Decide
  after phase 2, when the tools show which streams the coach actually reads.

## Deploy-coupled (lands with the deploy, roadmap phase 6)

- `data/mechanics-snapshot.json` must ship inside the artifact — the API
  loads it at module init (`corpus/activatableItems.ts`).
- Per-IP rate limit on `/api/auth/steam/return` — belongs at the proxy.
- LLM key handling: API key server-side only, per-account call budget like
  the vendor budget (ADR-0007), cost logged per call.

## UI-rework queue (appearance only; batched, never the driver)

- No sideways page scroll at 1600 / 1280 / 390 on the three detail views
  («Ефекти», «Шкода», «Лікування»); wide tables scroll inside their own box.
- The pinned band (tabs + lens + window) holds while a long table scrolls.
- «Автоатака» and «Відновлення» rows read as rows, not as gaps.

## Ideas, unscheduled

- Render a 2D minimap frame at tick t as a coach tool (`docs/COACH.md`, path F).
- Mechanics lab in our own custom game (ADR-0015/0021) — feeds the coach's
  `mechanic` tool with verified engine behaviour.
