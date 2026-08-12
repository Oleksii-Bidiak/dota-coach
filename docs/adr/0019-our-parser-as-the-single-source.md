# 0019. Our own parser becomes the single source of truth — behind measured gates

- **Status:** accepted (2026-08-11)
- **Date:** 2026-08-11
- **Deciders:** Oleksii

## Context

The founder's direction, stated twice this week: «наша мета відмовлятись від
STRATZ, ми ж реалізовуємо свій парсер», and — when asked whether this ADR should
also settle the fate of weekly playback capture — «треба прикласти максимум
зусиль для того, щоб довести наш сервіс до того стану, щоб він лишився 1 єдиним
джерелом».

So the direction is not in question here. What this ADR is for is the harder
half: **what has to be TRUE before each vendor dependency can actually be
switched off**, and what measures it. Every gate below exists because switching
something off on a hope is the one failure this project cannot undo — a
`playback` window that closed or a `.dem` that expired is corpus nobody can get
back (ADR-0013).

What the 2026-08-11 census changed, and why the question is live at all:

- **The replay carries the rank.** `m_iRankTier` — the same two-digit
  medal×stars encoding `bracketFromRankTier` already accepts — plus
  `m_iPlayerSteamID` for the roster and `m_iLeaderboardRank`
  (`docs/REPLAY-INVENTORY.md`).
- **It carries the two streams the parser was thought to lack** against
  `PLAYBACK_QUERY`: buybacks (`m_flLastBuybackTime`) and runes (three per-player
  counters).
- **History is not a dependency.** The 2,436 cached matches are already ours and
  need no vendor again.
- And SPEC-0045 measured the sharpest fact of all: on the streams we now bank,
  **our numbers equal Valve's own per-player counters exactly on 7 of 10 heroes
  and on tower damage to the unit**. The parser is not an approximation of the
  vendor; where both exist they agree.
  _[addendum 2026-08-11, SPEC-0048: the hero count is now **8 of 10** — the
  ownership join closed Shadow Shaman. Two halves of this sentence moved in
  opposite directions and both are recorded rather than averaged: Jakiro's
  residual turned out to be Valve's own two counters disagreeing (the replay
  says 9,950, STRATZ says 10,744, ours is 10,744), which STRENGTHENS the claim;
  while «tower damage to the unit» is a TEAM total and holds per hero on only
  6 of 10, which weakens a claim this ADR never actually made but a reader
  could take from it.]_
  _[addendum 2026-08-13, SPEC-0058: the claim now rests on a CORPUS reading
  rather than one match — **123 of 160 hero rows across 16 replays** land on
  Valve's `m_flHeroDamage` exactly, up from 112, with no match worse. Read the
  referee carefully: this is the replay's own counter, NOT the STRATZ
  `heroDamage` the Consequences addendum below measures 131/160 against, and
  the two must not be added or compared. What moved the number is that Valve
  states the attribution per entry in `damage_source_name` — we had banked it
  since SPEC-0045 and asked it nothing — so this is the parser agreeing with
  the vendor by READING it, which is the strongest form of the claim above and
  the cheapest: 0 vendor calls, no re-parse. It is also a caution the ADR
  should carry: «our numbers agree with Valve» was true at 112/160 too, and
  the 11 rows in between were ours to find in our own store.]_

Against that, one fact discovered the same week cuts the other way and is the
reason this ADR gates rather than switches: **our reach to replays is partial
and unmeasured.** Region-2 CDN clusters refuse this network entirely — 45 of 261
matches in one cohort are `unreachable`, which is a statement about where we ask
from, not about the file.

## Decision

**We will treat our own parser as the intended single source of truth, and we
will retire each vendor dependency only when the gate below it has been
measured — never when the field merely exists.**

Concretely, and in this order:

1. **Nothing is switched off in this ADR.** It records the direction, the gate
   list, and the measurements that open each gate. Each gate that opens is a
   separate, smaller decision that can cite this one.
2. **A replacement must be measured against the thing it replaces**, on matches
   where we hold both, before the older source stops being collected. The
   precedent is this repo's own: SPEC-0033 took its exception at a measured
   95.567%, SPEC-0035's gate failed and was recorded as failed, and SPEC-0045's
   agreement was reported per hero rather than per team precisely because the
   aggregate hid the main term.
