# 0023. Exit from community vendors (STRATZ, OpenDota) — staged, Valve-first, rollback per stage

- **Status:** accepted
- **Date:** 2026-08-18
- **Deciders:** founder (directive, verbatim: «потрібно відмовитись від нього.
  і від opendota. якщо не вийде - відкатити назад»)

## Context

On 2026-08-18 the founder hit «STRATZ responded with HTTP 503» on the app's
first screen. The same-day diagnostic (3 sequential operator calls) measured
**both community vendors degraded at once**: STRATZ returned 503 on a minimal
constants ping — a balancer-level «No server is available to handle this
request», i.e. before any GraphQL validation, which rules out our own query
widening (`7772a82`) as the cause — and OpenDota's `/health` returned 500.
The product's first screen dying on a third party's outage is the symptom;
the dependency is the disease.

`docs/AUDIT-2026-08.md` §4 had already split STRATZ into two roles (durable
match cache + benchmarks vs playback capture) and priced a one-shot removal
honestly: «відмова від (а) сьогодні = відмова від більшості наявних уроків».
This ADR does not overturn that arithmetic — it converts the founder's
directive into a staged program where each stage is independently shippable,
independently reversible, and names what it loses.

What already exists on our side of the fence (measured at decision time):

- The matches list (`apps/api/src/routes/players.ts` →
  `fetchRecentRankedMatches`) makes an unconditional live vendor call on
  every load — the call that died on the founder's screen. _[Corrected the
  same day by the docs-sync review: it is NOT the only one. The progress
  route calls the vendor live and unconditionally too
  (`loadProgressHistory` → `ingestHistory` → `fetchPlayerMatchHistoryRaw`,
  no fallback), and period-reports does so conditionally (cold cache or
  `refresh`). Stage A covers the matches list; progress/period vendor-down
  behaviour is stage A2 — its own spec, because serving a progress VERDICT
  off a knowingly stale window is a contract question, not just a fallback.]_
  The genuinely vendorless serving routes are room/team-layer/damage/
  reconstruction, asserted by forbidden-client tests (SPEC-0073/0075).
