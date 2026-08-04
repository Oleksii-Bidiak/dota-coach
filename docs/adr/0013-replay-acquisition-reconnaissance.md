# 0013. Tier-3 data without a replay parser

- **Status:** accepted 2026-07-30 (reconnaissance 2026-07-28; the decision below
  was ratified two days later as part of the tier-3 pivot)
- **Date:** reserved 2026-07-28; premise inverted the same day; decided 2026-07-30
- **Deciders:** Oleksii

> This number was reserved for "replay acquisition reconnaissance": how to get
> `.dem` files so a Go/manta parser could produce tier-3 data. The
> reconnaissance answered a different question than it asked, so the stub below
> records the answer rather than the plan it replaces.

## What the reconnaissance was going to ask

The repo records **nothing** about `.dem` acquisition — no salts, no URL
construction, no retention window, no storage sizing. Only the destination
exists (`.gitignore` ignores `data/replays/`, settings deny reading `*.dem`,
SPEC-0004 lists collection as a non-goal). The hard external constraint was
expected to be replay retention: Valve retires replays after roughly two weeks,
which would make a parser a **standing capture job** rather than an on-demand
feature, leave the 2398-match corpus permanently unparseable, and put tier-3
detectors beyond the reach of the twelve frozen eval cases that ADR-0004 uses to
measure quality.

## What was actually found

**STRATZ exposes tier-3 data, and it is perishable.**

> ⚠️ **This section originally read "and it survives replay expiry", on the
> strength of one match. The corpus measurement that followed refuted it.** The
> retention clock is not absent — it is longer. Keeping the error visible
> because the reasoning that produced it (one sample, a convenient conclusion)
> is the failure mode this repo's insight ladder exists to prevent, and it was
> committed about our own data.

`MatchPlayerType.playbackData` carries 25 event streams. Measured on the frozen
WK case — an ordinary ranked pub — one call returned, for all ten players:

```
positions 1616–2083 per player → one sample per ~1.5 s
cs events (with positionX/Y, isNeutral, isAncient, mapLocation)
buyBackEvents · runeEvents · purchaseEvents
```

Per `.claude/rules/analysis-quality.md`, positions over time **are** tier-3:
"replay-derived game state (positions, lane states — Phase 2 parser) → may
identify decision triggers". The parenthetical names the parser as the way to
get there. It is not the only way.

This matters most for the row the catalog calls the product's differentiation
proof: **space creation**, the founder's own WK case, "the metric IMP can't
see". It was 🔴 pending a parser. It is not pending a parser.

## Coverage, measured (39 calls, 2026-07-28)

`pnpm --filter @dotacoach/dota-client probe:playback-coverage`, availability
read from the `playbackData` object being non-null rather than a stream being
non-empty:

| population                                       | full coverage                         |
| ------------------------------------------------ | ------------------------------------- |
| corpus, 20 matches evenly spread oldest → newest | **4/20 (20%)**                        |
| eval golden set, all 12 cases                    | **9/12 (75%)**                        |
| anything older than ~2026-06                     | **0**, with one unexplained exception |

Every covered match is recent; every uncovered corpus match predates 2026-06.
The boundary is **not clean**: 2026-06-24 is covered, 2026-07-01 is not,
2026-07-03 is, and among three public matches from the same day two are covered
and one is not. So STRATZ appears to parse most-but-not-all matches and to drop
playback after roughly two months. The mechanism is not documented and this
measurement does not establish it — only the shape.

**The consequences are the opposite of "the retention clock does not apply".**

- **Backfill is impossible**, for the same reason it was under the OpenDota
  story, just on a longer fuse: 80% of the corpus is past the window. Tier-3
  cannot be measured over 2398 matches the way SPEC-0009 measured farm.
- **A capture-while-fresh job is required**, exactly the standing background
  work this ADR was written to price. Two months is a far kinder deadline than
  Valve's two weeks, but it is a deadline.
- **The golden set is 75% covered today** and will decay as those cases age
  unless their playback is captured now. That is the strongest argument in this
  document for acting soon rather than deciding soon.

## What this does NOT settle

- **Why coverage is patchy inside the window.** Two matches from the same day
  differ. Guessing at "tracked accounts" or "parse queues" would be exactly the
  kind of confident story the analysis-quality rule forbids.