3. **Where a vendor is free, zero-risk and non-overlapping, keeping it is not a
   crutch — it is redundancy** (the reasoning already recorded for OpenDota's
   salt route, SPEC-0038 (b)). «Single source of truth» is about who owns the
   ANSWER, not about minimising the number of HTTP clients.

### The gates

**Gate 1 — reach. Blocks everything else.**
Until we know what share of matches we can actually download and parse, every
retirement below trades measured coverage for hoped-for coverage. Measure:
acquisition outcomes by cluster and region over a full weekly wave, as a rate,
with `unreachable` kept apart from `expired` (the status added 2026-08-11
exists for exactly this). **Opens when the rate is known and stable.** Note
what is already visible: 152 of 152 in-window matches of the founder's account
are parsed, while 45 of 261 in one public cohort are unreachable — reach is not
one number, it is a distribution over where the file is served from.

**Gate 2 — rank.**
`m_iRankTier` is present in every one of the 16 replays swept, and the extractor
does not read it (3 of 856 `CDOTA_PlayerResource` keys). Measure: extract it,
compare against the vendor's bracket label on every match where we hold both,
and report agreement per bracket rather than in total. Include the `0` case —
measured to occur for REAL players, not only the empty slot, so «no rank on
record» must survive as its own answer. **Opens when agreement is measured; a
name that fits is not evidence** (this repo has paid for that four times).

_[founder question at the 2026-08-12 sitting: «чи не помилка раз у раз
копіювати і посилатись на вендора?» — and the answer belongs here, because
it names what this gate measures. Agreement is NOT deference: both numbers
are Valve's own (the replay's `m_iRankTier` against the API's lobby
aggregate). It is a one-time EXCHANGE RATE between label vocabularies,
needed only because the archive and every benchmark cell are keyed in the
vendor's labels (gate 6). Once this gate opens, comparison against the
vendor ends for good.]_

**Gate 3 — parity with `PLAYBACK_QUERY`.**
A field-by-field table: what the vendor's playback carries against what the
replay carries, with buybacks and runes now on the replay side. Anything the
vendor uniquely holds is either a gap to close in the parser or a dependency to
keep deliberately. **Opens when the table exists**; it is a reading exercise, not
a measurement, and it is the cheapest gate here.

**Gate 4 — discovery and the Immortal ladder — DOES NOT OPEN.**
Match discovery has been OpenDota's job since ADR-0012, and the Immortal cohort
is STRATZ-only because OpenDota clamps at Divine (measured in SPEC-0004). A
replay cannot replace either: you cannot parse a file you were never told
exists. **This dependency is retained deliberately**, and saying so is the point
— an ADR that pretended the parser closes it would be the wrong kind of tidy.

**Gate 5 — IMP. ANSWERED 2026-08-11: the headline DROPS it.**
The one signal STRATZ uniquely computes. `analysis-quality.md` already bars it
from being a message or evidence, and since 2026-07-28 the narrator is not sent
it at all, and a positive IMP no longer satisfies a report's «at least one
strength» requirement. So the vendor dependency was being held for a number
nothing is allowed to use — _[founder 2026-08-11: «Зняти IMP»]_.

**This is the gate with the largest consequence, and it opens rather than
closes something:** with IMP gone, **STRATZ leaves the per-match path
entirely** and its only remaining job is Immortal-ladder discovery (Gate 4).
Every other per-match need is already served by the cache, OpenDota, or our own
parse. Follow-up work, as a backlog line rather than a claim made here: remove
IMP from the headline and from the report shape, and check what the headline
says in its place — «nothing» is an acceptable answer and is better than a
number the rules forbid acting on.

_[addendum 2026-08-12, SPEC-0051 — the follow-up work above is DONE, and the
sentence it sits under overstates what that finished. Only the IMP SELECTION
left the per-match path: `MATCH_FOR_REPORT_QUERY` and `PLAYER_MATCH_HISTORY_QUERY`
are both still live and still fetched per match (30 and 8+40 fields). Retiring
the fetch itself was explicitly scoped OUT of SPEC-0051 and still waits on
gates 1–3. What gate 5 actually delivered: the detector, the insight id, the
domain fields, the i18n gap note and BOTH `imp` selections (plus the
match-level `averageImp`) are gone, and nothing replaced the headline. The
measured cost is in SPEC-0051 §C — the coaching-rate did not move (24.0%), but
two-insight reports went 109 → 195 of 1410, because IMP had been supplying bulk
on games the product has little to say about.]_

