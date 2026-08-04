# Spec: 0037 — The production replay-parser service

- **Status:** draft — authored 2026-08-04 at the founder's direction (he chose
  «parser spec now» over continuing v2.2–v2.6, on the perishability argument
  below). **Four open questions are marked ⚠ and are HIS to answer before this
  is approved** — they are the ones where a wrong guess costs money, data, or
  both.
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

### B. ⚠ Cadence — the first founder question

ADR-0016: «the operator cadence must get FASTER, not slower». The window is
(14, 57) days, bounded by three measurements; the exact figure is unknown and
a ~4-week bisection costs 2 vendor calls.

> **⚠ Q1 — how often does this run, and does it run unattended?**
> (a) Daily cron, unattended (`CAPTURE_SCHEDULER`-style, default off);
> (b) daily but manual, like `playback:capture` today;
> (c) twice weekly, accepting a bounded loss.
> The cost driver is not calls — it is **disk and bandwidth**: at the founder's
> measured rate of 87 matches/28 d this is **≈5.2 GB/month downloaded**
> (≈8.6 GB unpacked, transiently). Recommendation: **(b)** to start — the same
> posture SPEC-0036 took with `CAPTURE_SCHEDULER=off` — then flip to (a) once a
> month of runs shows the loss rate. A schedule nobody trusts gets disabled.

### C. Storage policy — the `.dem` is transient by construction

Measured ≈56 MB compressed / ≈92 MB unpacked per ~30-minute match, ~100× the
~800 KB of playback. So:

1. Download to `data/replays/<matchId>.dem` (gitignored; also denied from agent
   reads in `.claude/settings.json` — keep both).
2. Parse to derived output.
3. **Delete the `.dem` in a `finally`**, whether the parse succeeded or not.
   A failed parse that leaves a 56 MB file behind fills the disk in a week.
4. Never store a `.dem` in Postgres, and never treat one as cache. ADR-0006's
   store-once-immutable rule applies to what we DERIVE, not to the replay.

> **⚠ Q2 — what is the derived artifact, and where does it live?**
> (a) JSONL on disk under `data/parsed/` (what the probe does — simple, but it
> is not backed up and not queryable);
> (b) a new `match_replay_derived` jsonb table, same shape as `match_playback`
> (queryable, backed up by `pnpm db:backup`, and detectors read it exactly the
> way they read playback today);
> (c) both — disk as the parse output, DB as the durable copy.
> Recommendation: **(b)**. It is the only option where a detector cannot tell
> which source it is reading, which is what makes the parser a real replacement
> rather than a parallel universe. Sizing must be measured before this is
> approved: positions alone were 27,186 samples for one match, so the row is
> materially bigger than playback's ~800 KB and the DB-growth number belongs in
> this spec before it ships, not after.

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
- Ships as `csEventClass(npcId)` in `packages/core/src/domain/`, fixture-tested
  per SPEC-0035's §The unlock, which is the unlock path that spec already
  approved. `playback.ts`, SPEC-0027, SPEC-0030 and `docs/SKILL-CATALOG.md`
  are amended in the same commit.
- **Honest scope limit:** the join only covers matches inside the retention
  window, so the table is built on a handful of matches, not the 145-match
  playback corpus. Ids absent from those matches stay banned. The table states
  its own coverage.

## Acceptance criteria (testable)

- [ ] `pnpm replay:acquire -- --dry-run` selects oldest-first across entitled
      accounts, prints the plan, and makes **0 vendor calls**.
- [ ] Given a match already parsed, when the run selects, then it is skipped
      with no vendor call — pinned by an integration test.
- [ ] Given a download returning 502, then the match is recorded `expired`,
      never retried, and the run summary reports it as permanent loss — pinned.
- [ ] Given a parse that throws, then the `.dem` is still deleted — pinned by a
      test that asserts the file is gone after a forced failure.
- [ ] Every vendor call passes through `callBudget.consume()` with a per-vendor
      cap; a vendor with no cap is refused (ADR-0012) — pinned.
- [ ] Each of the four unvalidated branches (§D) has a named corpus match, a
      diff table, and a verdict; any branch without one is printed as
      UNVALIDATED in the tool's own output.
- [ ] The §E comparison is committed as a report section with per-detector
      fire-rate, agreement and flip rate, examples named case by case.
- [ ] (§F) `csEventClass` ships only if the unanimity rule is met, with
      fixtures for one id per class plus an unclassified-id case; the table
      states its match coverage; SPEC-0035's ACs are updated in the same commit.
- [ ] Fair-play: no HTTP route can trigger acquisition — grep-pinned, the way
      `packages/dota-client` is pinned out of `apps/web`.
- [ ] Coaching-rate stated in the Done entry. Expected **unchanged**: this
      spec ships no detector.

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
`POST /api/request/{id}` + `GET /api/matches/{id}` — **now load-bearing**, a
free third-party dependency for a resource with a hard expiry (ADR-0012 warned
about exactly this). New: an acquisition-state table and, pending ⚠ Q2, a
derived-output table. Reuses `callBudget`, `vendorCaps`, `captureEntitlements`,
`ingest_runs`.

> **⚠ Q3 — what happens when OpenDota's `POST /request` disappears?**
> `GET /api/replays` already vanished (404) between ADR-0012 and the probe.
> Acquisition then returns to **zero known routes** and the corpus stops
> growing that day. Options: accept the risk and record it; or spend 2 calls
> now to bisect the retention window (§B) so a fallback plan has a real
> deadline to work against. Recommendation: accept, and add a monitored
> failure mode — the run summary already reports `expired`, so a sudden all-
> `expired` run is the alarm.

> **⚠ Q4 — how much disk is this allowed to use, and what happens at the cap?**
> Transient peak is one `.dem` (≈92 MB unpacked) plus the derived output. But
> if Q2 answers (b), the DB grows permanently and `pnpm db:backup` grows with
> it. Needs a number and a refusal behaviour — the SPEC-0036 precedent is a
> hard 422 with the env cap as the only lever, and a silent overrun is the
> failure mode that rule was written against.

## Non-goals / future

Detectors consuming parser output — each is its own spec once §E says the
sources are interchangeable. The 🔴 SKILL-CATALOG rows (creep waves, camp
state, vision/fog) — this spec makes them REACHABLE; it does not ship them.
Backparsing the existing 145-match playback corpus — impossible, those replays
are gone. Replacing playback capture — never (ADR-0013 §1 dual track). Nx /
polyglot build integration — the trigger fires here, but the migration is its
own decision and its own ADR.