- **Cost.** 576 KB per match against the 28 KB we cache today, and 3.1 s per
  call. A corpus refetch is hours, and the storage question ADR-0006 answered
  for 28 KB rows deserves re-asking at twenty times the size. Streams must be
  selected, not taken wholesale because they exist.
- **Whether tier-3 data alone is enough to say anything.** The ladder is strict:
  tier-4 counterfactuals need tier-3 **plus** an explicit rule or a
  higher-bracket comparison. Having positions does not license "you should have
  rotated"; it licenses building the rule that would.
- **The parser's remaining case**, which the coverage numbers strengthened
  rather than closed. A parser reading our own `.dem` files would have complete
  coverage of whatever it captured, where STRATZ gives ~75% inside a two-month
  window and nothing outside it. It still fails the `docs/ARCHITECTURE.md`
  trigger — "only if we need data beyond STRATZ" — because STRATZ does expose
  the data. But "beyond" now has a second meaning worth naming: not only fields
  STRATZ lacks, but coverage STRATZ does not guarantee. Fair play is unchanged
  either way: reading a `.dem` post-match is Green, and the only gate is the
  Amber "new native module" review.

## Decision (ratified 2026-07-30, with the tier-3 pivot)

The context that forced the ratification: `pnpm report:candidates` measured the
coaching-rate at ~10% — nine of eleven detectors are structurally incapable of
saying _why_ on tier-1/2 data, and the founder confirmed the resulting product
is not one he would pay for. Tier-3 is the only way up, and this document holds
the only two roads to tier-3. Both are taken, in order:

1. **Dual track.** STRATZ `playbackData`, captured while fresh, is the tier-3
   **bridge** — it starts feeding detectors now, with zero new runtime. The
   Go/manta parser (`services/replay-parser`) is the **durable path**, activated
   by trigger (below), not by date. "Do not build the parser now" from the
   pre-decision holds; what changes is that its trigger is now written down.

2. **Capture is a standing operator CLI, run weekly** (founder decision
   2026-07-30): `pnpm playback:capture`, specified in SPEC-0026, cloned from
   the SPEC-0004 ingest shape — sequential, budgeted, resumable, never an
   endpoint. Report-time auto-capture is explicitly deferred with a trigger:
   revisit at deploy / first external users, because for a stranger's match a
   missed window is a permanently degraded report, which a weekly operator
   cadence cannot promise to strangers. The cadence obligation goes in the
   RUNBOOK: a missed fortnight is recoverable, a missed quarter is not.

3. **Streams: the `eval/capturePlayback.ts` selection, verbatim.** Positions
   (`playerUpdatePositionEvents`), `csEvents` (farm routing), `buyBackEvents`,
   `runeEvents`, `purchaseEvents` — the per-stream justification lives in that
   file's header and is adopted as the decision. The query moves to
   `packages/dota-client` and eval imports it, so the selection cannot fork.
   The honest cost recorded there stands: if a later detector needs one of the
   ~20 unrequested streams, past matches cannot supply it retroactively.

4. **Storage: a new `match_playback` Postgres jsonb table** (`match_id` PK, raw
   payload, `fetched_at`) under ADR-0006's store-once-immutable rule. NOT a
   widening of `matches` — SPEC-0022 deliberately excluded playback from the
   match query (a ~28 KB row and a ~800 KB row have different lifecycle and
   backup costs), and NOT eval fixture files — those are for the frozen golden
   set only; corpus-scale data belongs where `report:candidates` can join it.
   Measured sizing from the nine captured cases: ~800 KB median compact, so on
   the order of 50 MB/month at the founder's play rate plus the etalon slice.

5. **Budget: through the counter, unlike the eval script.** The standing job
   goes via `createCorpusContext` — `createPostgresCallBudget`,
   `BUDGET_SAFETY_FLOOR`, 1.5 s throttle, sequential. The manual eval capture
   runs outside the counter and says so; a weekly job does not get that caveat.

6. **Scope: the founder's account plus the high-MMR etalon** (founder decision
   2026-07-30, same ladder source as `corpus:ingest --high-mmr`) — captured
   going forward only; backfill is impossible by construction. The other
   cohorts join when a trigger fires: a shipped tier-3 detector whose
   thresholds need bracket-diverse calibration data.

