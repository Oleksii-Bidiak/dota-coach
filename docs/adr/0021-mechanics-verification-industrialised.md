# 0021. Mechanics verification industrialised: the scripted lab, replay measurement, and the verification ledger

- **Status:** accepted
- **Date:** 2026-08-16
- **Deciders:** founder (live at the sitting)
- **Extends:** ADR-0015 (mechanic knowledge tiers and predicates). Nothing in
  0015 is superseded; this ADR adds the machinery its addendum planned and two
  source classes it did not have.

## Context

ADR-0015 classified mechanic knowledge into M1 (declared in the feed), M2
(derived from feed data under a written rule) and M3 (emergent engine/unit-AI
behaviour — «where the coaching value is highest and the decay is invisible»),
and its 2026-07-30 addendum recorded the founder's intention: our own custom
game as the M3 verifier, with a trigger — the M3 queue exceeding ~5 unverified
claims. **The trigger fired 2026-08-13** (5 questions queued: two tower-aggro
claims, Assassinate LoS, the TP-scroll grant on respawn, Lotus-reflection
`damage_source_name` ownership), and one of the five gates the last batch-2
card verdict, which in turn gates the timing-heroes batch and a deploy
precondition.

At the 2026-08-16 sitting the founder framed the underlying scaling problem
directly: «фізично важко буде перепровіряти в лоббі усі механіки з точки зору
часу», while wanting mechanics knowledge to GROW (a planned item/hero/mechanic
synergy feature needs it). His examples (tower re-aggro onto creeps, the
hidden switch radius and delay when a hero attacks a hero under tower — both
true, «але з нюансами») are all M3, all patch-movable, all invisible to every
data file. He also asked for two things ADR-0015 never specified: **the cases
the lab CANNOT verify must be recorded and visible in the operator console**,
and the custom game's public face is an explicit goal — «кастомка для
маркетингу», visibility as a foundation for success.

Three further facts constrain the design:

- The demo-lobby protocol for Assassinate LoS already notes that demo-mode
  dummies cannot cast on command — a scripted lobby can (Lua-driven bots
  cast); the manual path is not just slow, it is WEAKER.
- Unit-level constants (tower acquisition range and kin) are NOT in the
  dota2.com datafeed (it serves heroes/abilities/items/patch notes). ADR-0015
  deferred reading local game files behind a fair-play-reviewer pass. The lab
  dissolves that problem: a running custom game can READ unit properties via
  the scripting API at runtime and emit them as a run artifact — no file
  reading, same official values.
- Our own banked replay streams (every damage event with attacker unit and
  timestamps, positions, modifiers) already carry the empirical SIGNATURES of
  M3 mechanics at corpus scale — the «нюанси»: switch latencies, priority
  patterns, exception rates. Nothing reads them for this purpose yet.

## Decision

**1. The M3 verifier is the scripted custom-game lab.** Each written protocol
in `docs/protocols/` becomes a scripted, re-runnable scenario inside our own
custom game (Workshop Tools, Lua): setup, orders, observation, verdict — run
by a human, read by a human, re-run after any patch for minutes instead of
evenings. This keeps ADR-0015 rule 5's epistemics (truth about M3 comes from a
lobby run with a human) and changes only its cost. `ContentProvenance`
gains the class **`scripted-lab`** alongside the existing protocol form; a
scripted verdict records the script version and patch it ran on.

**2. Replay measurement is a source class for M3 NUANCES — distributions,
never rules.** A pre-registered probe over banked replay data may
characterise an M3 mechanic empirically (e.g. the distribution of tower
target-switch latency after a hero attacks a hero in range). Class name:
**`replay-measured`**. Its epistemics are observational: it can bound, refute
or quantify a claim, and it re-measures itself every patch from fresh
replays — patch-resilient by construction (ADR-0014's own argument). It can
never establish the RULE; rules belong to the lab. Every replay-measured
claim passes the house verification protocol (pre-registered bar, kill rule,
control) like any other data-derived claim.

**3. Verification state is a LEDGER, not folklore.** Every M2/M3 claim the
product rests on gets a registry row: tier, provenance class, status, the
observable it depends on, last verified patch, and — decisively — the status
**`unverifiable-by-lab`** for the rare cases no scripted scenario can
reproduce (founder's explicit requirement). The ledger is visible in the
operator console (`#admin`) with coverage counts and the awaiting queue, so
«how much of our mechanics knowledge is currently verified» becomes a number
an operator reads, not a feeling. A claim with no ledger row is the new
definition of unverified.

**4. The custom game is also a marketing surface, by design and not by
accident.** The same lab lobby doubles as a shareable «test what you think
you know» artifact — the one place the fair-play invariant explicitly allows
everything (CLAUDE.md invariant 2). Building the lab builds the seed of that
public face; the marketing shape itself is a separate, later decision.

**5. Source-class table (rule 5 of ADR-0015, extended).**

```
values of live mechanics        → datafeed snapshot (committed JSON)
existence of a system           → patch notes, general section
churn per ability               → patch notes keyed by ability_id
truth about M3 (the RULE)       → scripted-lab run (or a manual lobby protocol)
M3 nuances at scale (the SHAPE) → replay-measured probe, pre-registered
unit-level constants            → lab run artifact (runtime read, not VPK files)
```

## Alternatives considered

- **Keep verifying by hand in demo lobbies.** Rejected by the founder's own
  time arithmetic; also weaker than scripting for any claim needing a
  commanded enemy cast.
- **Read local game files (VPK/KV) for unit constants.** Still deferred, as
  in ADR-0015 — the lab's runtime read makes it unnecessary for every case so
  far named.
- **Community tables.** Still banned (SPEC-0035; the tower-aggro precedent).
- **Deriving M3 rules from replay statistics alone.** Rejected: observation
  cannot isolate variables or prove a rule; it earns only the `replay-measured`
  class with its stated limits.

## Consequences

- **Positive.** Patch-day re-verification of the whole M3 battery drops from
  founder-evenings to a scripted run; more than one person can eventually run
  it (the addendum's stated hope).
- **Positive.** The five queued M3 questions and the last batch-2 verdict
  (Sniper/Assassinate) become the lab's first battery — the queue that fired
  the trigger is the acceptance test.
- **Positive.** The synergy feature (items/heroes/mechanics) gets its
  foundation for free: datafeed flags + the modifiers stream (purge/dispel
  telemetry at corpus scale) + ledger-verified M3 claims to compose from.
- **Negative.** The lab is real engineering (a Workshop addon) with its own
  bit-rot; Valve moves the scripting API without notice. Priced in: the lab
  carries a self-test scenario, and a lab that cannot run marks the whole M3
  ledger stale rather than silently green.
- **Negative.** `unverifiable-by-lab` rows accumulate and someone must read
  them — the ledger makes the debt visible, it does not pay it.
- **Guard.** The lab work starts with the `fair-play-reviewer` pass the
  ADR-0015 addendum already required for workshop tooling. Everything runs in
  our own lobby — Green by construction; nothing here touches live matches.

The feature contract lives in SPEC-0074.