**Gate 6 — bracket labels for matches whose replay we never got.**
The mixing rule, stated once here so no detector has to invent it: **the archive
keeps the vendor's labels; a match parsed after Gate 2 opens takes the replay's;
and no comparison may mix the two within one benchmark cell** until agreement
per bracket (Gate 2) says they are interchangeable.

### Playback capture stays, for now, and here is the trigger

**CONFIRMED 2026-08-11 by the founder** («Лишається»), so the paragraph below is
a decision rather than a recommendation.

`pnpm playback:capture` continues weekly. It costs 1–2 vendor calls per match,
depends on no CDN, and its window is ~2 months against a replay's <57 days —
so on today's evidence it is the MORE reliable of the two collectors, not the
redundant one. It becomes retirable when Gate 1 shows replay reach at or above
playback coverage on the same accounts, and Gate 3 shows no field lost. Until
then, dropping it would be trading a measured pipeline for a preferred one.

_[founder correction, 2026-08-11 (third session): the window comparison above
is marginal — 57 vs ~60 days is «мізерний» — and it is NOT the load-bearing
reason. The load-bearing asymmetry is REACH: a replay must be downloaded from
Valve's CDN, and region-2 clusters refuse this network entirely (45 of 261
unreachable in one cohort), while playback is 1–2 API calls that work from
anywhere — for a match on an unreachable cluster, playback is the only tier-3
source at all. The retirement trigger already rests on reach + parity, not on
the window, so the decision stands unchanged; this note corrects the WEIGHT
the paragraph gave the window.]_

## Alternatives considered

- **Cut STRATZ now, keep only OpenDota + the parser.** Cheapest to say, and it
  fails on Gate 4 alone: the Immortal etalon cohort disappears, and with it the
  «how stronger players play it» comparison that SPEC-0004 exists to provide.
  It would also retire playback capture before reach is a number, which is the
  irreversible half.
- **Keep everything, revisit later.** Costs nothing today and quietly spends the
  founder's stated direction: the gates never get measured because nothing
  depends on them, and the parser stays a second source forever. Rejected
  because gate 2 in particular is cheap and unblocks a real skip
  (`ROLE_UNRESOLVED`/`BRACKET_UNRESOLVED` account for 211 skipped reports).
- **Declare the parser authoritative and fix disagreements as they surface.**
  Rejected on this repo's own history: a wrong value that nobody notices is
  banked into a corpus whose replays expire, and it surfaces one report at a
  time months later (the `value`-as-gold and `is_target_hero` cases).

## Consequences

- **Positive.** The direction is written down with prices attached, so each gate
  can be picked up by one session. Gate 3 is a reading exercise; Gate 2 is one
  extraction plus one comparison; Gate 1 rides a weekly wave that already runs.
- **Positive.** The parser's credibility now rests on a measurement rather than
  on preference — seven exact hero matches against Valve's own counters is a
  stronger argument for single-sourcing than any amount of architecture talk.
  _[addendum 2026-08-11: eight, since SPEC-0048. And the argument got a second
  leg the original did not have — over 16 matches against STRATZ's own
  `heroDamage`, hero rows that reproduce the vendor exactly went 119/160 to
  131/160.]_
- **Negative.** Nothing gets simpler today. Two collectors keep running and the
  weekly operator burden is unchanged.
- **Negative / honest.** Gate 4 means «single source of truth» will remain
  partly false for discovery and for the Immortal ladder, possibly forever. The
  right response is to scope the claim, not to stretch it.
- **Follow-ups**, each a backlog line: measure reach by cluster (Gate 1);
  extract `m_iRankTier` and compare (Gate 2); write the parity table (Gate 3);
  founder call on the IMP headline (Gate 5).
- **Revisit trigger.** Any gate opening, or a change in Valve's replay
  distribution that moves reach — the CDN geography finding is two days old and
  nothing says it is stable.