7. **The golden set rescue already happened** (`9daa791`): nine cases hold
   `eval/cases/data/{id}.playback.json`; three (8215687652, 8576582862, 8714787112) were past the window and are lost. Tier-3 detectors validate
   against the nine, **named** per `eval/cases/README.md`'s "say which" rule.

8. **The parser trigger, amended.** `docs/ARCHITECTURE.md`'s "only if we need
   data beyond STRATZ" now reads two ways, both in force: fields STRATZ lacks
   (the ~20 uncaptured streams), and **coverage STRATZ does not guarantee**
   (~75% in-window, 0% outside, patchy for unexplained reasons). The parser
   probe opens when either bites a shipped detector. Its precondition is the
   Valve retention/salt probe — the "~two weeks" above is folklore until
   measured — and its exit criterion is a position-by-position diff of manta
   output against STRATZ playback **for the same match**, which any freshly
   captured match can supply. Fair play unchanged: post-match `.dem` reading is
   Green; the Go module goes through the Amber new-native-dep review.

## Consequences

- The coaching-rate floor (`.claude/rules/analysis-quality.md`) becomes
  serviceable: freeze-frames (SPEC-0021) and the first assertive tier-3
  detectors (dead-map death, rotation attribution) can only exist on captured
  playback, and every week of capture widens the population they can be
  calibrated on. Until that population grows, tier-3 thresholds carry honest
  small-n statements instead of corpus fire rates.
- **Named risk, accepted:** this path spends more months at zero external
  users while deepening the STRATZ dependency, and the founder chose it over
  "external eyes first" knowingly (2026-07-30). Standing mitigations: the
  coaching-rate makes drift measurable weekly, and a cheap checkpoint stays
  available without a deploy — when the first dead-map-death "why" reports
  exist, hand two or three rendered reports to Dota-playing friends; one
  evening falsifies or supports "worth paying for" before further buildout.
- A second STRATZ query shape now lives in `packages/dota-client` with two
  consumers (capture CLI, eval). Any change to the stream selection is a
  contract change: it must update this ADR's clause 3 and SPEC-0026 together.

## Follow-up (2026-08-04): §8 trigger fired — probe in progress

The probe opened on a **founder decision of 2026-08-04**, not on the §8
"bites a shipped detector" condition — recorded as such deliberately. The
founder chose to buy the acquisition/retention numbers early: SPEC-0033
Stage 0 doubles as the measurement that retires the "~two weeks" folklore
above, and the probe is cheap (≤15 vendor calls, two sessions). Scope stays
exactly SPEC-0033's: probe only; the production service remains gated on its
own ADR + spec after a GO.

The verdict lands here when the probe closes (the numbers live in
SPEC-0033's report sections).

**Stage 0 measured (2026-08-04):** the `.dem` retention window is **longer
than 14 days and shorter than 57** (HTTP 200 at 1d and 14d, 502 at 57d) —
the «roughly two weeks» in this ADR's body is hereby corrected by
measurement. Salts are minted on demand via OpenDota `POST /request/{id}`
(2 calls + queue latency; every passive field on both vendors is dead, and
OpenDota's `/api/replays` endpoint no longer exists). GC data outlives the
replay file, so old matches can regain a salt but never the `.dem`. Fresh
replays now arrive **zstd**-compressed under the `.dem.bz2` URL (14d ones
still bzip2). Sizing: ≈56 MB compressed per match ⇒ ≈5.2 GB/month at the
founder's rate — ~100× the playback figure above; the `.dem` is a transient
artifact, not a stored corpus. Full tables: SPEC-0033 «Probe report —
Stage 0».

**Stage 1 measured, and the probe is CLOSED (2026-08-04): the verdict is
GO in substance — see [ADR-0016](0016-go-manta-parser-is-viable.md).** On
match 8925566573 manta reproduced STRATZ playback to pooled P50 0.81 /
P95 1.20 grid units (rule: ≤18) with r=0.9998 on both axes. Region
agreement measured 95.567% against the ≥99% rule — the founder took the
exception knowingly, because the deficit is a property of the REFERENCE:
interior agreement is 99.904%, and the 8.3% of seconds next to a region
border flip at ~47% with every disagreeing pair inside 1.44 units. Two
constants had to be measured rather than derived (grid origin
`world/128 + 127`; the clock, since this build no longer networks
`m_fGameTime` — it comes from `NetTick`). The exit criterion this clause
demanded is therefore satisfied; the durable path is adopted and the
production service is the next spec's subject.
