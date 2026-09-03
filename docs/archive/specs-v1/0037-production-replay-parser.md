> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0037 — The production replay-parser service

- **Status:** **implemented 2026-08-05 — all 15 acceptance criteria met.**
  Acquisition runs end to end (149/149 re-acquired, 0 expired), §D and §E are
  measured and reported, §F ships a 101-id decode table, and the two Q4 items
  (data budget, backup retention) are in. One rule was amended mid-flight by
  the founder with the measurement in front of him — §F's unanimity now counts
  matches rather than events; the reasoning and both readings' numbers are at
  that site. **All 149 matches carry a creep stream, 0 withheld** — the two
  Lone Druid games were resolved on 2026-08-05 by attributing a hero-OWNED
  unit's kills through two sources at once (entity ownership proposes the
  candidates, Valve's own last-hit counter picks one, ambiguity still
  withholds). That work also found the more consequential open item: 76
  hero-matches are missing 25+ last hits because a hero's SUMMONS last-hit for
  them without the combat log flagging a hero. Both are in the «Hero-owned
  units report». Reviewed by `code-reviewer` and `docs-sync-reviewer` at the
  founder's request after the criteria were ticked; the one real defect they
  found — a withheld creep stream discarding the match's positions with it —
  is fixed, and the fix is why the count above is 149 rather than 147.
  Authored 2026-08-04 at the founder's direction (he
  chose «parser spec now» over continuing v2.2–v2.6, on the perishability
  argument below), and all four ⚠ questions were answered in-chat the same day.
  The answers are recorded at each site as `_[founder 2026-08-04: …]_`. One
  (Q3) was answered on a misreading, which is recorded too, because the
  correction is the useful part.
- **Owner:** founder
- **Related:** ADR-0016 (the GO verdict and every measured number here),
  SPEC-0033 (the probe; its two report sections are the evidence base),
  ADR-0013 (tier-3 without a parser — the bridge this does not replace),
  ADR-0012 (per-vendor caps; OpenDota is now load-bearing), SPEC-0026 +
  SPEC-0036 (the capture CLI and entitlement machinery this reuses rather than
  re-invents), SPEC-0029 (regions — the consumer tolerance), SPEC-0035 (the
  npcId ban this can lift as a side effect). ROADMAP: Phase 2.

## Problem / why

ADR-0016 settled that the Go/manta parser works. It also surfaced the fact that
makes this urgent, and it is not about parser quality at all:

**Replays are the perishable half.** Measured: HTTP 200 at 1 day and 14 days,
**502 at 57 days**. `.dem` files live **>14 and <57 days** — _shorter_ than the
~60-day STRATZ playback window they were meant to outlive — and a replay that
expires **cannot be re-requested**. Salts are minted on demand
(`POST /api/request/{id}` → `GET /api/matches/{id}`), so the salt outlives the
file and is not the constraint; the file is.

Everything else in the backlog reads data already banked. This does not. Every
week without acquisition is permanently lost corpus, which is the same argument
that made `pnpm playback:capture` a calendar obligation rather than a backlog
item (ADR-0013) — only sharper, because the window is shorter.

What the parser unlocks once it runs is the 🔴 tier of `docs/SKILL-CATALOG.md`
— creep waves, camp state, vision/fog — none of which the five frozen playback
streams can see (ADR-0016: «the fields ceiling lifts»).

## Scope

- In scope: the **acquisition loop** (request → poll → download → parse →
  delete), its cadence and budget; the **storage policy** for `.dem` and for
  derived output; the **invocation boundary** (operator CLI only); gating on
  the four branches the calibration match never exercised; a corpus-scale
  fire-rate comparison of the shipped finders across both sources; and the
  **npcId decode table** as a side effect (§F).
