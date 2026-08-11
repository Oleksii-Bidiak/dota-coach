# Fair Play — review checklist (always loaded)

The product's reason to exist is honest improvement. Any feature that helps a
player win _this_ live match by means other than their own skill is out of scope,
permanently. Use this checklist on every feature and PR.

## Green (allowed)

- Post-match analysis of the user's own replays / match history.
- Aggregated stats, benchmarks vs the user's bracket, progress tracking.
- Drills, quizzes and trainers that run **between** matches.
- Draft _education_ tools used pre-queue or post-match (theory, matchup tables).
- Anything inside our **own Dota custom game** lobby (local, Valve-sanctioned).
- Read-only official GSI used to **capture** a finished match for later review.

## Red (never)

- Live overlays that surface enemy info, timers, or suggestions during a ranked
  match to give an edge.
- Reading/writing game memory; injecting into the Dota process.
- Automating input (clicks, key presses, last-hit bots running in real games).
- Modifying Dota game files outside an explicit custom-game workshop project.
- "Auto-draft" or pick suggestions delivered _into_ a live drafting phase.
- **Vision, fog and detection state in any live or real-time-inferred form** —
  who can currently see whom, where the fog is, whether a ward or an invisible
  unit is detected. Red regardless of where the data came from or how it was
  transformed: a live answer to "can the enemy see me right now" IS a wallhack,
  which is the vector this list exists to name, and it is the one kind of data
  where a delayed or approximated version is still the same cheat.
  _Added 2026-08-11, when SPEC-0045 began banking `is_visible_radiant` /
  `is_visible_dire` off finished replays. **Post-match use of those fields is
  Green** — the Dota client itself lets anybody who loads a replay toggle full
  vision, and "you walked into ground their ward covered" is exactly the kind
  of lesson this product exists for. The rule is written now, while there is no
  consumer to break, because until now only the ARCHITECTURE stopped this field
  reaching a live surface, and an architecture is not a rule._

## The founder's own test for post-match data (2026-08-11)

> «Все, що ти можеш дізнатись, дивлячись реплей, або те, що API від Valve
> дозволяє взяти, — це чесно. Я можу скачати реплей і подивитись за будь-яким
> гравцем, навіть змінити налаштування туману на повну видимість або на
> видимість для будь-якої сторони. Якщо це може зробити кожен — використання
> всіх цих даних абсолютно чесне.»

**Could any player obtain this themselves, from the replay or from Valve's own
API?** If yes, using it post-match is Green — including the fog fields, which is
the question that produced this formulation. The test is about the DATA, and it
does not soften anything above it: the Red list still applies to the live form
of the same data, because a player cannot obtain a live answer that way.

## Amber (stop and ask)

- Any real-time GSI consumer. Ask: does the user gain an edge they couldn't get
  themselves right now? If yes → Red. Capture-for-later → Green.
- New native modules, desktop-overlay capabilities, or anything touching the
  game client. Route to the `fair-play-reviewer` subagent before merging.

## Why this is also the safe choice

During a live match, official GSI already limits data to the player's own role
to prevent cheating — so a read-only post-match design stays inside what Valve
exposes. The risky vectors (memory reads, input automation, file mods) are the
ones associated with VAC bans. Staying Green protects users' accounts and ours.
