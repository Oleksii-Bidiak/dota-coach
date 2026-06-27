# Fair Play — review checklist (always loaded)

The product's reason to exist is honest improvement. Any feature that helps a
player win *this* live match by means other than their own skill is out of scope,
permanently. Use this checklist on every feature and PR.

## Green (allowed)
- Post-match analysis of the user's own replays / match history.
- Aggregated stats, benchmarks vs the user's bracket, progress tracking.
- Drills, quizzes and trainers that run **between** matches.
- Draft *education* tools used pre-queue or post-match (theory, matchup tables).
- Anything inside our **own Dota custom game** lobby (local, Valve-sanctioned).
- Read-only official GSI used to **capture** a finished match for later review.

## Red (never)
- Live overlays that surface enemy info, timers, or suggestions during a ranked
  match to give an edge.
- Reading/writing game memory; injecting into the Dota process.
- Automating input (clicks, key presses, last-hit bots running in real games).
- Modifying Dota game files outside an explicit custom-game workshop project.
- "Auto-draft" or pick suggestions delivered *into* a live drafting phase.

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