- `player_match_summaries` holds the ranked-history window per account
  (founder's account: 1631 rows, freshest fetched 2026-08-18) and
  `mapStratzMatchFacts` already maps a stored row to domain facts.
- The GC salt route (`services/replay-parser/cmd/salt`, probe
  `gcSaltProbe.ts`) already mints replay salts without OpenDota, self-capped
  at 12/day as insurance.
- Own-corpus benchmarks exist as a precedent (`DUEL_BENCHMARKS`, ADR-0017).
- The Valve datafeed client (official, keyless) already serves
  items/heroes/patches.

What does NOT exist: `STEAM_API_KEY` (unset) and a GC Steam account in env
(unset). Both are founder-minted credentials and gate the stages below.

## Decision

We exit STRATZ and OpenDota **in stages, behind the existing ports**, so that
«відкатити назад» is a wiring change per stage, never archaeology. The STRATZ
adapter is not deleted until the last consumer of its role is replaced or its
loss is explicitly accepted.

| stage | what changes                                                                                                                                                | prerequisite                          | named loss if the vendor half dies                                                                                                       | rollback                             |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| **A** | Request path survives vendor-down: matches list falls back to `player_match_summaries`; everything else is already cache-only. SPEC-0076.                   | none — shipped with this ADR          | none (fallback only)                                                                                                                     | remove the fallback branch           |
| **B** | Discovery moves primary to the **official Valve Web API** (`GetMatchHistory` + `GetMatchDetails`, durable-cached like ADR-0006); STRATZ list query retired. | `STEAM_API_KEY` (founder, ~2 min)     | T2 depth (deathEvents, per-minute series, laneReport) for **new** matches arrives only via our parser (window (14, 57] days, ~83% reach) | re-register the STRATZ adapter       |
| **C** | Replay acquisition salts move from OpenDota `POST /request` to the GC route; cap policy re-decided (12/day insurance vs measured weekly need).              | GC Steam account decision (founder)   | `publicMatches` rank-band sampling has **no replacement** — public-cohort growth by band stops; Immortal etalon feed (STRATZ ladder) too | re-enable the OpenDota salt path     |
| **D** | Benchmarks recomputed from **our own corpus** (ADR-0017 pattern); a cell below the sample floor is absent and detectors degrade — never fabricate.          | spec + measurement                    | bracket-comparison specificity where our corpus is thin                                                                                  | keep the STRATZ benchmarks cache     |
| **E** | Weekly playback capture stops.                                                                                                                              | founder accepts the §4 kill-condition | tier-3 coverage of the four refused CDN clusters — permanent (ADR-0013)                                                                  | none — skipped weeks cannot backfill |

The order is not negotiable-by-convenience: A is unconditional; B and C are
parallel once their credentials exist; D and E are decisions with numbers in
front of them, not defaults. Stage E in particular must never happen as a side
effect of «the token stopped working» — it is a conscious acceptance of a
permanent loss, or it does not happen.

## Alternatives considered

- **One-shot removal now** — deletes matchup-knowledge's data feed, T2 depth
  and benchmarks with nothing in place; AUDIT §4 already priced this as losing
  most existing lessons. Rejected.
- **Wait out the outage, change nothing** — the first screen keeps dying on
  every future hiccup of a free API we do not control; rejected by the
  directive and by the measured double outage.
- **A caching proxy / retry layer in front of the vendors** — still the same
  dependency with extra infrastructure; softens the symptom, keeps the
  disease. Rejected.

## Consequences

- Positive: vendor-down no longer takes the app down (stage A, immediately);
  every later stage shrinks quota exposure, ToS exposure and third-party risk;
  the exit runs on **Valve-official sources only** (Web API, GC, replays,
  datafeed), which the fair-play test already blesses.
- Negative / trade-offs: the named-loss column above is real product loss,
  not friction — B thins new-match depth outside parser reach, C stops
  band-stratified corpus growth and the Immortal etalon feed, E is permanent.
  Two founder credentials gate B and C.
- Follow-ups: SPEC-0076 (stage A, same session); one spec per later stage,
  written when its prerequisite lands. Revisit triggers: a stage's replacement
  fails its own measurement → that stage rolls back (the directive's own
  clause); STRATZ/OpenDota terms or reliability change materially.
- **Steam Web API Terms of Use read in full 2026-08-18** (founder's ask,
  before minting the key; steamcommunity.com/dev/apiterms). Verdict: **no
  blocker for stage B — no non-commercial clause exists** — with four real
  constraints the stage B spec must carry: (1) §2 «retrieve Steam data only
  as requested by users» — serving a user's own request is clean, but BULK
  corpus sampling of strangers must never move to this API (already a named
  stage C loss, now also a terms fact); (2) §2 privacy obligations — a
  posted privacy policy for nonpublic end-user data naming the storage
  country becomes a deploy prerequisite (PRIVACY.md exists; the country line
  does not yet); (3) §10/§11 — Valve may change terms or terminate at will,
  so the exit swaps community-outage risk for first-party-revocation risk:
  the parked STRATZ adapter stays the rollback, per this ADR's own design;
  (4) §2 fair-play mirror — «will not create … any technology … that may
  give a user an unfair competitive advantage when playing multiplayer
  versions of any Steam game» — our founding invariant is also a
  contractual obligation here. 100k calls/day dwarfs our need; the key is
  confidential, personal, per-application (server-side only — existing
  house rule); §6 indemnity noted. These terms do NOT govern the GC route —
  stage C rides the Steam Subscriber Agreement and needs its own risk note.

> ADRs are append-only. To change a decision, write a new ADR that supersedes
> this one and set this one's status to "superseded by ADR-XXXX".