- Out of scope: any NEW detector or insight — this spec produces a data
  pipeline and a decode table, nothing user-facing; replacing
  `pnpm playback:capture` (the bridge continues — ADR-0013 §1's dual track,
  and SPEC-0036's capacity formula is built on its call arithmetic);
  auto-download on any request path (fair-play-adjacent and cost-bearing —
  §Fair-play); backparsing matches older than the retention window (impossible
  by construction).

## Behaviour (the contract)

### A. Invocation boundary — operator CLI, never a request path

`pnpm replay:acquire` (new, `apps/api/src/scripts/replayAcquire.ts`), shaped on
`playbackCapture.ts`: sequential, budgeted, resumable, `--dry-run`, and the
same `--account <steam32>` / `--entitled` selectors SPEC-0036 already defines.
No HTTP route ever triggers acquisition. Rationale is not only fair play: a
request-path download is 56 MB and a queue wait, so it would be a denial-of-
wallet vector on a free third-party service.

- **Inputs:** the same drain order SPEC-0036 fixed — **oldest matches first**,
  every entitled account, etalon last. Oldest-first is not a preference here,
  it is the whole point: those are the ones about to 502.
- **Outputs:** derived artifacts per match (§C), an `ingest_runs` row with
  `kind: "replay"`, and a printed summary (requested / ready / downloaded /
  parsed / deleted / skipped-with-reason).
- **Errors:** a 502 on download is recorded as `expired`, never retried, and
  **counted in the run summary as permanent loss** — a silent skip here would
  hide exactly the thing this spec exists to prevent. Queue timeouts are
  `pending` and retried next run. Every vendor call goes through
  `callBudget.consume()` with `vendorCaps(env)` (ADR-0012) — a vendor with no
  configured cap is refused, not treated as unlimited.
- **Edge cases:** a match already parsed is skipped without a vendor call; a
  match with no `match_playback` row is still parsed (the parser is the point,
  not the diff); disk full aborts the run before download, not during.

**Salt acquisition — two sources, in this order (amended 2026-08-05, SPEC-0038
Stage A3 PASS 6/6).** This spec was approved on the premise that OpenDota's
`POST /api/request/{id}` is the only surviving route to a `replay_salt`. It is
not. The Game Coordinator returns salts for finished matches over an
authenticated Steam session, and it returns them for matches OpenDota reports
as `has_gcdata: false` — six of six, first ask. `has_gcdata` describes
OpenDota's retriever, not Valve's data.

1. **OpenDota first, where it works.** 2 calls, no account risk, no login. It
   remains the primary and nothing about it changes.
2. **The GC only for what OpenDota cannot serve** — a match still reporting
   `has_gcdata: false` after its parse request, i.e. the matches that would
   otherwise be recorded `no-salt` and lost. `services/replay-parser/cmd/salt`
   already mints these; the acquisition run shells out to it exactly as
   `gcSaltProbe.ts` does, credentials on stdin only.

The ordering is not caution for its own sake: what the GC spends is a
**bannable Steam account**, not a quota, so it is spent only where it is the
only thing that works. `steamgc` is capped at 12/day (`vendorCaps`), which
bounds a run's GC leg long before it bounds the run.

**This is a permitted extension of §A, not a new capability**: the GC leg is
still operator-CLI-only, still post-match, still one outbound application
message type, pinned by `internal/fairplay/allowlist_test.go` in `go test`.

**Deferred with it, deliberately:** whether GC minting runs unattended is not
decided here. Manual (⚠ Q1) already governs the whole command, and a credential
prompt makes that structural rather than a policy anyone has to remember.

_[implemented as: the retention window is `REPLAY_WINDOW_DAYS = 57` — the
GENEROUS end of the measured (14, 57). The spec left the candidate filter
open, and the conservative reading is that the authority on whether a replay
exists is the CDN's own 502, not our filter: a dead match costs one refused
download, recorded `expired` and never retried, while a filter set too tight
would silently drop matches that were still there. Same class as
`PLAYBACK_WINDOW_DAYS` — a measured vendor property, commented with its
measurement.]_

_[implemented as: `replay:acquire` does NOT ingest first, unlike
`playback:capture --entitled` which does. Forced by this spec's own first
acceptance criterion — `--dry-run` across entitled accounts is impossible if
the run must spend calls to discover its plan — and it matches the RUNBOOK
order, where `corpus:ingest` is already its own step.]_

_[implemented as: the loop does **request-and-move-on**, not request-and-poll.
§A says "request → poll → download", and §A's own error clause says queue
timeouts are `pending` and retried next run — the second is what shipped,
because polling costs a vendor call per attempt and OpenDota's queue is 2–5
minutes. A run therefore downloads every match that already has a salt and
requests the rest; the next run collects them. The operator remedy is in the
RUNBOOK: run it twice. Revisit only if a measured share of matches never
arrives.]_

_[implemented as: `--max-matches N`, a ceiling in MATCHES where every other CLI
here caps CALLS. The scarce resource in this loop is not quota but a 56 MB
transfer and a parse per match, so matches is the number an operator can reason
about before starting something that runs for hours.]_

_[implemented as: two tables, mirroring the playback pair.
`match_replay_derived` (a row ⇒ parsed) and `replay_acquisition_attempts`
(last outcome; `expired` terminal, `no-salt`/`failed` retryable). Both are
keyed by match and were added to the GDPR **retained** and **export-excluded**
manifests — the manifest tests failed on the day the tables appeared, which is
the only reason the decision was made deliberately rather than by omission.]_

### B. ⚠ Cadence — the first founder question

ADR-0016: «the operator cadence must get FASTER, not slower». The window is
(14, 57) days, bounded by three measurements; the exact figure is unknown and
a ~4-week bisection costs 2 vendor calls.

> **⚠ Q1 — how often does this run, and does it run unattended?**
> _[founder 2026-08-04: **manual**, and the RUNBOOK must explain it in detail.]_
>
> **Decided: manual, no scheduler.** The command is run by hand, the same
> posture SPEC-0036 took with `CAPTURE_SCHEDULER=off`, and the operator
> procedure lives in `docs/RUNBOOK.md` §1c (Ukrainian, like the rest of the
> operator guide). No cron ships with this spec — automation is revisited only
> after a month of real runs has produced a measured loss rate, because a
> schedule nobody trusts gets disabled and then the loss is silent.
>
> **The cadence obligation, stated so it is not softened by "manual":** the
> window is (14, 57) days. Running less often than **weekly** starts losing
> matches; running daily loses none. The RUNBOOK states this as a calendar
> duty next to `playback:capture`, not as a backlog item.

### C. Storage policy — the `.dem` is transient by construction

Measured ≈56 MB compressed / ≈92 MB unpacked per ~30-minute match, ~100× the
~800 KB of playback. So:

1. Download to `data/replays/<matchId>.dem` (gitignored; also denied from agent
   reads in `.claude/settings.json` — keep both).
2. Parse to derived output.
3. ~~**Delete the `.dem` in a `finally`**, whether the parse succeeded or not.
   A failed parse that leaves a 56 MB file behind fills the disk in a week.~~
   **AMENDED 2026-08-06 by the founder: delete only after a SUCCESSFUL parse.**
   See «Storage policy amended» below — the original rule was measured to cost
   more than it saved.
4. Never store a `.dem` in Postgres, and never treat one as cache. ADR-0006's
   store-once-immutable rule applies to what we DERIVE, not to the replay.

_[implemented as: the parser is spawned through **`go run ./cmd/replay-parser`**,
not as a built binary. Windows 11 **Smart App Control is in enforcement** on the
operator machine (`VerifiedAndReputablePolicyState = 1`) and refuses every
freshly built executable of this repo — 13 CodeIntegrity 3077 blocks in one
afternoon, on both drives, unaffected by renaming (same hash) or by waiting six
minutes. Signing does not fix it: `go.exe` and the older `salt.exe` are
themselves unsigned and run, so SAC is judging reputation, and its policy is
Microsoft's own with no room for our signer. `go run` is not blocked, and costs
**0.23 s** per match against a 56 MB download. Taken over turning SAC off
because that switch is ONE-WAY — off is permanent short of reinstalling Windows
— and a 0.23 s tax is not worth a machine's protection. A container was
considered and deferred to the deploy, where it earns its place on Linux and SAC
does not exist.]_

_[implemented as: `putDerived` is **last-write-wins**, and `hasDerived` counts a
match as parsed only when its row carries every stream today's parser extracts
(a `creepDeaths` key). Both reverse decisions this spec recorded earlier, and
the reason is that §F falsified their premise: "re-parsing cannot happen anyway,
because the `.dem` is gone by then" stopped being true the moment §F
re-downloaded the corpus. Without the second change the 149 rows banked by the
positions-only parser would count as done and the decode table could never be
built from the very matches whose replays are still alive. ADR-0006's
store-once rule is about VENDOR payloads, which are immutable facts; a derived
row is a function of a replay and our parser, and it re-derives when the parser
does. Overwriting happens only after a parse succeeds, so a failed
re-acquisition leaves the older row intact.]_

> **⚠ Q2 — what is the derived artifact, and where does it live?**
> _[founder 2026-08-04: **the table** — «потрібно вже потроху будувати якісну
> архітектуру додатків… плацдарм для деплою і альфа-тесту».]_
>
> **Decided: a `match_replay_derived` jsonb table**, same shape discipline as
> `match_playback` (SPEC-0026): raw-ish derived payload in `jsonb`, mapped at
> the edge into the SAME `packages/core` domain types the playback mapper
> produces. That last clause is the whole point of the decision — a detector
> must not be able to tell which source it read, which is what makes the parser
> a replacement rather than a parallel universe. It is also what makes the
> §E comparison meaningful: the same finder, same types, two sources.
>
> **Sizing, measured before this ships, not after** (an AC): the probe emitted
> 27,186 position samples for one 52-minute match at 1 s per hero, against
> STRATZ's ~1.5 s, so the row is expected at **~1–2 MB vs playback's ~800 KB**.
> At the founder's 87 matches/28 d that is **≈90–175 MB/month** in Postgres.
> The number goes in the report; if it lands above 3 MB/match the retention
> policy in Q4 is re-derived before the table ships.

### D. Gating on what the probe did NOT validate

ADR-0016 is explicit that «viable» is not coverage: the calibration match had
**no illusion-heavy hero, no Meepo/clones, no mid-game hero swap, and no
pause** (the pause branch exists in `slotFor`/the clock but never fired). The
95.567%/99.904% numbers say nothing about those paths.

- Each of the four gets a **named match from the corpus** exercising it, parsed
  and diffed against its `match_playback` row with the SPEC-0033 Stage-1
  method (P50/P95 grid units, region agreement, interior vs border split).
- A branch that cannot be sourced from a match inside the retention window is
  reported as **UNVALIDATED in the shipped output**, not quietly assumed —
  and the parser refuses to emit for a match whose hero-slot resolution hit
  the unvalidated fallback (`m_iPlayerID` before `PlayerResource` is seen).
- Acceptance is the same consumer-defined tolerance, and — per ADR-0016's own
  consequence — measured as **interior agreement separately** from border, or
  with the border tolerance stated. The ≥99% headline «cannot exceed ~96% for
  any parser, because the ceiling is a property of the reference».

### E. Corpus-scale fire-rate comparison — the caveat that travelled here

SPEC-0033 measured, on one match, that finders are **source-sensitive at the
margin**: 18/30 runs byte-identical, 9 same-finding-with-shifted-evidence, and
**3 existence flips** (a rotation death lost, one gained, a space run gained).
ADR-0016 explicitly deferred the corpus-scale version to this spec.

- Over every match with BOTH sources, run `findDeadMapDeaths`,
  `findRotationDeaths`, `findSpaceCreationRuns` on each and report per-detector
  fire-rate, agreement, and the flip rate with examples named case by case.
- **This is a measurement, not a gate** — but if the flip rate is materially
  above the one-match 10%, that is a finding for the founder before any
  detector is pointed at parser output, and it goes to the queue.

### F. npcId decode — the side effect (founder decision, 2026-08-04)

SPEC-0035 probed `npcId` and left the ban standing: the ints ARE cross-match
identities (150/150 recurring ids carry exactly one value of
`isCreep`/`isNeutral`/`isAncient` corpus-wide) but WHICH creep each one is was
never established, because the only decode source would be a community table
the repo does not trust unverified.

**A `.dem` is that source, and it is Valve's own.** The parser already reads
`e.GetClassName()`; creeps arrive as `CDOTA_BaseNPC_Creep_*`. So if this spec
extracts creeps at all — and it must, for the 🔴 creep-wave rows — the decode
falls out nearly free:

- For matches with both sources, join creep-death events by (time, position,
  owner) — the SPEC-0033 Stage-1 join method — and read off the replay's class
  name against STRATZ's `npcId`.
- An id enters the table only when the mapping is **unanimous across every
  joined event in every match** where it appears ≥10 times. Not a percentage:
  a class name is categorical, and one contradiction means the join is wrong.

  > **AMENDED 2026-08-05 — the unit of agreement is the MATCH, not the event.**
  > _[founder, asked with the numbers in front of him: «Голосує матч».]_
  >
  > Every match carrying ≥10 events for an id casts **one categorical verdict**
  > (the name its events named most), and an id enters only when **every**
  > qualifying match agrees. Still not a percentage in the sense this rule
  > forbade — a match either decodes the id as one creep or it does not — and
  > the corpus-wide agreement stays absolute.
  >
  > **What forced it, measured before it was asked:** across the corpus **no id
  > was ever decoded differently by two matches — zero.** The per-event
  > contradictions were never disagreements about identity; they are single
  > slipped pairs, one event among thousands, produced where one source has an
  > event the other lacks. Under the literal reading those slips reject the
  > most-evidenced ids in the game: npcId 10 arrives 10,086/10,128
  > `creep_badguys_melee` and is thrown out, while a rare id sails through for
  > having had fewer chances to catch a stray. A rule that punishes evidence
  > inverts its own purpose.
  >
  > **The alternative was tried first and failed**, which is why this is an
  > amendment rather than a preference: the join was tightened instead of the
  > rule loosened — a time ceiling swept 5 s → 1 s (contradictions 50 → 49,
  > then 76 as true pairs start being refused) and a neutrality cross-check
  > against STRATZ's `isNeutral` (contradictions unchanged at 50, coverage
  > 96.3% → 88.2%, so the name prefix and the vendor field disagree about a
  > whole class of units rather than about the strays). Neither removed a
  > single contradiction. The join is as exact as (owner, order) allows.
  >
  > Both readings stay in the tool's report — 38 ids against 95 — so the cost
  > of the amendment is visible on every run rather than remembered.

- Ships as `csEventClass(npcId)` in `packages/core/src/domain/`, fixture-tested
  per SPEC-0035's §The unlock, which is the unlock path that spec already
  approved. `playback.ts`, SPEC-0027, SPEC-0030 and `docs/SKILL-CATALOG.md`
  are amended in the same commit.
- **Honest scope limit:** the join only covers matches inside the retention
  window, so the table is built on a handful of matches, not the 145-match
  playback corpus. Ids absent from those matches stay banned. The table states
  its own coverage.

_[implemented as: the join key is **(owner, order)**, not (time, position,
owner). Position does not exist — `location_x`/`location_y` are 0.0 on every
combat log entry of current builds — and the (time, owner, gold) fallback the
acquisition notes proposed is dead too: the log's `value` equals STRATZ's gold
on 1.1% of aligned events. What both sources DO share is the server's event
ORDER per hero, so the two streams are aligned by sequence
(Needleman-Wunsch over |Δt|) instead of matched inside a time window. The
unanimity rule is unchanged — see the pre-flight report for the numbers, and
for why making the join exact was the alternative to weakening the rule.]_

