# Architecture

Rewritten 2026-10-15 at the reset (ADR-0031). The product has two layers — a
statistics **base** and an AI **coach** (`docs/PRODUCT.md`) — and the code is
four planes, each feeding the next. The coach's design rationale is
`docs/COACH.md`.

## Stack

| Layer          | Choice                                                         | Why                                                                |
| -------------- | -------------------------------------------------------------- | ------------------------------------------------------------------ |
| Monorepo       | pnpm workspaces + Turborepo                                    | Shared types, one toolchain, cached builds                         |
| Web            | React + Vite SPA, Tailwind v4, recharts                        | Talks only to `apps/api`                                           |
| API            | Fastify + TypeScript                                           | Owns vendor keys, LLM keys, caching, auth                          |
| Domain core    | Pure TS (`packages/core`)                                      | No Node/DOM/React — reusable by every future client                |
| Vendor clients | `packages/dota-client` (STRATZ, OpenDota, Valve datafeed)      | Server-side only; maps vendor JSON to core types                   |
| Replay parser  | Go + `dotabuff/manta` (`services/replay-parser`)               | Operator CLI only; the single source of game state (ADR-0016/0019) |
| DB             | PostgreSQL + Drizzle                                           | Immutable match data cached as `jsonb` (ADR-0006)                  |
| Auth           | Bearer tokens; Steam OpenID is the only issuer (ADR-0009/0010) | Native clients later                                               |

## The four planes

```
.dem ──► 1. DATA ──► 2. STATE ──► 3. METRICS ──► 4. COACH ──► surfaces
          parser      per-second    pure fns,      LLM judges,
          streams     state of 10   numbers only   cites evidence
                      players
```

### 1. Data — what the replay says

`pnpm replay:acquire` downloads, parses and deletes `.dem` files (they die in
under 57 days); the Go parser writes ~27 JSONL streams (positions, deaths,
damage, modifiers, heals, abilities, items and item state, resources, gold-lost
steps, owned units, metadata, game events). They land in
`match_replay_derived` (one `jsonb` column per stream, `parserVersion`,
`streamManifest`). STRATZ `playbackData` is banked weekly into
`match_playback` (ADR-0013). What a `.dem` holds and what we read:
`docs/REPLAY-INVENTORY.md` + `docs/generated/`.

Coverage is per match: a match without a stream simply has less evidence.

### 2. State — what the game looked like at second t

Pure functions in `packages/core` reconstruct, for all ten players, position,
HP/mana, cooldowns, items, level and alive/dead at any second, plus the gold
ledger by source. Death episodes (`match_episode_facts`) are a banked slice of
this plane.

### 3. Metrics — numbers, never verdicts

Pure functions over state: CS and gold curves, gold by source, damage / heal /
effect matrices (who did what to whom with what), fight segments, item timings,
finders (dead-map deaths, rotations, space creation, lane creep duel),
comparison with the same hero in the same bracket, and **referees** for the
checkable half of a counterfactual (reach in time, gold available, cooldown
up). Mechanics come from Valve's datafeed (`packages/core/src/mechanics/`).

A metric returns numbers with ids and ticks. It does not decide whether
anything is worth saying. The base layer renders metrics directly.

### 4. Coach — judgement

The `LlmCoach` port (`packages/core/src/llm/`) with adapters Local
(Ollama / LM Studio), Anthropic (API key) and BYOK (ADR-0002), selected by
config. Two shapes, in order:

- **v0 — dossier.** `buildMatchDossier` (core, pure) assembles metrics and
  candidate moments, each with an id; one model call writes the analysis
  citing those ids.
- **v1 — tools.** The same data exposed as tools (`stateAt`, `events`,
  `fight`, `goldLedger`, `benchmark`, `mechanic`, `reach`); an agent loop in
  `apps/api` lets the model check its own hypotheses. Dialogue on the match
  page uses the same loop.

A **citation verifier** (core, pure) checks every claim's ids exist and every
number and time in the text matches what it cites; a failing claim is cut.

LLM keys live in `apps/api` only. Cost and latency are logged per call.

## Surfaces

- **Match page** — statistics views (scoreboard, timeline, damage, healing,
  effects) + the coach's analysis + dialogue. Views are `#/match/<id>/<view>`
  (`.claude/rules/frontend.md`).
- **Rooms** — token link to one match for the party (ADR-0022).
- **Progress** — focus and habit tracking across matches.

## Portability seams

1. `packages/core` is pure: ports here, adapters in apps.
2. API-first: every client calls `apps/api`; nothing calls a vendor or an LLM
   from the browser.
3. Token auth, not cookie-only.
4. Platform-neutral components in `packages/ui` (`packages/ui/CLAUDE.md`).
5. User-facing text renders through typed catalogs in `packages/core/src/i18n/`.

Desktop later = a Tauri shell over the same web UI plus a read-only GSI
listener for post-match capture (fair-play review required). Mobile later =
Expo reusing `core` + `ui`.

## Fair-play boundary

- Everything is computed **after** a match. The coach never runs on a live game.
- Forbidden everywhere: game-memory reads, process injection, input
  automation, game-file modification.
- The parser is operator-CLI only; no HTTP route reaches it.
- Our own custom game (`dota-custom/`, future) is the one place in-game logic
  is allowed.
