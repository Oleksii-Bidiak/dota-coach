# Roadmap

Rewritten 2026-10-15 at the reset (ADR-0031). The only roadmap. Every phase
ends with the founder's verdict on his own matches — Doom 8978267656,
Jakiro 8978000115, WK 8879735392 — not with a gate count.

Rules of this file: ≤100 lines; a phase is a sentence of what the product can
do afterwards; no phase journals — decisions go in commit messages, contracts
in `docs/`.

## Coach track

### 1. Coach v0 — dossier and model bake-off ← CURRENT

- `packages/core`: `buildMatchDossier(parsed, player)` — pure; assembles
  existing finders, episode facts, matrices, benchmarks and item timings into
  a compact dossier where every item has an id and a tick.
- `packages/core`: citation verifier — ids exist, numbers and times match.
- `apps/api`: CLI `pnpm coach -- --match <id> --player <steam32> --model <id>`;
  logs tokens, cost, latency.
- Bake-off: 3 matches × (local qwen 9B + 2–3 Claude models), outputs shuffled
  and unlabelled for the founder.
- **Done when:** the founder has a verdict per output (useful? any factual
  error?) and picks the model and the per-match price ceiling — or says why
  the path fails.

### 2. Coach v1 — tools and the whole match

- Per-second state for ten players and the gold ledger by source (salvaged
  from the old phase 9 plan, as tools, not as a phase of facts).
- Tools: `stateAt`, `events`, `fight`, `goldLedger`, `benchmark`, `mechanic`,
  `reach`. Agent loop in `apps/api`.
- Analysis of any player, a pair, or a team.
- **Done when:** the coach answers W1 for the founder's AM-style game with
  claims he can verify against the replay.

### 3. Dialogue on the match page

- The same agent answers the player's questions about one match on
  `#/match/<id>/coach`. Post-match only.
- **Done when:** the founder asks his own questions on his matches and gets
  answers he trusts.

### 4. Switch and demolition

- The report path runs through the coach.
- Delete `lessonGate`, `EPISODE_RULES`, `MATCHUP_CARDS`, detector template
  text, `BANNED_GENERIC_PHRASES` / `OBSERVATION_ADVICE_BLACKLIST`, eval hard
  checks built on them. Detectors become metric functions feeding the dossier
  and the base layer.
- **Done when:** no code path decides what to say by threshold; `pnpm test`
  green.

### 5. Eval and cost

- Golden set: the founder's matches with his note on «що насправді вирішило».
- Regression run per prompt / model change: factual errors, usefulness judge,
  cost.
- **Done when:** a prompt change can be judged in one command.

### 6. Deploy and closed beta

- Deploy, security, vendor independence, rebrand — compressed from the old
  phases 2/4/5/6. Pricing: base subscription + coach.

## Base track (parallel)

### B1. Full match record

Remainder of old phase 7: all ten players at Dota Plus parity — damage,
mitigation, healing, control, items, economy. Numbers only.

### B2. Draft and meta

Matchups, lane pairings, power spikes, patch meta. Numbers only.

## Research track

### R1. Consequence model

A win-probability / gold-swing model trained on the corpus, to put numbers on
«які були б наслідки». Starts when the parsed corpus is large enough to train
on; until then the coach states consequences as hypotheses.