## Acceptance criteria (testable)

- [x] `pnpm replay:acquire -- --dry-run` selects oldest-first across entitled
      accounts, prints the plan, and makes **0 vendor calls**.
      _[2026-08-05: zero calls is pinned STRUCTURALLY rather than by counting —
      the planner imports no vendor client, so no path it can take, including
      ones nobody has written yet, is able to spend one. Live against the dev
      corpus: 149 in-window matches for the founder's cohort, oldest first,
      cross-checked against `corpus:stats`'s 155 over its 3-days-wider window.
      `--entitled` currently resolves to the etalon alone because no
      `capture_entitlements` row is active in dev; drain order and etalon-last
      are covered by unit tests instead.]_
- [x] Given a match already parsed, when the run selects, then it is skipped
      with no vendor call — pinned by an integration test.
      _[2026-08-05: the skip happens in the PLAN, before the loop exists, so
      the test asserts the budget and the salt source were never touched at
      all rather than that a call was avoided.]_
- [x] Given a download returning 502, then the match is recorded `expired`,
      never retried, and the run summary reports it as permanent loss — pinned.
      _[2026-08-05: pinned across TWO runs — the second run must not spend a
      single call on it, which is asserted on the salt source's mock. 502 is
      also the ONLY status treated as terminal: the downloader throws on
      anything else, because guessing that some other status is permanent
      would retire a match whose replay was still there.]_
- [x] Given a parse that throws, then the `.dem` is still deleted — pinned by a
      test that asserts the file is gone after a forced failure.
      _[2026-08-05: the file store is a port precisely so this branch is
      reachable — a real parser that works cannot exercise it. The run summary
      also carries `deleted` alongside `downloaded`: they are equal by
      construction, so a mismatch is evidence the `finally` did not run, and
      the CLI prints a warning when they diverge.]_
- [x] Every vendor call passes through `callBudget.consume()` with a per-vendor
      cap; a vendor with no cap is refused (ADR-0012) — pinned.
      _[2026-08-05: the CDN download is deliberately NOT budgeted, same class
      as the Valve datafeed — no key, free, Valve's own host. What constrains
      it is bandwidth and disk, covered by ⚠ Q4, which is a better fit than a
      counter that would read "1" for a 56 MB transfer. Also pinned: a budget
      refusal ends the RUN and is never recorded against the match, which
      would otherwise send a healthy match to the back of the queue for a
      reason that was never its.]_
- [x] Each of the four unvalidated branches (§D) has a named corpus match, a
      diff table, and a verdict; any branch without one is printed as
      UNVALIDATED in the tool's own output.
      _[2026-08-05, `pnpm replay:branches`: illusions and clones **PASS** —
      every hero of both branches tested against its WORST corpus match, all
      interior agreements 99.716–100.000% against a ≥99% floor, all P95 under
      1.3 against an 18-unit ceiling. Meepo, the case ADR-0016 worried about
      most, is 100.000%. Three distance outliers exist and are reported with
      the discriminator that matters — all are isolated single seconds, not
      contiguous runs, so none is the parser following an illusion.
      `mid-game hero swap` and `pause` print as UNVALIDATED: neither is
      identifiable from banked data. The parser now REFUSES to emit for any
      match touching the unvalidated `m_iPlayerID` fallback, so the branch is
      enforced rather than assumed. The 149 already-banked parses predate that
      refusal and cannot be re-checked — their `.dem` files are deleted by
      design — and the illusion table is the evidence they are sound.]_
- [x] The §E comparison is committed as a report section with per-detector
      fire-rate, agreement and flip rate, examples named case by case.
      _[2026-08-05, `pnpm replay:compare`: 126 matches with both sources,
      3,780 comparisons, overall flip rate **4.66%** against SPEC-0033's
      one-match 10% — below the trigger, so no blocking finding. The
      per-detector split is what matters: `dead-map` interchangeable (0.3%
      flips, identical fire rate), `rotation` drifting at boundaries (5.8%),
      and `space` **not ready** — it reads `csEvents`, which our source lacks,
      and reports fabricated zeros rather than staying silent. Queued for the
      founder as a precondition for any spec that wires that finder to parser
      output.]_
- [x] (§F) `csEventClass` ships only if the unanimity rule is met, with
      fixtures for one id per class plus an unclassified-id case; the table
      states its match coverage; SPEC-0035's ACs are updated in the same commit.
      _[2026-08-05: **101 ids** over 124 matches carrying both sources, with
      the rule met as AMENDED — the founder moved the unit of agreement from
      the event to the match after the literal reading was measured to reject
      the most-evidenced ids and to admit FEWER as the corpus grew (38 → 27
      between 66 and 124 matches). Both readings print on every run. Fixtures
      cover lane melee, lane ranged, siege, flagbearer, neutral camp and ward,
      plus an id nobody decoded, plus two pins that are not fixtures at all:
      no two ids map to the same unit, and the base/upgraded/mega triples keep
      Valve's own ordering. The table is generated by
      `pnpm replay:decode -- --write` and states its coverage in its header.
      SPEC-0035's `[n/a]` line, `playback.ts`, SPEC-0027, SPEC-0030 and
      SKILL-CATALOG amended in the same commit.]_
- [x] (Q2) The derived row is mapped at the edge into the SAME
      `packages/core` domain types the playback mapper produces — pinned by a
      test asserting a finder returns identical output shape from either
      source, so a detector cannot tell which it read.
      _[2026-08-05: `mapReplayDerived` in `packages/core`, narrowed at the
      edge by `readDerivedPlayback` in `apps/api` (core carries no runtime
      dependencies, so no zod lives there). The parity test runs BOTH mappers
      end to end and asserts `findDeadMapDeaths` returns identical output —
      constructing one side by hand would have tested the assertion against
      itself — and asserts the finding is non-empty, so it cannot pass on two
      empty arrays. Mutation-checked by reversing the mapper's sort: both
      parity assertions failed.
      Verified on the REAL 532 kB row, which synthetic fixtures would not have
      shown: 10 players, hero→account join correct, 2303–2762 samples each.
      **Two source asymmetries found and left in place deliberately.** (1) Our
      source carries `positions` with the other four streams ABSENT — a
      combination STRATZ never produces, since it serves five streams or none.
      *[corrected 2026-08-05 by the §E run: this note first claimed all three
      shipped finders guard on `positions` alone. Two do.
      `findSpaceCreationRuns` also reads `csEvents` through `?? []`, so on our
      source it reports fabricated zeros instead of staying silent — see the
      §E report. Closed 2026-08-10: all three now guard, the third by
      returning `[]` on an absent viewer stream and omitting `alliedFarm` on
      an absent ally stream.]* (2) Positions run
      **~145 s past `durationSeconds`** (2918 vs 2773 on the measured match) —
      the post-game tail SPEC-0033 already characterised. NOT trimmed: making
      the sources look identical by destroying data we have is the wrong
      direction, the shipped finders all bound their scans by a death time or
      the duration, and whether the tail ever changes a finding is for §E to
      measure rather than for the mapper to pre-empt.]_
- [x] (Q2) The measured per-match derived size is stated in the report. If it
      exceeds 3 MB/match the Q4 retention numbers are re-derived before the
      table ships.
      _[2026-08-05, match 8845485881: **532 kB stored** (`pg_column_size`,
      i.e. after TOAST compression) for **25,794 position samples**. The spec
      predicted 1–2 MB and set 3 MB as the re-derivation trigger, so the
      estimate was pessimistic by 2–4× and the trigger does not fire. It is
      also SMALLER than playback's ~800 KB, at a finer cadence — the opposite
      of what ⚠ Q2 assumed. Consequence for ⚠ Q4: ~46 MB/month at the
      founder's 87 matches/28 d rather than 90–175 MB/month, and well under
      1 GB/year. The 20 GB budget is not the binding constraint the table
      implied; `backups/` still is.]_
- [x] (Q4) Given the DotaCoach data budget is exceeded, then the run refuses
      BEFORE downloading anything, names the consumer that broke it, and exits
      non-zero — pinned; the env cap is the only lever, no per-run override.
      _[2026-08-05: built BEFORE the acquisition loop deliberately — the brake
      goes in before the engine, so there is never a version in which
      downloads exist and the refusal does not. "Before downloading anything"
      is therefore structural rather than a promise about call order.
      `DOTACOACH_DATA_BUDGET_GB` defaults to 20. Verified live at
      `DOTACOACH_DATA_BUDGET_GB=0.1`: the refusal fired ahead of the
      not-implemented message, named `data/` with its remedy, and exited 1.
      Real usage today is 249 MB — data/ 116, postgres 76, backups/ 58.
      Boundary pinned both ways: exactly at the cap is NOT exceeded, one byte
      over is._
      _A dry run REPORTS the budget instead of refusing, which is a
      conservative default the spec left open: a dry run downloads nothing, so
      nothing is protected by refusing, while "you are over budget and here is
      what ate the disk" is precisely what a dry run exists to say.]_
- [x] (Q4) `pnpm db:backup` prunes to the N most recent dumps and prints what
      it removed — pinned by a test over a fake backups directory.
      _[2026-08-05: **N = 7**, the spec left it open. The reason is what the
      command is FOR: it is taken by hand before a risky operation, so its
      value is the last few states of the database, not an archive — seven is
      about a week of daily runs and ~2 GB at the several-hundred-MB dumps Q4
      projects, a tenth of the budget and bounded. Verified live: the first
      post-§F dump is **73 MB** against 36 MB on 2026-08-03, so Q4's
      "every dump now carries the derived table" was not hypothetical.
      Ordering is by the ISO timestamp in the FILENAME, not mtime, which
      records when the dump was taken rather than when a copy touched it; files
      that are not dumps are left alone. Pruning runs AFTER the dump, never
      before, so a failed dump cannot delete the last good backup and then fail
      to write its replacement.
      `scripts/db-backup.mjs` became `apps/api/src/scripts/dbBackup.ts` to make
      the policy testable at all — a bare `.mjs` at the repo root belongs to no
      package and is reachable by no test runner here. `formatBytes` gained a
      KB tier in the same change: it printed a real 1.1 kB deletion as
      "0 MB".]_
- [x] Fair-play: no HTTP route can trigger acquisition — grep-pinned, the way
      `packages/dota-client` is pinned out of `apps/web`.
      _[2026-08-05: `routes/replayAcquisitionBoundary.test.ts` pins IMPORTS
      rather than calls — a route that cannot name the module cannot reach it
      however the call is spelled — and covers `app.ts`/`server.ts` too, since
      that is where SPEC-0036's drain is started from, so a background task is
      not a hypothetical shape. Mutation-checked by importing the planner into
      `routes/players.ts`: the pin failed, naming the file and the module. A
      third assertion fails if the route list is ever empty, so renaming the
      directory cannot turn the guard into a vacuous green.]_
- [x] The RUNBOOK §1c procedure exists, in Ukrainian, and states the weekly
      floor as a calendar duty rather than a backlog item.
      _[2026-08-05: §1c is titled «РУКАМИ, не рідше ніж РАЗ НА ТИЖДЕНЬ» and
      sits next to §1a's playback duty, which is the calendar framing the
      founder asked for. Amended in this wave rather than merely ticked: the
      «зібрати парсер» step became «збирати НЕ треба», because the build it
      told the operator to run is the exact thing Smart App Control now blocks
      — a procedure that instructs a step Windows refuses is worse than none.
      The disk section carries the measured numbers (530 kB/match derived, the
      73 MB dump) and the prune's behaviour.]_
- [x] Coaching-rate stated in the Done entry. Expected **unchanged**: this
      spec ships no detector.
      _[2026-08-05: **380/1606 (23.7%)**, §1 mechanism 162 (10.1%) — against
      the 2026-08-02 floor of 23.4% (372/1591) with §1 at 10.0%. Unchanged in
      substance; the denominator moved because the corpus gained 15 matches,
      not because anything here touched a detector.]_

## Fair-play check

**Green, and worth stating precisely because this is the closest the project
has come to the line.** Everything here is post-match: a replay only exists
after the game ends, acquisition runs from an operator CLI on finished matches,
and the derived output feeds the same post-match report the product already
ships. No game process is read or touched, no input is automated, no game file
is modified — the `.dem` is downloaded from Valve's own public replay CDN by a
salt Valve's own API mints on request.

The one boundary to keep visible: **acquisition must never sit on a request
path.** A user-triggered download would still be post-match and still legal,
but it would make a 56 MB fetch and a third-party queue part of serving a page,
and it is the seam through which a future «parse my live game» feature would
arrive. §A forbids it and an AC grep-pins it.

## Data & dependencies

`services/replay-parser` (Go module, outside the pnpm workspace — the Nx
question is a recorded trigger in `docs/ARCHITECTURE.md` and this spec is what
fires it); manta + `klauspost/compress` (zstd — Valve serves zstd under
`.dem.bz2` URLs, so container sniffing by magic bytes stays). OpenDota
`POST /api/request/{id}` + `GET /api/matches/{id}` — **load-bearing, but no
longer sole** (see below), a free third-party dependency for a resource with a
hard expiry (ADR-0012 warned about exactly this). New: an acquisition-state
table and, pending ⚠ Q2, a derived-output table. Reuses `callBudget`,
`vendorCaps`, `captureEntitlements`, `ingest_runs`.

**Second salt source, added 2026-08-05:** `services/replay-parser/cmd/salt` —
the Dota 2 Game Coordinator over `paralin/go-dota2` on `paralin/go-steam`,
invoked as a child process with credentials on stdin, never `.env`, never argv,
never the environment. New vendor `steamgc` in `vendorCaps(env)`, capped at 12
calls/day by default. The currency it spends is a bannable Steam account rather
than a quota, which is why the cap is low and the ceiling is deliberately never
measured.

> **⚠ Q3 — what happens when OpenDota's `POST /request` disappears?**
> _[founder 2026-08-04: **answered on a misreading, then corrected in chat.**
> He read it as "where do we find match/player ids to learn from" — that is
> not the risk; ids come from STRATZ and are not in question. The risk is that
> `POST /api/request/{id}` is the ONLY surviving route to a `replay_salt`,
> the key without which a `.dem` cannot be downloaded at all; `GET /api/replays`
> already vanished (404) between ADR-0012 and the probe. **Decided after the
> correction: accept and monitor.**]_
>
> **Decided: accept the risk, monitor it, and rely on the fallback that already
> exists.** The mitigation is not technical, it is ADR-0013's dual track: if
> the route dies, STRATZ playback keeps every shipped tier-3 detector alive
> (SPEC-0021/0028/0029/0030 all run on it today). What we would lose is the
> EXTENSION — creep waves, camp state, vision/fog — not the tier.
>
> The alarm is already in the contract: §A makes the run summary report
> `expired` per match, so a run that suddenly reports nothing but `expired`
> or `no-salt` is the signal, and it costs nothing to watch. Recorded as a
> consequence rather than engineered around, because there is no second route
> to engineer toward — that is exactly what the probe measured.
>
> **Amended 2026-08-05 — the last sentence was wrong, and SPEC-0038 was
> written because the founder doubted it.** There IS a second route. The Game
> Coordinator returns `replay_salt` for finished matches over an authenticated
> Steam session, and Stage A3 measured it minting salts for 6/6 matches
> OpenDota reports as `has_gcdata: false`. The answer above stands as a
> decision — accept and monitor — but its premise does not: the risk is no
> longer "the only route disappears", it is "the cheap route disappears and
> the remaining one costs an account".
>
> What actually changes: nothing about the monitoring, everything about the
> consequence. If `POST /request` dies, the extension survives on the GC leg
> at a cap of 12 matches/day instead of dying with it — degraded, not lost.
> That is a materially better position than the one this answer accepted, and
> it was bought by one question that took the premise seriously.
>
> **The generalisable defect, recorded because it is the reason this was ever
> in doubt:** SPEC-0033's hypothesis H2 was phrased as "the salt is served by a
> **vendor** field". So when both passive vendor paths died, the fallback was
> hunted in OpenDota's queue rather than at Valve. A hypothesis phrased in
> terms of the sources you already use cannot discover a source you do not.
> Grep confirmed it: `api.steampowered.com`, `IDOTA2Match` and `Steam Web API`
> had zero occurrences anywhere in the repo — not evaluated and rejected, never
> considered.

> **⚠ Q4 — how much disk is this allowed to use, and what happens at the cap?**
> _[founder 2026-08-04: **80 GB total on the machine.**]_
>
> **Decided: a 20 GB budget for all DotaCoach data, with a hard refusal — and
> the thing it protects against is NOT the replays.** Worked through against
> the 80 GB:
>
> | consumer                                                 | size                                                   | verdict            |
> | -------------------------------------------------------- | ------------------------------------------------------ | ------------------ |
> | transient `.dem` (one at a time, deleted in a `finally`) | ≈56 MB compressed + ≤99 MB unpacked ⇒ **~155 MB peak** | not the problem    |
> | `match_replay_derived`                                   | ~1–2 MB/match ⇒ **≈90–175 MB/month**, ~1–2 GB/year     | manageable         |
> | **`backups/`**                                           | **the real consumer — see below**                      | **needs a policy** |
>
> `pnpm db:backup` writes a FULL gzipped dump each time and nothing prunes
> them. Today that is harmless (59 MB for the whole history, because the DB is
> small). Once the derived table is in, every dump carries it: at a 2 GB
> database a single dump is several hundred MB, and twenty of them is more
> disk than a year of replays. **A backup retention policy is therefore part
> of this spec, not a follow-up** — keep the N most recent, prune the rest,
> and print what was pruned.
>
> Refusal behaviour follows the SPEC-0036 precedent exactly: the run REFUSES
> before downloading anything when the budget is exceeded, the env cap is the
> only lever, and there is no per-run override — a silent overrun on the disk
> that holds the corpus is the failure mode that rule was written against.

## Acquisition report — first bulk run (2026-08-05)

The founder's cohort, end to end, in two passes: **149 matches acquired, 0
expired, 0 parse failures.**

| pass | parsed | downloaded | deleted | requested | expired | failed |
| ---- | ------ | ---------- | ------- | --------- | ------- | ------ |
| 1    | 64     | 64         | 64      | 84        | 0       | 0      |
| 2    | 84     | 84         | 84      | 0         | 0       | 0      |

**Nothing was lost, and that vindicates the generous window.** All 149 matches
inside 57 days were still on Valve's CDN. A 14-day filter — the cautious end of
the measured (14, 57) — would have skipped most of these and they would have
expired unnoticed. The 502 branch remains untested against a live response,
which is the honest state: it is pinned by unit tests and has never fired.

**The `finally` was verified on the production path 148 times, not argued for.**
`data/` was sampled every 45 s throughout: it rises to 158–192 MB while a
`.dem` is in flight and returns to **exactly 116 MB** after each match. Final
`downloaded = deleted` on both passes.

**Size, at corpus scale rather than from one match:** 149 rows, **68 MB total,
470 kB average** — below the 532 kB the single measured match suggested and far
below ⚠ Q2's predicted 1–2 MB. Postgres grew 76 → 147 MB. Consequence for ⚠ Q4
confirmed: ~41 MB/month at the founder's rate, so replays are not the disk
risk and `backups/` still is.

Throughput: ~33 s/match at first, ~13 s/match once warm; ~3.6 GB of CDN traffic
for pass 1. Two passes are needed by construction — `no-salt` is the normal
first outcome, not a failure.

**§E is unblocked and its population is now known: 126 matches carry BOTH
sources**, plus **23 that only our parser has**. Those 23 are the coverage
argument made concrete — matches where STRATZ never served playback at all, so
the parser is not only a finer source but a wider one.

### A defect this run created, found by looking at the data it left

The attempts table ended the run holding **85 rows saying `no-salt` for matches
that were parsed on the very next pass**. Nothing behaved wrongly — the planner
checks `hasDerived` first — but the table was stating something false, and a
diagnostic table nobody can trust is worse than not having one. `clearAttempt`
now runs on a successful parse, pinned both ways (cleared on success, KEPT on
failure), and the 85 stale rows were deleted.

Worth recording as a shape: the bug was invisible in every unit test because
each test does one run, and it only exists because the real loop takes two.

## Probe report — §D, the four unvalidated branches (2026-08-05)

`pnpm replay:branches`, **0 vendor calls**, over the 126 dual-source matches.
Tolerance is SPEC-0033's, not re-invented: region agreement **≥99%** and P95
distance **≤18** grid units, with ADR-0016's reading that pooled agreement is
capped by the REFERENCE's coarser cadence, so **interior** carries the verdict.

Every hero of a branch is tested, and the row shown is the **worst** match for
that hero, not the first one found — a gate that reports whichever case it met
first is not a gate.

| branch    | worst match  |              hero | cases | shared s |  P50 |  P95 |   max |  pooled | **interior** |  border |
| --------- | ------------ | ----------------: | ----: | -------: | ---: | ---: | ----: | ------: | -----------: | ------: |
| illusions | `8888736958` | 12 Phantom Lancer |    11 |     1313 | 0.80 | 1.29 | 50.93 | 95.202% |  **99.834%** | 41.905% |
| illusions | `8897002300` |   81 Chaos Knight |     4 |     1114 | 0.80 | 1.27 | 95.35 | 97.307% |  **99.716%** | 52.632% |
| illusions | `8898134580` |     89 Naga Siren |     2 |     2306 | 0.81 | 1.25 |  1.77 | 96.444% |  **99.906%** | 52.663% |
| illusions | `8902908109` |   109 Terrorblade |     1 |     1236 | 0.80 | 1.22 |  2.55 | 96.117% | **100.000%** | 46.067% |
| clones    | `8926051339` |          82 Meepo |     2 |      892 | 0.81 | 1.23 |  1.59 | 96.973% | **100.000%** | 51.786% |
| clones    | `8881453131` |    113 Arc Warden |     2 |      830 | 0.79 | 1.25 |  2.00 | 96.145% | **100.000%** | 54.930% |

**Both sourceable branches PASS.** Every interior figure clears 99%, every P95
is under 1.3 against a ceiling of 18. The strongest single result is the one
ADR-0016 worried about most: **Meepo, five clones sharing one `m_iPlayerID`,
interior agreement 100.000%** — `m_hSelectedHero` does the job it was chosen
for.

### The outliers, and why a P95 inside tolerance is not enough on its own

Three samples across all six cases exceed 18 units (max 95.35). A P95 of 1.27
hides them completely, so they are reported separately with the discriminator
that matters: **contiguity**. A mis-attributed illusion means the parser
follows the wrong unit for a stretch of seconds; a single isolated second is a
sampling artefact — a blink or teleport caught at slightly different sub-second
offsets by two sources.

All three are **isolated single seconds**, in runs of length 1. That is the
evidence the illusion branch actually rests on; the agreement percentage alone
could not tell the two failure modes apart.

### Pause — indirect evidence, and it is labelled as that

No banked field says which matches were paused, so the branch stays
UNVALIDATED. But a broken pause accounting has a signature — the clock offset
drifts — and the corpus offers a proxy: **147 of 149 matches have a post-game
tail of 144–145 s, and two do not** (135 s and 141 s).

The 135 s match, `8908806174`, also has vendor playback. Diffed across all ten
heroes over **16,017 shared seconds**: P50 0.81, P95 1.25, **interior agreement
99.940%** — indistinguishable from any other match. A drifted clock would show
distances growing with time.

This does not identify a pause and does not validate the branch. It is
evidence that whatever shortened that match's tail did not desynchronise the
clock.

### UNVALIDATED, and now enforced rather than assumed

- **mid-game hero swap** — `m_hSelectedHero` changing mid-match.
- **pause** — the clock's pause accounting.

Neither can be sourced from banked data. Per §D the parser now **refuses to
emit** for any match whose hero attribution touched the unvalidated
`m_iPlayerID` fallback — the field illusions and clones also carry — and names
the sample count in the error. Failing is deliberately worse for coverage and
better for trust: a refused match is a visible gap an operator can act on,
while a position silently attributed to the wrong unit is unfalsifiable
downstream.

**Honest limit:** the 149 already-banked parses predate that refusal and cannot
be re-checked, because their `.dem` files are deleted by design. The evidence
that they are sound is the illusion table above — 99.716%–100% interior on the
heroes where the fallback would have done damage.

## Probe report — §E, finder agreement across both sources (2026-08-05)

`pnpm replay:compare`, **0 vendor calls**, over the **126 matches that carry
both** vendor playback and our own parse. 1,260 viewer-runs per detector,
3,780 comparisons.

| detector | runs | fired (vendor) | fired (replay) |    identical | shifted evidence | **existence flips** |
| -------- | ---: | -------------: | -------------: | -----------: | ---------------: | ------------------: |
| dead-map | 1260 |    179 (14.2%) |    179 (14.2%) | 1079 (85.6%) |      177 (14.0%) |            4 (0.3%) |
| rotation | 1260 |    435 (34.5%) |    407 (32.3%) |  854 (67.8%) |      333 (26.4%) |           73 (5.8%) |
| space    | 1260 |    312 (24.8%) |    288 (22.9%) |  928 (73.7%) |      233 (18.5%) |           99 (7.9%) |

**Overall existence-flip rate: 176/3,780 = 4.66%**, against SPEC-0033's
one-match 3/30 = 10%. Below the trigger — so by §E's own pre-registered rule
this does not become a blocking finding. It is also the stronger number: 3,780
comparisons against 30.

Read per detector rather than as one average, because they differ:

- **`dead-map` is effectively interchangeable.** Identical fire rate on both
  sources (179/179) and 4 flips in 1,260 runs. The 14% "shifted evidence" is
  sub-unit geometric drift — `approachDistance` 72.111 vs 71.907 — which
  changes no verdict and no user-visible sentence.
- **`rotation` drifts at the seams.** 5.8% flips, fire rate 435 → 407. Two
  distinct mechanisms, and the split between them was measured rather than
  assumed (see the clock-span section below): `dwellFromSeconds: -65` on the
  vendor becoming `0` on ours is the missing pre-horn window and accounts for
  **3.4%** of the differing runs; `departedAtSeconds` moving by a second is
  sampling cadence and accounts for the rest. Neither is a disagreement about
  what happened.
- **`space` is the one that is NOT ready**, and its number understates the
  problem — see below.

### The finding that matters, and the flip rate is not it

`findSpaceCreationRuns` reads `csEvents`, through `?? []`. Our source carries
no `csEvents`. So on parser data it does **not** stay silent — it fires 288
times reporting `selfCsCount: 0`, `alliedCsCount: 0`, `alliedCsGold: 0`.

Those zeros are **fabricated**. `.claude/rules/analysis-quality.md` forbids
exactly this ("missing data ⇒ the detector stays silent and the gap is
reported via the data-coverage note. Numbers are never fabricated"), and
nothing downstream can tell a fabricated zero from a real one.

Two things follow, and they point in opposite directions on purpose:

1. **Nothing user-facing is broken today.** No production path points that
   finder at this source, and SPEC-0037 deliberately did not wire one.
2. **This is a precondition, not a nice-to-have**, for whichever spec first
   does wire it. The fix is not in this spec's scope — it changes detector
   behaviour, which belongs to SPEC-0030's territory — so it goes to the
   founder queue rather than being quietly patched here.

_[CLOSED 2026-08-10, in SPEC-0030's territory as this paragraph asked. The
founder took branch (b): the finder returns `[]` when the VIEWER's stream is
absent (shipped 2026-08-08) and omits the `alliedFarm` group when an ALLY's
is (shipped now), so a positions-only source costs the farm clause instead of
inventing zeros. The 288 fabricating runs are the measurement that bought the
fix; the number is history, not a live count.]_

It also corrects a claim this spec made earlier in the same week: the ⚠ Q2
note asserted that all three shipped finders guard on `positions` alone. Two
do. The corpus measurement found the third, which a reading of the code had
missed — and that is the argument for §E existing at all.

### The two sources do not cover the same clock — measured, after the founder asked

The founder asked what the "post-game tail" actually was, and guessed it might
be the pre-horn window instead. Checking rather than answering produced the
full picture.

The tail is **144–145 s on 147 of 149 matches (98.7%)** — 145 on 132, 144 on
15 — at durations from 1,342 s to 3,359 s. Near-constant across a 2.5× spread
of durations means a fixed post-game recording period, i.e. a definition
rather than data.

_[corrected 2026-08-05, same day: this first said "exactly 145 s on every
match", measured on 8. At corpus scale there are **two outliers — 141 s and
135 s** — and they are named here rather than smoothed away, because a
deviation in a clock offset is exactly the signature a broken pause
accounting would leave. They are §D's business, not this section's.]_

| source |                         first sample |               last sample |
| ------ | -----------------------------------: | ------------------------: |
| STRATZ | **−89 s** (pre-horn strategy window) | exactly `durationSeconds` |
| ours   |                   **0 s** (the horn) |   `durationSeconds + 145` |

**The tail is genuinely post-game**, and the decisive check was direct rather
than arithmetic: at t = 600 our hero sits at (127.97, 186.38) and STRATZ's at
(128, 186) — the same moment. At t = 745 (600 + 145) ours is somewhere else.
The clocks are aligned; the 145 s is at the end. So the guess was wrong about
the tail — and right that something was happening before the horn, at the
other end and with the opposite sign: **STRATZ carries 89 s we do not.**

`pnpm replay:compare -- --aligned` trims both sources to `[0, durationSeconds]`
so span differences can be told apart from real disagreement:

|                    | as delivered |   aligned |
| ------------------ | -----------: | --------: |
| rotation identical |          854 |   **868** |
| rotation flips     |           73 |        70 |
| dead-map, space    |            — | unchanged |
| overall flip rate  |        4.66% | **4.58%** |

**The hypothesis this test was built for was mostly wrong, and that is the
result.** The report first blamed the rotation differences on sampling
cadence, then — on finding the pre-horn gap — reattributed them to it. The
measurement says the gap explains **14 of 406** differing rotation runs, 3.4%.
The original attribution was right for the other 96%. Recorded because
proposing a cause, testing it, and finding it small is worth more than either
guess would have been.

Net: both span asymmetries are real and both are nearly irrelevant to
findings. Neither is a reason to trim the tail or to chase the missing
pre-horn seconds.

## Pre-flight report — §F, the join method (2026-08-05)

Run BEFORE re-downloading the corpus, on the one replay deliberately kept on
disk (`dev-8926607048`), because the download costs ~8 GB and an hour and there
would be nothing left to ask the question of afterwards.
`pnpm probe:creep-join`, **0 vendor calls**.

**The extraction.** 1,527 hero-credited unit deaths against STRATZ's 1,466
`csEvents`. Attacker heroIds are resolved from the replay ALONE: the entity
class `CDOTA_Unit_Hero_DoomBringer` and the log name `npc_dota_hero_doom_bringer`
are two spellings of one Valve unit key, so both normalise to `doombringer` and
no hero table from anywhere else enters the decode. All ten heroes resolved; the
parser refuses the match outright if any attacker does not, on the same
reasoning as the §D refusal.

**Two prescribed keys, both refuted by measurement:**

| key                                                   | verdict                                                                                                                                                                                                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| (time, position, owner) — §F as written               | impossible: `location_x/y` are 0.0 on every entry                                                                                                                                                                                                            |
| (time, owner, gold) — the acquisition notes' fallback | refuted: the log's `value` equals the vendor's gold on **1.1%** of 1,415 aligned pairs, ranges 4–111 on the same unit whose vendor bounty is a steady 38, and so is not a bounty at all. It keeps the wire's name `value`, and nothing may read it as money. |

**The rejected method, with its numbers** — a ±N s window around (time, owner):

|  ±s | unique | duplicates agreeing | ambiguous | unmatched |
| --: | -----: | ------------------: | --------: | --------: |
|   1 |    671 |                 215 |       524 |        56 |
|   2 |    423 |                 192 |       833 |        18 |
|   3 |    285 |                 166 |       999 |        16 |

A third of the events are ambiguous at any tolerance, because two creeps dying
to one hero inside one second is ordinary Dota, not an edge case. Under that
join §F's unanimity rule **rejects its own best evidence**: npcId 10 arrives
184/186 `badguys_melee` and is thrown out, while a singleton id sails through.

**The method that shipped: per-hero alignment by ORDER.** Both streams are the
same server's events for the same hero, so they share an ordering — the thing a
time window discards. Needleman-Wunsch over |Δt|, gap cost 2 s, pairs beyond 5 s
refused:

| our stream          |           aligned | mean \|Δt\| | max \|Δt\| | ids contradicted |
| ------------------- | ----------------: | ----------: | ---------: | ---------------: |
| as extracted        | 1447/1466 (98.7%) |      0.53 s |     2.00 s |                2 |
| **denies excluded** | 1446/1466 (98.6%) |      0.53 s | **1.07 s** |            **0** |

**STRATZ does not count denies, and that is the finding, not a filter chosen to
flatter the number.** It was predicted from arithmetic before it was tested:
ours 1,527 − 81 denies ≈ their 1,466. A deny sits in our stream where theirs has
nothing, so everything after it shifts by one — which is exactly the shape of
the two contradictions the first run left (an id that is 295/300 one creep, with
three of the OTHER team's creep mixed in). Excluding denies removes both, and
max |Δt| halving is independent evidence that the alignment got tighter rather
than more permissive.

Result: **62 unanimous / 0 contradicted** npcIds on one match — 10 =
`creep_badguys_melee`, 13 = `creep_goodguys_melee`, 55 = `badguys_siege`,
133 = `roshan`, 110/111 = observer/sentry wards. §F's unanimity rule is applied
verbatim; the join was made exact rather than the rule made lenient.

**Completeness, checked against Valve's own counter.** Each entry carries the
attacker's running `last_hits`, so the final value per hero is the game's own
answer to "how many did we miss": 0 on six heroes of ten, and 15 events short
across all ten (~1%), the largest gap being 9 on 452. Stated rather than
explained — the residue is small, real, and not yet attributed.

**The clock.** The log's timestamp is server time; subtracting the horn puts the
first last-hit at 0:29.8, the first creep clash. It agrees with the extractor's
own pause-corrected clock to under 1 s on all 1,527 entries. Both are carried
into the derived row (`timeSeconds`, `clockSeconds`) precisely because that
agreement has only been shown on a match with no pause; the corpus run measures
whether they ever diverge, and one of the two is dropped when it does not.

## Decode report — §F on the re-acquired corpus (2026-08-05)

The corpus was re-downloaded because the `.dem` files were deleted by design
and there was nothing left to join against. **149 of 149 matches re-acquired,
0 expired**, every one re-parsed by a parser that now also reads the combat
log. `pnpm replay:decode`, **0 vendor calls**.

|                                             |                                                  |
| ------------------------------------------- | ------------------------------------------------ |
| matches with both sources                   | **124**                                          |
| vendor events aligned                       | **228,303 / 236,014 (96.7%)**, max \|Δt\| 2.27 s |
| **ids admitted**                            | **101**                                          |
| ids whose matches disagreed with each other | **0**                                            |
| log clock vs the parser's own clock         | max divergence **1.00 s**                        |

**The rule's amendment paid for itself, and the trend is the argument.** The
per-event reading admitted 38 ids at 66 matches, 32 at 103, and **27 at 124** —
it gets WORSE as evidence accumulates, because every additional match is
another chance for one slipped pair to kill an id that thousands of events
agree on. The per-match reading went 95 → 99 → **101** over the same runs.
A rule whose output shrinks as the corpus grows is measuring the corpus size,
not the identity.

**Two independent corroborations, neither of which the join could fabricate:**

1. **The table came out in Valve's own layout.** Ids are consecutive triples —
   4/5/6 are `badguys_ranged` / `_upgraded` / `_upgraded_mega`, 7/8/9 the
   goodguys mirror, 52–54 and 55–57 the two siege sets. Nothing in the join
   knows that ids are grouped, or that upgrades exist. Pinned by a test.
2. **93 of 101 decoded ids agree with STRATZ's own `isNeutral || isAncient`**,
   fields the join is measured NOT to use (constraining on `isNeutral` removes
   zero contradictions and costs 8 points of coverage). Getting there taught us
   something too: the first cross-check read `isNeutral` alone and scored
   81/99, and the 18 disagreements were **17 ancient-camp units plus one
   neutral's summon** — so the vendor's two flags are mutually exclusive. A
   wrong decode does not produce a disagreement set that partitions exactly
   along a vendor boundary nobody was looking at. The remaining 8 (the frog
   camp and a summon) are named in the report rather than counted, because a
   bare 8/101 reads like an error rate and is not one.

**What the parser withholds, and it is not a bug — 149/149 parsed.** Two
matches carry a unit the combat log calls an attacking hero that
`PlayerResource` never lists: `npc_dota_lone_druid_bear1`, 285 and 447 events.
Attributing those to "hero 0" would put 732 wrong events into the decode table.

The first version refused the whole match, and **that was wrong for a reason
the review caught before the next weekly run did**: an unresolvable creep
ATTACKER says nothing about hero positions, and the positions were already
written when the refusal fired — so a brand-new Lone Druid match would have
been stored as nothing at all, on a replay that expires inside 57 days. The
two known matches only looked harmless because they still had their older
rows to fall back on.

It now withholds the STREAM and keeps the match: the row carries `positions`
plus `creepDeathsUnavailable` naming the unit and the count, which
`hasDerived` accepts as done (otherwise the loop re-downloads 56 MB every week
for an answer that cannot change). Verified end to end — both matches banked on
the retry, **149 of 149**.

_[implemented as: the marker travels on **stdout with exit code 0**, not as an
exit code. An exit code was the obvious protocol and it does not survive
`go run`, which exits 1 for any non-zero child and prints "exit status N" to
its own stderr — measured after shipping exactly that and watching the run log
report a plain failure.]_

Teaching the parser hero-owned units is queued — it needs the owner read off
the entity rather than guessed from the name, which is another measurement.
**Done 2026-08-05; the measurement falsified half of that sentence — see the
next section.**

**The §D caveat is now closed by construction.** That section had to record
that "the 149 already-banked parses predate that refusal and cannot be
re-checked". Every match in the corpus has now been re-parsed WITH the
`m_iPlayerID` refusal active, and none of the 149 tripped it.

## Hero-owned units report — the Spirit Bear (2026-08-05)

The queued fix was stated as "read the owner off the ENTITY rather than mapping
`bear1 → lone_druid` by name". **Half of that turned out to be impossible**, and
one `--dump-units` run against match 8849297323 is what said so. The four
findings, each checkable against a unit whose answer is known by eye:

| question                                    | answer from the wire                                                                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| does the entity carry its owner?            | **yes** — `m_hOwnerNPC` → entity 1355 = `CDOTA_Unit_Hero_LoneDruid`, the same entity `m_hSelectedHero[1]` names                      |
| is `m_iPlayerID` the slot?                  | **no** — hero entities carry 0, 2, 4 … 18 (twice the slot). The bear's `2` read as a slot names the **Shadow Shaman**, same team     |
| does the entity carry its `npc_dota_*` key? | **no** — `m_iUnitNameIndex` resolves in **none** of the replay's 20 string tables (a lane creep's 138 → `EntityNames`: a pathcorner) |
| does Valve state ownership in the log?      | **no** — `UNIT_SUMMONED` entries: **0**                                                                                              |

So the entity knows the owner but not the name, and there is no entity→log-name
edge anywhere on the wire. A third fact supplies it: **the combat log's
`last_hits` counter is the OWNER's, not the unit's.** In that match
`npc_dota_hero_lone_druid` has 111 events while its counter reaches **396**, and
`npc_dota_lone_druid_bear1` supplies exactly the 285 in between.

**The shipped rule therefore takes two sources, because neither is sufficient
and the insufficiency is measured, not assumed.** That match has **two** Radiant
heroes owning non-hero units (the bear, and Shadow Shaman's Serpent Wards), so
the entity census alone cannot say whose the unresolved attacker is:

1. the ENTITY stream proposes candidates — the heroes of the attacker's team
   that own a non-hero unit;
2. Valve's counter picks one — merged in log order the values may never fall,
   and two non-denies may never repeat a value;
3. **exactly one survivor or nothing.** Ambiguity keeps withholding the stream,
   exactly as before. Gaps are tolerated on purpose: the counter runs 0–8 ahead
   of our stream on most heroes anyway, so a test demanding equality would
   refuse every match, while a test forbidding a counter from going BACKWARDS is
   what separates one counter from two interleaved ones.

**Result: 149/149 matches now carry a creep stream, 0 withheld.** Hero 80 in
that match: 111 own events + 285 bear events = **396**, and the bear's events
keep `attackerUnit` so nothing later mistakes them for the hero being present.
Cross-checked against a source the rule never reads — **STRATZ's `csEvents` for
that player: 396**, the same residue (0–8) every other hero shows.

The decode table is unchanged at **101 ids**, now from **126** matches.

### The bigger hole the same measurement found

Shadow Shaman in that match: 106 events, counter reaching **208**. His Serpent
Wards last-hit for him and the log does **not** flag those entries
`is_attacker_hero`, so our stream silently drops them — and §F aligns by ORDER,
which cannot tell a missing event from a shifted one. STRATZ agrees: 209.

`measureCreepStreamCoverage` (in `packages/core`, pure, **0 downloads** — every
input is already in the stored row) now measures this for every hero of every
banked match, and `pnpm replay:decode` prints it:

| missing last hits               | hero-matches |
| ------------------------------- | -----------: |
| 0 — complete                    |          555 |
| 1–8 — the measured residue      |          541 |
| 9–24                            |           87 |
| 25+ — a whole source is missing |       **76** |

The worst are all summoners — Nature's Prophet (−223), Wraith King (−151),
Enigma (−141), Venomancer (−129), Shadow Shaman, Invoker. **6% of hero-matches
are missing a whole source of last hits, and nothing said so before.**

**What it costs the decode: nothing measurable — and that is a real answer, not
a shrug.** Dropping every hero more than 8 behind their counter gives **93 ids**
against 101, purely from lost coverage. The per-match vote already absorbs the
distortion, so the shipped table stays the first reading and both numbers are
printed on every run.

### Ownership is banked, not just used

`ownedUnits` (class, label, owner, instances) is stored per match, because a
replay is gone inside 57 days and the founder has already named the questions
that will need it — Chen, Enchantress, Helm of the Dominator, Doom. One field
answers all of them: `m_hOwnerNPC` is set for the bear and the wards, INVALID
for couriers (a player owns those, not an NPC) and for lane/neutral creeps, and
a dominated creep is that same field changing value mid-match. No taxonomy of
unit kinds is needed, and none is possible: the unit KEY is not on the wire, so
`class` + `m_szUnitLabel` is what "which unit is this" can mean here.

The first run already produced something no roster or draft field states:
**Rubick owned 20 Serpent Wards** in that match, having stolen the ultimate.

### Reviewed, and what the review changed

`code-reviewer` and `docs-sync-reviewer` were run on the commit at the founder's
request. Four of the six findings were acted on; one was declined with reasons,
and that one is the most useful thing in this subsection.

**Fixed — two were real defects.** (1) `attributeOwned` iterated a Go map and
wrote into `c.deaths` mid-iteration, while the candidate test reads
`AttackerHeroID` — so resolving one name folded its events into a hero's
sequence before the next name was tested, making the outcome a function of map
order. Inert today (the bear is the only unit the log flags as a hero) and
exactly the shape the summons work above will create. Now decide-then-apply over
sorted names, with a test that runs 20 times because one run cannot see a
randomized order. (2) The ownership census counted distinct entities by
`GetIndex()` alone, and Source 2 RECYCLES indices — the normal life of a ward
recast through a match. Now keyed by (index, serial), and re-parsing both
matches showed the undercount was real and material: Serpent Wards **186 → 208**,
Clinkz skeletons **361 → 417**, eidolons **165 → 176**. Rubick's 20 was already
exact.

**Measured rather than asserted.** `observe` runs on every non-hero entity
update and its doc said "cheap by construction", which is an assertion in a
document made of numbers. A/B on one replay: **26.6 / 26.9 / 29.2 s with it
against 28.3 / 29.3 / 29.8 s without**. Below the run-to-run spread, and the
version WITHOUT the call came out slower — which is how one can tell this is
noise and not a saving.

**Bounded rather than fixed.** `measureCreepStreamCoverage` goes silent for a
hero with no event at all, which is a bad direction for a completeness measure
to fail in. Its size is measurable and small: 126 matches hold 1,260
hero-matches and 1,259 are measured. Documented with that number instead of
taking a roster parameter for one case in 1,259.

**Declined: bounding `counterAdmits`'s gap tolerance.** The review demonstrated,
with a fixture, that a candidate whose own events all precede the unit's and stay
below its first value is admitted vacuously — nothing contradicts it — and could
not construct a case where the TRUE owner is rejected. The proposed fix is a gap
bound, and it is refused on the spec's own terms: it would be a calibrated
threshold with no corpus behind it (the residue measured above is a per-hero
TOTAL, not a per-step gap — different quantities), and a bound tight enough to
reject the vacuous candidate can also reject the true owner. The only failure the
current rule can produce is an extra survivor, which WITHHOLDS the stream — a
visible gap. Trading a visible gap for an invisible misattribution is the wrong
direction, and misattribution is the one thing nothing downstream could catch.
Pinned by `TestCounterAdmitsAVacuousCandidateAndTheStreamIsWithheld` so the next
person to "fix" it sees the trade first; the shape that would actually settle it
(requiring the candidate's own events to BRACKET the unit's in time) is recorded
in the BACKLOG, together with the case that must be checked against it — a Lone
Druid who personally last-hits nothing.

_[not implemented: a reader for `ownedUnits`. Nothing consumes it yet, and a
port with no adapter is the speculative abstraction the house rules ban. The
data is banked so the question is answerable later; the accessor arrives with
its first consumer.]_

## Neutral-creep report — the founder's question, and what it unblocked (2026-08-05)

> «нейтральні кріпи: їх варто розрізняти… навіть просто знати, що саме
> НЕЙТРАЛЬНІ кріпи, а не приручені кріпи вбили героя… є важливим»

Measured on match 8919981737 (an Enchantress game — she dominates a NEUTRAL
rather than summoning, so wild and dominated creeps of the same name appear in
one replay). One download, one `--dump-units` run.

**1. `attacker_team` separates a wild neutral from a dominated one, and the
collision is real rather than theoretical.** The previous section listed the
identical spelling of a dominated and a wild creep as the thing that made
dominated units harder than the bear. It is not: neutral team is **4**, and a
dominated creep joins its owner's team. The same names appear on both sides
inside this one match —

| log name                                      | team 4 (wild) | team 2 (dominated) |
| --------------------------------------------- | ------------: | -----------------: |
| `npc_dota_neutral_enraged_wildkin`            |             1 |                  8 |
| `npc_dota_neutral_mud_golem_split`            |             2 |                  1 |
| `npc_dota_neutral_polar_furbolg_ursa_warrior` |             3 |                  2 |

— so the ambiguity exists and one field settles it. The collector **already
reads that field** (it is what `IsDeny` is computed from).

**2. Wild neutrals DO kill non-hero units**, which is why the collision had to
be settled rather than assumed away: `neutral_ancient_frog` ×3,
`neutral_centaur_khan`, `neutral_dark_troll`, and a wild Dark Troll Warlord's
own skeleton, all on team 4.

**3. Hero deaths NAME their killer, and nothing in the corpus knows this.**
This replay has a hero killed by a **team-2 `npc_dota_neutral_mud_golem`** —
Enchantress's dominated creep — and two by team-3 Wraith King skeletons. Today
`DeathEvent.killerHeroId` is simply ABSENT for such a death (SPEC-0005 §1), so
«killed by a neutral» is indistinguishable from «killer unknown», and the vendor
cannot fix it: STRATZ playback carries `deathTimeRemainingSeconds` on position
samples and no death events at all. This is tier-3 data only the replay has.

**4. NOT answered, and it must not be guessed: does a kill by a neutral pay
anybody?** `gold_reason`/`xp_reason` are **0 on every death entry**, hero kills
included — gold and XP travel as their own combat-log entry types, whose reason
codes are opaque ints (this match: GOLD reasons 0,1,6,11–17,20–22; XP reasons
0,1,2,4,7,8). The enum is not in manta's vendored protos, so naming the codes
from memory would be exactly the unverified community table SPEC-0035's ban
exists against. Settling it needs the §F treatment — correlate a payout entry
with the death that precedes it. Recorded as an open question because it changes
what a finding may SAY: «you fed the enemy» and «you died to the jungle and paid
for it alone» are different lessons.

## Summons report — the hole is closed in the parser (2026-08-05)

The founder chose this over the hero-killer stream: «давай по порядку». The
stream no longer trusts `is_attacker_hero`; it buffers EVERY non-hero,
non-building death and lets ownership decide what survives.

**The gating measurement first, because it decided the design.** Does a
summon's own log entry carry the owner's last-hit counter, the way the bear's
did? On match 8919981737:

| killer                                   | `last_hits` |
| ---------------------------------------- | ----------- |
| lane creeps, towers, siege, fountain     | **0..0**    |
| WILD neutrals (team 4)                   | **0..0**    |
| `npc_dota_invoker_forged_spirit`         | 27..56      |
| `npc_dota_neutral_mud_golem` (dominated) | 140..142    |
| `npc_dota_wraith_king_skeleton_warrior`  | 25..239     |

So the two-source rule extends unchanged, and «reports a non-zero counter at
all» is a free, measured gate that keeps every unowned killer out before the
counter test ever runs.

**Two things the measurement forced that the plan did not have:**

1. **The unit is (name, TEAM), not the name.** `wraith_king_skeleton_warrior`
   appears on team 3 (the Wraith King's) and team 2 (Rubick's, after stealing
   the ability) in ONE match; `neutral_enraged_wildkin` appears wild (4) and
   dominated (2). Attributing by name would merge two units.
2. **Both owner handles, not one.** Invoker's forged spirits carry
   `m_hOwnerNPC` INVALID and name their hero through `m_hOwnerEntity`. Reading
   only the first left Invoker out of the candidate set entirely. Widening is
   safe because only owners that resolve to a HERO entity are kept — a
   courier's `m_hOwnerEntity` is the player's controller and still falls out.

**Result, both matches verified against a source the rule never reads** (STRATZ
`csEvents`, which equals Valve's counter):

| match      | hero          | before | after | Valve | gap                   |
| ---------- | ------------- | -----: | ----: | ----: | --------------------- |
| 8849297323 | Shadow Shaman |    100 |   205 |   209 | 109 → **4**           |
| 8849297323 | Rubick        |    231 |   235 |   239 | 8 → **4**             |
| 8849297323 | Lone Druid    |    392 |   392 |   396 | 4 → 4 (no regression) |
| 8919981737 | Wraith King   |    229 |   267 |   267 | 38 → **0**            |
| 8919981737 | Enchantress   |    159 |   177 |   182 | 23 → **5**            |
| 8919981737 | Invoker       |     53 |    56 |    57 | 4 → **1**             |

Total missing per match: **135 → 27** and **77 → 18**. The bear stays resolved
even though the wider owner rule makes all five teammates candidates, which was
the regression worth checking.

_[found while measuring: the ownership census labelled units per CLASS, and
Valve reuses generic classes for summons — one match had
`CDOTA_BaseNPC_Creep_Neutral` covering both Enchantress's dominated creeps and
the Wraith King's 121 skeletons, so the per-class label handed his units her
word for them. Labels are keyed by (class, owner) now.]_

**Corpus backfilled 2026-08-06 — 147 of 147 in-window matches, 0 expired.**
~9.5 GB and under an hour of wall clock, oldest first so the matches nearest the
retention edge were safe within the first ten minutes. Two of them arrived on a
second pass, after the truncated pre-`.part` files described under the storage
policy were deleted by hand. The 2 corpus rows still carrying the short stream
are outside the 57-day window: their replays are gone, and no parser improvement
will ever reach them.

What it bought, on the same measurement that argued for it — `pnpm replay:decode`,
0 vendor calls, per hero per match against Valve's own last-hit counter:

| missing last hits            | before |  after |
| ---------------------------- | -----: | -----: |
| 0 — complete                 |    555 |    624 |
| 1–8 — the measured residue   |    541 |    588 |
| 9–24                         |     87 |     37 |
| 25+ — a whole source missing |     76 | **10** |

Same 1259 hero-matches on both sides, so the columns compare directly.

Corroboration from a number nobody was steering: dropping the heroes whose
stream is more than 8 behind Valve used to cost the decode 8 ids (101 → 93) and
now costs 3 (101 → 98). The shipped table is unchanged at **101 ids**, from
239785 aligned events across **126** matches — every match that has both
sources, with none left pending.

**The 10 that remain name the next question precisely.** They are Vengeful
Spirit (26 vs 321), Spirit Breaker (267 vs 470), Jakiro (33 vs 218), Bane (10 vs
129), Snapfire (11 vs 128), Witch Doctor (25 vs 109), two Wraith Kings, Axe and
Grimstroke. Six of those heroes have no summons at all, and a support with 321
last hits is not farming with their own hands — this is the **dominated creep**
(Helm of the Overlord), which is role (c) of the neutral-creep answer and the
one the census still cannot follow: a dominated `npc_dota_neutral_*` is written
in the log exactly like a wild one, and its ownership CHANGES during the match
while `ownershipCollector` collapses ownership without a clock. Before the
backfill this hypothesis was buried in 76 rows of mixed causes; it is now 10
rows pointing one way.

## Storage policy amended — delete after a successful parse (founder, 2026-08-06)

> «чи має завантажений .dem переживати невдалий парс — звісно. видаляти
> тільки після успішного парсу»

§C step 3 said to delete the `.dem` in a `finally` whatever happened, and called
that the line the whole storage policy hangs on. **The rule was right about the
danger and wrong about the price**, and the corpus re-parse is what measured it:
Application Control refused the parser launch six times in one run
(`0xC0000142`, non-deterministic), and each refusal discarded a fully downloaded
replay — an hour of the operator's link for nothing.

**The new rule, and why the disk objection is answered rather than ignored:**

1. The `.dem` is deleted **only after `putDerived` succeeds** — after the row,
   never before, so a failed write cannot turn into a lost replay either.
2. A replay left on disk is **reused** by the next run: no vendor call, no
   transfer, straight to the parser. That is the whole payoff — a retry costs a
   parse instead of ten minutes.
3. Downloads are written under a `.part` name and **renamed at the end**, so
   "the file exists" means "the file is COMPLETE". Without that a run killed
   mid-transfer would leave a truncated replay that looks finished and parses as
   a corrupt one every run, forever.
   _[measured the next day, on the corpus backfill: that "forever" is not
   hypothetical, and the two rules meet badly on files written BEFORE this one.
   Two `.dem` left at their final names by the run killed on 2026-08-06 (10.9 MB
   and 46.7 MB against a full 55–75 MB) were trusted by `exists()`, failed with
   `container: bzip2 — unexpected EOF` on all three launch attempts, and were
   then dutifully KEPT by rule 1 — a permanent stall, retried every run at no
   cost but never resolving. Retention makes a corrupt file sticky, so the
   remedy is the operator's: read the size, delete the file, let the next run
   re-download. In the RUNBOOK. No new downloads can enter this state, which is
   why this stays a note rather than a code change.]_
4. The disk is protected by machinery that already existed: `guardDataBudget`
   measures `data/` and refuses to START a run that is over the cap. Retained
   replays therefore stop the NEXT run with a message naming them, instead of
   silently filling a disk — the failure mode the original rule feared, made
   loud and non-destructive.
5. The run summary gained `reused` and `kept on disk`, and its invariant moved
   from `downloaded === deleted` to **`deleted === parsed`**.

**A number that climbs across runs is the real signal**: retained replays are a
paid-for transfer waiting, but if the same ones survive several runs the parser
is failing on real data rather than on a flaky launch.

## Where acquisition RUNS — answered (founder, 2026-08-06)

The bandwidth arithmetic above (9.5 GB per backfill, ~68 GB/week at the
SPEC-0036 ceiling of 70 accounts) raised whether this track can serve users at
all from a home connection. **It does not have to: «для першого користувача,
очевидно, все буде на сервері. зараз ми шліфуємо продукт.»**

So the local link is a development constraint, not a product one, and the two
things that follow are worth stating because they change what «slow» means here:
a degraded home link makes a backfill an overnight job rather than a blocker,
and no parser-side optimisation is worth buying to fix it. What IS worth keeping
is everything that makes a slow, interrupted run cheap to resume — which is
exactly the storage amendment above.

## Non-goals / future

Detectors consuming parser output — each is its own spec once §E says the
sources are interchangeable. The 🔴 SKILL-CATALOG rows (creep waves, camp
state, vision/fog) — this spec makes them REACHABLE; it does not ship them.
Backparsing the existing 145-match playback corpus — impossible, those replays
are gone. Replacing playback capture — never (ADR-0013 §1 dual track). Nx /
polyglot build integration — the trigger fires here, but the migration is its
own decision and its own ADR.
