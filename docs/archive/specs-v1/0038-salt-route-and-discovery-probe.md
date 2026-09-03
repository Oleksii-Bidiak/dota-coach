> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0038 — Probe: is there a salt route that is not OpenDota, and what does discovery actually cost?

- **Status:** **probe complete for the stages it was scoped to (2026-08-05)** —
  B0, A2 and A3 ran and their reports are appended below; **A-H1 PASS**
  (`8833629579` → salt `132775143`, cluster `272`), **A3 PASS 6/6**, Route A is
  **GO**; **B-H0b FAILS ⇒ do (b), defer Route B**. A4/A5 were deliberately
  never run — see §Deferred. Authored 2026-08-04, founder-directed; it blocked
  SPEC-0037's implementation, which has since shipped.
  - _[status corrected 2026-08-08: this line still read `draft` while
    `docs/BACKLOG.md` recorded **SPEC-0038 COMPLETE — Stage A3 PASS 6/6, Route
    A is GO — 2026-08-05**. Two documents disagreeing about whether a probe
    ran is exactly the drift `.claude/rules/documentation.md` forbids, and the
    reports appended below settle it.]_
  - **⚠ The acceptance boxes below are still unticked and are NOT reconciled
    here.** Ticking a box asserts a verification happened, and doing that from
    the outside would be worth less than the gap it hides. They are the
    founder's to close against the recorded report sections — most read
    directly off numbers already in this file, and the two structural ones
    (`data/steam/` gitignored **and** in the settings `deny` list; no forbidden
    live endpoint anywhere in `apps/`) are the ones a reader should re-check
    rather than assume.
- **Owner:** founder
- **Related:** SPEC-0037 (the service this probe informs; its ⚠ Q3 rests on the
  premise this probe tests), SPEC-0033 (the probe FORM copied here, and the
  recorded salt that Stage A2 uses as an oracle), ADR-0016 (the single-point
  dependency named as a Negative), ADR-0012 (per-vendor caps; OpenDota's one
  remaining job is discovery), ADR-0015 (the Valve-datafeed precedent this
  spec deliberately does NOT extend), SPEC-0036 (the capacity formula Stage B0
  re-derives). ROADMAP: Phase 2.

## Problem / why

Two problems, independent, sharing one probe because they share one budget and
one set of conventions.

**1 — the hypothesis space was too narrow, and nobody noticed.** SPEC-0033's H2
read: «cluster and salt are exposed by **a vendor field** (STRATZ schema first,
OpenDota as fallback)». So when both passive routes turned out dead, the
fallback searched was OpenDota's _active_ job queue — never Valve directly.
Verified 2026-08-04 by exhaustive grep: `api.steampowered.com`, `IDOTA2Match`,
`GetMatchHistory`, `Steam Web API` have **zero occurrences** anywhere in this
repository. That is not "evaluated and rejected"; it is absent.

Established externally the same day, and it corrects the premise in both
directions:

- Valve **removed replay salts from the Steam Web API** years ago.
  `IDOTA2Match_570` exposes exactly nine methods and none returns a salt — so
  "get it straight from Valve's Web API" is dead, and SPEC-0037 was right about
  that much.
- The real route is the **Game Coordinator**: `CMsgGCMatchDetailsRequest` →
  `CMsgGCMatchDetailsResponse`, carrying `replay_salt` and `cluster`, over an
  authenticated Steam session. This is precisely what OpenDota's `retriever`
  does. Go clients exist (`paralin/go-dota2` on `go-steam`) — the same language
  as `services/replay-parser`, whose `go.mod` already pulls protobuf.

**2 — the capacity formula may be understating what a customer costs.**
`captureDrainService.ts:188` → `ingestAccountCohort` (`corpus/ingest.ts:74`) →
`ingestFullHistory` (`services/history.ts:58`), which loops
`for (skip = 0; ; skip += 100)` and stops **only on a short page**. There is no
"already cached" check, so it re-pages the account's ENTIRE ranked history on
every drain run. `weeklyCallsPerAccount()` (`entitlements/capacity.ts:48`)
computes `2·M + f·W` and contains **no paging term at all**. At ~1200 matches
of history that is 12 calls per account per run — +16% at the weekly cadence
SPEC-0037 chose, +114% at a daily one, which would move `MAX_ENTITLED` from 70
to roughly 33. **That number is displayed in the operator console and a
subscription is sold against it.**

## Scope

- In scope: an offline measurement of the real call mix and capacity (Stage
  B0); two vendor caps (A0); a GC client scaffold behind a fair-play gate (A1);
  two GC stages that answer whether the route is _strictly better_ than the
  status quo (A2, A3); a descriptive read of the Steam Web API for discovery
  (B1–B2); a founder-run privacy protocol (B3); and the verdict tables.
- Out of scope: any acquisition loop, any `match_replay_derived` table, any
  drain wiring, any route, any detector. **This probe produces numbers and a
  recommendation.** Adoption edits SPEC-0037; it does not happen here.

## Fair-play check

**Green in substance, Amber in process** — the SPEC-0033 posture exactly.

Everything requested concerns **finished** matches: the GC returns details for
completed games, and the Steam Web API endpoints used return historical match
lists. No game process is read or injected into, no input is automated, no game
file is modified. The payload is **identical** to what the repo already obtains
today via OpenDota; what changes is who holds the Steam session.

Amber applies because of `.claude/rules/fair-play.md`'s catch-all — «new native
modules… or anything touching the game client» — so §A1's gate runs **before
the first login**, on the exact dependency diff, the way SPEC-0033 gated three
times. Amber is escalated, not self-approved: the founder made this call
in-chat on 2026-08-04 after the reviewer's verdict was put to him.

### Permanently out of scope — live-match endpoints

**No code path in this repository** — request handler, CLI, cron, probe, or the
GC client this spec scaffolds — may call
`IDOTA2Match_570/GetTopLiveGame`, `GetTopLiveEventGame`, `GetLiveLeagueGames`,
`GetTopWeekendTourneyGames`, `IDOTA2MatchStats_570/GetRealtimeStats`, or any
GC message in the spectate / watch / realtime / party / lobby families
(`CMsgSpectateFriendGame`, `CMsgWatchGame`,
`CMsgClientToGCFindTopSourceTVGames`, `CMsgDOTARealtimeGameStats*`).

These are **Red** under fair-play Red item 1 regardless of caller, purpose, or
whether the consuming account is internal or a paying user: they exist to
expose in-progress match state, which is the definition of a live edge, and
there is no capture-for-later reading of them — a match that has not ended has
no "later". If a future task needs a "this match is finished" check it must
come from a finished-match feed (STRATZ, OpenDota `/publicMatches`, or the GC
match-details response itself), never from a live-state endpoint.

Enforced by grep-pin, the way `packages/dota-client` is pinned out of
`apps/web`, and by `.claude/hooks/fair-play-guard.sh` — which today catches
only memory APIs and input-automation libraries and would **not** have caught
any of this. That hole is closed in the same wave, independently of this
probe's outcome.

## Behaviour (the contract)

### Stage B0 — call mix and real capacity (0 vendor calls) — runs first

Runs first because it costs nothing and can settle Route B outright. Classifies
every vendor call site into four kinds — the distinction that matters is
**discovery-dual**: `fetchPlayerMatchHistoryRaw` (`services/history.ts:38,64`)
returns ids **and** the tier-1 summary payload that feeds period/progress
analysis, so a Steam id list does not replace it.

Models capacity from real data (`ingest_runs`, `player_match_summaries`,
`playback_capture_attempts`) three independent ways — modelled, historical,
counter-derived — printed side by side and **never averaged**; the counters are
polluted by probe and worktree-local runs (ADR-0012 records that), so they
bound rather than measure.

- **Outputs:** the call-mix table; `MAX_ENTITLED` re-derived WITH the paging
  term at both cadences; and three counterfactuals — (a) Steam discovery,
  (b) short-circuiting the re-paging, (c) both.
- **The pair rule** (`.claude/rules/analysis-quality.md`): every discovery
  figure is printed twice — discovery-only and discovery-including-dual.
  Quoting the dual number alone inflates Route B's case by exactly the amount
  that matters.

### Stage A0 — two vendor caps (0 calls)

`vendorCaps()` in `apps/api/src/env.ts` gains `steamapi` and `steamgc`.
`callBudget.ts` is **not modified** — it is already generic over a vendor
string, and that a third and fourth vendor land with no edit is itself the
answer to ADR-0012's follow-up trigger.

The ADR-0015 datafeed exemption is **not** extended to the Web API. That
exemption states its own two conditions (`valve/client.ts:14-17`): «needs no
key» and «calls here are free». The Steam Web API fails both — it carries a
revocable key bound to an account, and a documented 100,000/day ToU ceiling.
A documented number is exactly what `vendorCaps` exists to hold.

### Stage A1 pre-flight — account facts, researched 2026-08-04

Researched before writing any client, because three of these would have been
discovered as a silent timeout otherwise. Sources are library source and Valve
support pages; where a claim rests on community evidence it says so.

- **Use `paralin/go-steam`, not `Philipp15b/go-steam`.** The names collide and
  the behaviour does not: the original is legacy-protocol and its own issue
  #142 says Steam retired sentry files in 2023. `paralin/go-dota2`'s `go.mod`
  requires `paralin/go-steam`, which implements the modern
  `BeginAuthSessionViaCredentials` / `PollAuthSessionStatus` flow.
- **With Steam Guard off, username+password logs on unattended** — guard type
  `None` returns immediately. But `paralin/go-steam` **does not expose the
  obtained token**, so every start performs a full credential auth. Steam
  rate-limits password logons, so a hello-timeout retry loop becomes a
  login loop: **relogs must be capped with exponential backoff**, and that is a
  design constraint on the client, not an afterthought.
- **Logon sessions are NOT exclusive; the PLAYING slot is.** A GC connection
  requires reporting app 570 as played, and if another session on the same
  account holds that slot, `playingState.blocked` is true and the GC simply
  never answers — indistinguishable on the wire from having no license.
  OpenDota's retriever passes `force`; ours must too.
- **The GC failure mode is a SILENT timeout, never a denial.** No error packet,
  no reason code. So the client must not treat silence as a route verdict —
  A2's oracle exists precisely so that a silence can be attributed.
- **Dota 2 (app 570) is believed to sit in Steam's package 0**, i.e. every
  account already has the license — but this is **community evidence only**
  (SteamDB now blocks scraping). Cost of removing the variable is ~30 seconds:
  press Play once on the alt before the first GC attempt, so a timeout can
  never be ambiguous.
- **A limited account (no $5 spend) can play free-to-play games, but CANNOT
  access the Steam Web API** — Valve lists "Accessing the Steam Web API"
  among limited-account restrictions, and since Dec 2023 creating a key also
  requires a mobile authenticator. This is a **hard blocker for Route B** and
  a non-issue for Route A: a GC salt fetcher never touches
  `api.steampowered.com`. Since Stage B0 already deferred Route B on B-H0b,
  the blocker is moot — but worth recording, because it means the deferral
  also avoided a $5 purchase and an authenticator setup for zero measured
  seats.
- **⚠ The desktop client can turn Steam Guard back ON.** Valve's Steam Guard
  page: it is enabled by default once the email is verified and Steam has been
  restarted twice on that computer. Signing the bot account into the desktop
  client is exactly that condition. **Guard state must be re-checked
  immediately before the first GC run**, not assumed from when the account was
  created.

### Stage A1 — GC scaffold + the fair-play gate (0 calls, 0 logins)

Lands in the existing `services/replay-parser` module. The gate runs **before
the first login**, on the exact dependency diff, and its deliverable is a
grep-pinned allowlist: **exactly one outbound GC message type**,
`k_EMsgGCMatchDetailsRequest`, plus the login handshake. The Steam session
credential lives under `data/steam/`, gitignored **and** added to the `deny`
list in `.claude/settings.json` beside `Read(./data/replays/**)`.

### Stage A1 gate — RUN 2026-08-04, before any login code

Verdict: **Green for the diff, Amber correctly escalated and already decided.**
The dependency diff touches no local game process, no memory, no input, no game
file — `go-dota2`/`go-steam` speak Valve's **network** GC protocol, a different
risk class from the Red items entirely. Two findings changed the work:

1. **A pin on wrapper names alone would have been useless.** The named helpers
   (`SpectateFriendGame`, `SendWatchGame`, `FindTopSourceTVGames`, the lobby /
   party / chat families) are thin conveniences over two generic primitives —
   `(*Dota2).write(messageType uint32, msg proto.Message)` and
   `(*Dota2).MakeRequest(ctx, reqMsgID, req, respMsgID, resp)` — both of which
   take a raw message id and any protobuf. So the pin blocks **three layers**:
   wrapper names, protobuf type names, and the `k_EMsg*` id constants.
2. **The sanctioned symbol is exact and unrenamed:**
   `(*Dota2).RequestMatchDetails(ctx, matchID) (*protocol.CMsgGCMatchDetailsResponse, error)`
   maps 1:1 to the spec's `CMsgGCMatchDetailsRequest`/`Response`. Session
   plumbing (`SetPlaying`, `SayHello`, `k_EMsgGCClientHello`) is allowed
   alongside it; it carries no match state.

Landed: `services/replay-parser/internal/fairplay/allowlist_test.go`, run by
`go test ./...`. It has a **positive half as well as a blocklist** — every
`k_EMsg*` identifier the service names must be on the allowlist — because a
blocklist alone goes stale the day the dependency adds a capability nobody has
heard of yet.

**Mutation checks, all three run:** (a) a file naming `SpectateFriendGame`
fails on the wrapper AND the constant; (b) the same via the hand-rolled
`k_EMsgGC…` constant alone fails; (c) an invented
`k_EMsgGCSomeFutureLiveThing`, on no blocklist anywhere, still fails via the
positive half. That third one is the property worth having.

Also found and fixed: adding the dependency bumped `davecgh/go-spew` without a
matching `go.sum` entry, which **broke the existing parser build** —
`go test ./...` caught it, `go mod tidy` settled it. Recorded because it is the
argument for running the whole suite rather than only the new package.

`go mod tidy` then dropped `go-dota2`/`go-steam` again, correctly: nothing
imports them yet. They land in the same commit as the client that uses them,
with the pin already standing guard — which is the right order.

### Stage A2 — the oracle (2 GC requests)

SPEC-0033's Stage-0 report records a ground truth: match **8925566573** →
salt **1473825276**, cluster **274**, HTTP 200. Requesting that one match
validates login, protobuf decode, cluster resolution and eResult handling at
once — with **no download**, because the salt is checked by identity against a
value already proven to fetch a 200.

### Stage A3 — the decisive hypothesis (6 opendota passive + 6 GC)

Does GC data exist where OpenDota reports `has_gcdata: false`? That is the
question that separates «strictly better» from «merely different»: if the flag
is a property of OpenDota's pipeline rather than of Valve's data, we can mint
salts OpenDota cannot serve at all.

`has_gcdata` is confirmed with a **passive** `GET /api/matches/{id}` — never
`POST /request`, because the probe must not mint a salt through the route it is
trying to replace.

### Stages B1–B2 — what the Steam endpoints actually return (≤30 calls)

Descriptive, in the `probeValveFeed.ts` spirit — the shape is read from the
live feed, not recalled. `GetMatchHistory?account_id=` (page size,
`results_remaining`, `status`, and whether `players[].account_id` is
anonymised); `GetMatchHistoryBySequenceNum` ×2, whose load-bearing question is
**whether any rank proxy exists**; and exactly one `GetMatchDetails` whose only
job is to convert «Valve removed the salt» from an external claim into a
repo-owned measurement.

B2 computes recall against `player_match_summaries` over a range already
banked — **0 STRATZ calls**, because the comparison set is already in Postgres.

Artifact: `packages/dota-client/src/steam/client.ts`, zod-typed at the
boundary, shaped like `valve/client.ts` (`.claude/rules/api.md`: no inline
vendor fetch outside the client).

### Stage B3 — the privacy protocol (0 calls, founder homework)

«Expose Public Match Data» cannot be measured by a session — it needs a real
account toggled by its owner. `docs/protocols/public-match-data.md`, following
the `tower-aggro.md` precedent. **Pre-registered so the result cannot be
over-read:** STRATZ has the same dependency (`stratz/client.ts:240` tells the
user to enable it), so the question is not «does Steam depend on the setting»
but «is Steam's dependency **stricter** than STRATZ's». Only a delta counts.

## Pre-registered hypotheses and go/no-go rules

Fixed here, before any number exists. Every rule has a third branch — **STOP +
Founder queue** — because §Model capacity forbids an improvised threshold, and
this repo has already paid once for a gate decided after the fact (ADR-0016
took a dated exception rather than editing SPEC-0033's rule; this spec must not
need that move).

| id        | hypothesis                                                                         | PASS                                                        | FAIL                                   | STOP          |
| --------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------- | ------------- |
| **A-H1**  | The GC returns a salt for a finished match to an account that was not in it        | A2 returns salt `1473825276` **and** cluster `274`          | any other non-error value              | error/timeout |
| **A-H2**  | GC data exists where OpenDota says `has_gcdata: false` (their pipeline, not Valve) | **≥5/6** return a non-zero salt                             | **≤1/6**                               | **2–4/6**     |
| **A-H5**  | Scope containment                                                                  | exactly one outbound GC message type; no forbidden endpoint | any second type                        | —             |
| **B-H0**  | Discovery is a large enough share of STRATZ spend that replacing it buys seats     | modelled gain **≥ +40%** seats                              | **≤ +10%**                             | +10…+40%      |
| **B-H0b** | Steam discovery beats the FREE in-repo fix                                         | gain(a) ≥ **2×** gain(b)                                    | gain(a) < gain(b) ⇒ do (b)             | between       |
| **B-H1**  | `GetMatchHistory?account_id=` reproduces STRATZ's id set                           | recall **≥95%**                                             | **<90%**                               | 90–95%        |
| **B-H3**  | `GetMatchHistoryBySequenceNum` can serve the bracket-diverse cohorts               | a usable rank proxy exists                                  | none ⇒ OpenDota stays, by construction | —             |

**A2 is a hard stop for everything downstream.** A mismatch would mean salts
are per-request nonces rather than stable values, contradicting SPEC-0033's
«the salt outlives the file» and changing what SPEC-0037 may cache.

**Composite Route A rule:** GO (adopt GC as primary, OpenDota demoted to
fallback) requires A-H1 **and** A-H2 **and** A-H5 to PASS. A-H2 FAIL is the
meaningful negative — if `has_gcdata: false` reflects Valve, the GC buys
nothing OpenDota does not already sell for 2 calls.

**A third outcome is named in advance so it is not misread as failure:** the
route may work and still be operationally _worse_ than 2 OpenDota calls — a
login, a Go process, a credential on disk, a bannable asset. Adoption is then
the founder's call; the probe's product is numbers and a stated default.

**B-H0b is the rule that matters most.** Route B must beat the free
alternative, not beat zero. If the ceiling is really set by re-paging, the
cheapest fix is ~10 lines in `services/history.ts` — no new vendor, no key, no
cap — and a probe that recommends a Steam integration without pricing that
would be selling the expensive half.

## Vendor-call budget

Stated up front, enforced by a probe-local hard cap on top of the daily budget
(the `replayRetentionProbe.ts` `PROBE_CALL_CAP` pattern), and asserted as an
acceptance criterion.

| vendor           | cap    | spent on                                                                                           |
| ---------------- | ------ | -------------------------------------------------------------------------------------------------- |
| `stratz`         | **0**  | nothing — all selection is offline                                                                 |
| `opendota`       | **70** | A3 candidate scan — amended twice on 2026-08-04, both times in the open (see the Stage A3 reports) |
| `steamapi`       | **30** | B1 shape (≤10) + B2 recall (≤20)                                                                   |
| `steamgc`        | **12** | A2 (2) + A3 (6); need is 8                                                                         |
| Valve replay CDN | **0**  | no downloads — A2 checks the salt by identity                                                      |

**The `opendota` arithmetic, since the line has now moved twice** (8 → 30 → 70):
**25** spent across the two A3 attempts; **≤30** for the oldest-first re-scan;
**≤6** per further attempt, which is what the cached sample costs to re-check.
Two such attempts are budgeted — 25 + 30 + 6 + 6 = **67**. Each aborted GC leg
re-pays the scan, and that is the cost `data/a3-candidates.json` exists to make
nearly zero. **There is no cross-day counter for this**: the daily budget and
`A3_SCAN_CAP` enforce a run, the multi-day total is bookkeeping in this table,
and saying so is better than implying an automatic control that does not exist.

## Acceptance criteria (testable)

- [ ] Stage B0 makes **0 vendor calls** (no client is constructed) and prints
      the line saying so.
- [ ] B0 prints `MAX_ENTITLED` re-derived WITH the paging term at both
      cadences, and all three counterfactuals — never a single blended number.
- [ ] Every discovery figure appears twice (discovery-only and
      discovery-including-dual) — the pair rule, grep-checkable in the output.
- [ ] `vendorCaps()` gains both vendors; a test pins that an unknown vendor is
      **refused**, not treated as unlimited.
- [ ] The fair-play gate ran BEFORE the first GC login, recorded in the report
      with the dependency diff it saw.
- [ ] `grep -rn` finds no occurrence of any forbidden live endpoint in `apps/`,
      `packages/`, or `services/`; and exactly one outbound GC message type.
- [ ] `data/steam/` is gitignored AND in the `deny` list.
- [ ] Each stage's report section is appended to this spec with its numbers,
      and every threshold above is applied as written.
- [ ] Total vendor spend is within the budget table; the probe refuses to
      exceed it rather than warning — **with one disclosed exception**: what
      the code refuses at is the per-run `A3_SCAN_CAP`, the per-vendor daily
      cap, and the up-front `steamgc` batch check. The `opendota` line's
      cross-day total across attempts is bookkeeping in the budget table
      above, enforced by nobody. Written down rather than quietly relaxed,
      because an AC that claims an enforcement the code does not perform is
      worse than no AC.
- [ ] Coaching-rate unchanged — this spec touches no analysis code.

## Data & dependencies

Existing: `apps/api/src/budget/callBudget.ts` (unmodified — already generic),
`apps/api/src/env.ts` `vendorCaps()`, `apps/api/src/entitlements/capacity.ts`,
`apps/api/src/services/history.ts`, `services/replay-parser` (Go). New:
`packages/dota-client/src/steam/client.ts`, three probe scripts, the GC
scaffold, `docs/protocols/public-match-data.md`. **No DB migration in any
stage** — this keeps the probe off the wave's migration slot.

## Deferred — deliberately, and the consequence named

**Stage A4** (age matrix + download verification) and **Stage A5** (three-day
sufficiency measurement) are OUT, by founder decision 2026-08-04.

The honest consequence: we will learn neither the real request ceiling nor,
directly, that a minted salt downloads a file. The first is deliberate —
**a probe that finds the ceiling has spent the account**, and the 100/day and
500/day/IP figures stay recorded as _folklore, knowingly untested, with the
reason_. This is the one place this repo's measure-everything instinct must
yield, because the cost of the measurement is the asset itself. The second is
covered by A2 through identity: if the GC returns the same salt already proven
to fetch a 200, validity is established without a download.

Both stages stay written here for the day Route A is adopted.

## Probe report — Stage B0 (2026-08-04)

Run: `pnpm --filter @dotacoach/api probe:call-mix`
(`apps/api/src/scripts/callMixProbe.ts`). **0 vendor calls** — no client is
constructed. Population: 1 account with cached history (**1606** ranked
matches), 145 playback rows, 2427 cached matches, **0 entitlement rows**.

### The capacity defect is real, and larger than the estimate that prompted it

`ingestFullHistory` walks **17 pages** for this history (1606 ÷ 100), every
drain run, because the loop exits only on a short page.

| cadence                     | pages/wk | C shipped | C real  | overrun   | seats | seats lost |
| --------------------------- | -------- | --------- | ------- | --------- | ----- | ---------- |
| weekly (SPEC-0037 ⚠ Q1)     | 17       | 74        | **91**  | **+23%**  | 57    | **13**     |
| daily (`CAPTURE_SCHEDULER`) | 119      | 74        | **193** | **+161%** | 27    | **43**     |

The pre-probe estimate was +16% / +114% against an assumed 1200-match history;
the real history is 1606, so the defect is bigger than the guess. `MAX_ENTITLED`
as shipped reads **70**; the true figure is **57 weekly** and **27 daily**.

**Not yet harmful, and the reason is luck, not design:** there are **0
entitlement rows**, so nothing has been oversold. The defect would bite on the
first grant — and grant-time refusal is precisely the mechanism SPEC-0036 built
to prevent overselling, quoting a number this measurement shows to be wrong.

### B-H0b: Route B loses to the free fix — decisively

| cadence | shipped | (a) Steam discovery | (b) stop re-paging | (c) both |
| ------- | ------- | ------------------- | ------------------ | -------- |
| weekly  | 57      | **70**              | **70**             | 70       |
| daily   | 27      | **64**              | **64**             | 64       |

The rule fixed before the measurement: _gain(a) ≥ 2 × gain(b)_ to justify Route
B. Measured gain(a) = gain(b). **B-H0b FAILS ⇒ do (b), defer Route B.**

**(a) equals (b) by MODEL, not by measurement** — printed as such by the tool
so it can be argued with. Steam would supply ids cheaply, but the tier-1
summary payload is discovery-**dual** and Steam does not carry it, so STRATZ is
still called for every new match. Short-circuiting the loop reaches the same
place, because the summaries the re-paging re-fetches are **already in
`player_match_summaries`**. Steam's remaining margin is at most one page per
run — against a new vendor, a new key and a new cap.

### B-H0: discovery share

Reported twice, per the pair rule, because for subscribers STRATZ discovery is
**never pure** — `fetchPlayerMatchHistoryRaw` returns ids and the tier-1
payload in one call:

- discovery-**only** share of a subscriber's weekly cost: **0.0%**, by
  construction.
- discovery-**including-dual**: **18.7%** of 91 calls weekly, **61.7%** of 193
  daily.

Against B-H0's pre-registered bands (PASS ≥ +40% seats, FAIL ≤ +10%), the seat
gain from replacing discovery is +23% weekly / +137% daily — but every point of
it is reachable by (b) for free, which is what B-H0b was written to catch.

### Corroboration, and its limits

- **Historical estimate: unavailable.** `ingest_runs` holds no completed rows,
  so the second of the three estimates could not be computed. Reported as
  missing, not silently dropped.
- **Counters (7 days): stratz 3349, opendota 11.** These BOUND rather than
  measure — polluted by probe runs, dev runs and worktree-local databases
  (ADR-0012 records that), and they are not per-account.
- **The formula's own inputs, checked against reality:** `W = 150` assumed
  against 145 playback rows — close. `f = 0.25` assumed, but
  `playback_capture_attempts` holds **0 rows**, so the empty-retry term is
  entirely untested in practice. It is a third of the shipped `C` and nothing
  has yet exercised it.
- **Population is n = 1.** Every per-account number here is the founder's own
  account. A subscriber with a 200-match history costs 2 pages, not 17. The
  defect's SHAPE is structural; its SIZE is history-dependent, and the table
  above is the worst case among accounts we hold.

### The fix, landed after the measurement — and the gap it opened

`ingestFullHistory` now stops at the first fully-cached page. Steady state
drops from 17 pages per run to 1, so `MAX_ENTITLED` returns to **70 weekly /
64 daily** — the (b) column, which the tool now labels **SHIPPED NOW** so a
later run cannot read the pre-fix row as current.

**Writing the test found a defect in the fix, and the honest outcome was to
pin the limitation rather than claim it away.** The first version's TSDoc said
an interrupted run would "self-heal" because a page with one unknown id keeps
the walk going. That is false: a run that dies after page 0 leaves exactly the
newest page cached, which at page 0 is indistinguishable from a complete
history — so the fast path stops and the hole underneath survives. The old
brute-force walk healed it by accident, at 17 calls per run forever.

The repair is explicit: `full: true`, wired to `pnpm corpus:ingest -- --account
<id> --full`, documented in RUNBOOK §1. An operator action is a better price
for a rare hole than a permanent background sweep nobody knew they were paying
for — and the gap is now pinned by a test named for it, not a comment nobody
re-reads.

**Mutation check:** delete the fully-cached break in
`services/history.ts::ingestFullHistory` ⇒
`ingest.test.ts › "re-running stops at the first fully cached page…"` **and**
`› "does NOT heal a hole left by a run that died mid-history…"` both go red.
Verified by running it.

### What Stage B0 settles, and what it does not

Settled: the paging term exists, its size is measured, and the free fix
captures the entire available gain. Not settled: anything about the GC route —
Stages A2/A3 are untouched by this and still answer whether we can mint our own
salts. Route B is deferred, not refuted: if a future feature needs id discovery
WITHOUT the tier-1 payload, its case reopens on different arithmetic.

## Probe report — Stage A2, the oracle (2026-08-04)

Run: `pnpm --filter @dotacoach/api probe:gc-salt -- --stage a2`. **1 GC call**,
12.6 s wall clock, no download.

|         | expected (SPEC-0033) | our own GC       |
| ------- | -------------------- | ---------------- |
| match   | 8925566573           | 8925566573       |
| salt    | 1473825276           | **1473825276** ✓ |
| cluster | 274                  | **274** ✓        |

**A-H1 PASS.** Byte-identical to the salt OpenDota's queue produced. One
comparison validates login, handshake, protobuf decode, cluster resolution and
eResult handling at once — and validates the salt itself without a download,
because SPEC-0033 already proved this exact value fetches HTTP 200.

It also answered two questions the pre-flight could not: the account **has the
Dota 2 license** and the **playing slot was free** — a GC that answers has
already cleared both. So skipping the 60 GB install cost nothing, and that is
now measured rather than hoped.

## Probe report — Stage A3, first attempt: METHOD ERROR (2026-08-04)

**The run is void, and the reason belongs in the record.** The rule was
pre-registered as **≥5 of 6**, over a sample of six matches carrying
`has_gcdata: false`. The script instead took six ARBITRARY corpus matches,
filtered to the two that happened to carry the flag, and graded **2/2** against
a band written for six — **silently swapping the denominator after seeing the
data**. That is precisely the defect pre-registration exists to prevent, and it
was the probe's own code that committed it.

What the void run did show, kept as an observation and not as a verdict:

| match      | OpenDota `has_gcdata` | our GC                      |
| ---------- | --------------------- | --------------------------- |
| 8926051339 | false                 | salt 408321535, cluster 274 |
| 8925928693 | false                 | salt 781047724, cluster 274 |

Directionally strong — if the flag described Valve's data we would expect 0/2 —
but n=2 cannot meaningfully touch bands of 5/6 and 1/6: the only reachable
outcomes are 2/2 (PASS), 1/2 (STOP) and 0/2 (below FAIL). The sample is too
small for the rule to function, so the rule was not run.

**Fixed by changing the sampling, not the rule.** `scanForCandidates` now scans
until **six** matches report `has_gcdata: false`, grading is against the
pre-registered denominator of 6 rather than however many answers return, and a
short sample prints **INCONCLUSIVE** instead of being graded.

**Budget amended in the open:** the `opendota` line rises from **8 to 30**. The
first run measured the hit rate at 2/6, so finding six candidates needs roughly
three times as many passive checks. Amended with the number that forced it,
rather than quietly overrun — the calls are free-tier `GET`s well inside
OpenDota's 3000/day, and `steamgc` is untouched at 6 of 12.

## Probe report — Stage A3, second attempt: NO GC SESSION (2026-08-04)

Run: `pnpm --filter @dotacoach/api probe:gc-salt -- --stage a3`. **19 opendota
calls, 0 gradeable GC answers.** No verdict on A-H2 — and the reason is on our
side of the wire, not on Valve's.

**The sampling fix worked.** The re-designed scan read 19 matches and found
**6** reporting `has_gcdata:false` — exactly the sample the pre-registered bands
were written for, produced by the design rather than by whatever came back.

Then the GC never welcomed us and the run died on a timeout, ~20 minutes after
Stage A2 had succeeded on the same account. The tool called that «ambiguous by
construction», which was true and did not have to be:

- Steam announces the one cause a client CAN observe. The **playing slot is
  exclusive per account**, and `CMsgClientPlayingSessionState` carries
  `playing_blocked`. Unread, «another session of my own account holds the slot»,
  «no license» and «the GC is down» are one silence. The client now names the
  first of those, and the timeout message states explicitly that Steam did NOT
  report a block — which rules a suspect out instead of leaving three standing.
- It also sends `ClientKickPlayingSession` before claiming the slot. Steam holds
  a session's playing state for a while after it drops, so a run started soon
  after another can find its own ghost sitting there. This is what
  node-steam-user's `gamesPlayed(force)` does and it only ever kicks another
  session of this same account. A Steam-layer session message, not a GC
  application message, so the A1 allowlist pin is unaffected — and it was re-run
  to confirm rather than reasoned about.

### The budget bug this failure exposed, and why the counter was left wrong

The probe charged all six `steamgc` calls **before** the session opened. When
the session never opened it had burned six against zero requests. Charging up
front felt like the conservative choice and was the opposite: what this cap
protects is not a quota but a **bannable account**, so a counter that overstates
is as useless as one that understates — both make the next decision on a false
number. It now checks the whole batch against the cap before starting, refusing
outright rather than running a partial sample that cannot be graded, and charges
per answer that came back.

**The counter was left wrong on purpose.** It reads 9 of 12 for 2026-08-04 and
six of those are phantom; three real requests have been made. Adjusting a spend
counter so today's re-run fits is exactly the shape of self-serving correction
this repo bans elsewhere. It resets at midnight UTC, and A3 waits for that
(founder decision, 2026-08-04) rather than for a raised cap.

### A defect in WHICH matches get graded, found while preparing the re-run

`selectA3Candidates`'s TSDoc has described the population as **oldest-first**
since the first A3 commit — «older matches make the answer stronger… a fact
about Valve's retention, not ours» — while the query has ordered
`desc(matches.matchId)`, newest-first, in all three commits. Verified against
each of `8678647`, `3c35d47`, `4501ba0`.

The divergence **predates any data**, so correcting the code to `asc` is fixing
a bug, not moving a goalpost after seeing a number. It also aligns the sample
with SPEC-0037's drain order — oldest first, because those are the ones about to
502 — so the graded matches now belong to the population the service will really
acquire, and the test is the stricter of the two.

**Consequence, stated so it is not glossed:** the void run's two observations
(8926051339, 8925928693) were drawn newest-first and **do not carry into the new
sample**. They remain an observation, never a partial result.

**Second consequence, honestly:** the hit rate for oldest-first is unknown —
newest-first measured 6/19. If the 30-match scan cap yields fewer than six, the
run prints INCONCLUSIVE and the answer is to widen the scan or the corpus, never
to grade what came back.

### The sample is now kept, because a thrown-away scan is the expensive half

This attempt paid 19 passive checks and lost them to a failure that had nothing
to do with the sample. The scan result is now written to
`data/a3-candidates.json` (committed — which six matches were graded is
evidence, not scratch) and a later attempt **re-checks** those six instead of
scanning again: ≤6 calls instead of ≤30. Re-checked rather than trusted, because
`has_gcdata` can flip false→true if anyone asks OpenDota to parse that match.

If a member has flipped — or if OpenDota simply would not answer for one, which
is reported as **unreadable** and never as a flipped flag, because a failed
request is not evidence about a match — the run **stops** and asks for
`--rescan`. Topping the sample up mid-flight would replace members after seeing
part of the answer, which is the same denominator swap this stage was already
void for once.

### Where A3 stands

The scan is designed correctly and now costs almost nothing to repeat; the GC
leg has never returned an A3 answer. One run on a fresh UTC day settles it:
`opendota` ≤30 for the oldest-first scan, `steamgc` exactly 6, graded against
the pre-registered denominator of 6.

## Probe report — Stage A3, third attempt: THE HANDSHAKE WAS A RACE (2026-08-05)

Two aborted runs, two different causes, **0 gradeable GC answers** and **0
`steamgc` calls charged** (counter untouched at 0/12). Neither is a verdict on
the route; one was not even our code.

**First run — the OS refused to start the binary.** `spawn UNKNOWN`, errno
-4094, with a Windows Smart App Control dialog. The cause was the rebuild
itself: SAC evaluates an unknown executable on its first execution, and
`go build` had rewritten the file minutes earlier. The binary it replaced had
been executed successfully several times, which is why nothing had blocked
before. Reproducing the spawn afterwards — same path, same `child_process.spawn`
the probe uses — started the process normally, so the block was first-run only.
Two operational rules follow, and they cost nothing:

- **Do not rebuild `bin/salt.exe` unless `cmd/salt/main.go` changed.** The
  advice that prompted this rebuild called it free; it was not.
- **After any rebuild, warm the binary once**: `echo '{}' | ./bin/salt.exe`.
  It rejects the empty request immediately — no login, no network, no vendor
  call — and that is enough for SAC to evaluate it outside an operator run.

**Second run — the GC never welcomed us, and this time the cause was ours.**
The diagnosis added after the second attempt did exactly its job: it reported
that Steam had **not** flagged the playing slot, ruling that suspect out by
observation. What it could not see was the defect one line above it.

`SayHello()` in go-dota2 writes **one** `CMsgClientHello` and the library never
re-sends it. `main.go` called it in the same instant as `SetPlaying(true)` —
whose Steam-side registration is asynchronous — and then waited 45 s. The GC
does not open a session until Steam has finished registering the account as
playing Dota 2, and a hello that arrives before that is dropped **in silence**.
So the handshake was a race: won twice (Stage A2, A3's first attempt), lost
twice, which is precisely what intermittency of that shape means. Reading it as
"the GC is throttling us" would have been a story told about our own bug.

The fix re-offers the hello every 5 s until welcomed, inside the existing 45 s
window — at most ten. It is handshake traffic, `CMsgClientHello`, **not**
`CMsgGCMatchDetailsRequest`: it costs nothing against the 12/day cap, which
counts match answers. The A1 allowlist already names `k_EMsgGCClientHello` and
`SayHello` as "session handshake, carries no match state", and `go test ./...`
was re-run to confirm the pin rather than reasoned about.

**The shape worth naming, because it will recur.** The second attempt's fix
removed a readiness loop that polled `RequestMatchDetails` — correct, those are
real requests and would have burned the daily cap on the handshake alone. But it
removed the _retry_ along with the _wrong thing being retried_, leaving a
one-shot handshake nobody had chosen. A correct removal can take a necessary
thing with it, and the failure it causes looks like the remote service's fault.

The timeout message now states both exclusions — slot not blocked, handshake
re-offered — so the next silence, if there is one, points somewhere new.

### Where A3 stands after the third attempt

Unchanged in substance: the scan is designed correctly, its sample of six is
committed (`ec71fde`) **before** any answer exists, and the GC leg has still
never returned an A3 answer. Today cost 6 passive `opendota` reads to re-verify
that sample. One run settles it — `opendota` 6, `steamgc` exactly 6, graded
against the pre-registered denominator of 6.

That run followed immediately, on the same day, once the handshake was fixed.
Its verdict is the next section.

## Probe report — Stage A3: PASS, 6/6 (2026-08-05)

**A-H2 PASSES at the top of its band.** All six matches that OpenDota reports
as `has_gcdata: false` returned a non-zero replay salt from the Game
Coordinator, first ask, one session.

| match      | OpenDota `has_gcdata` | GC salt | cluster |
| ---------- | --------------------- | ------- | ------- |
| 8833629579 | `false`               | minted  | 272     |
| 8836089364 | `false`               | minted  | 272     |
| 8837251553 | `false`               | minted  | 193     |
| 8838569893 | `false`               | minted  | 193     |
| 8838625092 | `false`               | minted  | 272     |
| 8839765007 | `false`               | minted  | 271     |

Six distinct non-zero salts across three clusters. **One is recorded in full as
a second oracle, the way SPEC-0033 recorded the first** — match `8833629579` →
salt `132775143`, cluster `272` — so a future session can re-mint and compare
without re-running the whole stage. The other five are deliberately not
committed: a salt is a capability, not a measurement. It is the key that
downloads someone's replay, these are the founder's own matches, and OpenDota
demonstrably cannot serve them, so writing all six into a file would publish
access that does not otherwise exist. One is enough to reproduce the route;
six would only publish more.

**What this settles.** `has_gcdata` is a property of **OpenDota's pipeline**,
not of Valve's data. Their flag means "our retriever has not banked this
match", not "Valve has no replay". The GC therefore mints salts OpenDota
cannot serve **at all** — not faster, not cheaper: at all. That is the
difference between «strictly better» and «merely different», and it is the
question this stage existed to answer.

Cost of the run: `opendota` **6** (passive re-verification of the committed
sample, no `POST /request`), `steamgc` **6** of 12. No download, no CDN traffic
— the stage proves salt availability, and SPEC-0033 already proved a GC-shaped
salt fetches HTTP 200.

### Composite Route A rule: GO on the technical question

| id       | hypothesis                                   | result                                                                |
| -------- | -------------------------------------------- | --------------------------------------------------------------------- |
| **A-H1** | GC returns a salt for a match we were not in | **PASS** — A2 matched salt `1473825276` + cluster `274` byte-for-byte |
| **A-H2** | GC data exists where OpenDota says `false`   | **PASS 6/6**, band was ≥5/6                                           |
| **A-H5** | Scope containment                            | **PASS** — one outbound application message type, pinned by `go test` |

All three PASS, so the pre-registered composite rule reads **GO**.

**But the rule is not the whole decision, and the spec said so in advance.**
The third outcome named before any number existed: the route may work and still
be operationally worse than 2 OpenDota calls — a login, a Go process, a
credential that exists only in RAM, and above all a **bannable Steam account**
rather than a quota. Nothing measured here changes that; A3 measured
capability, not cost.

**Stated default, which is the probe's product:** adopt the GC as the salt
source **for matches OpenDota cannot serve**, and keep `POST /api/request/{id}`
as the primary for matches it can. That is not a compromise for its own sake —
it follows from what was measured. OpenDota costs 2 calls and no account risk
where it works; the GC is the only thing that works where it does not. Making
the GC primary everywhere would spend the bannable asset on matches that did
not need it.

Adoption of that default is the founder's call and is queued, not assumed.

### What the three failed attempts bought

Worth stating because the cost was four runs for one answer: the failures were
not noise, they were the stage refusing to grade on bad footing. A swapped
denominator (method), a one-shot handshake (ours), and an OS reputation check
(the machine's) each produced no verdict rather than a cheap one. The sample
that finally got graded was fixed in git before the answer existed, and the
answer came back 6/6 on the first honest attempt.

## Non-goals / future

No acquisition loop, no derived-output table, no drain wiring, no detector —
all of that is SPEC-0037's, and it resumes the moment this probe reports.
Multi-account GC pools (OpenDota's design) — not needed at operator scale and
not designed here, but **recorded as a named scaling option with a trigger**
(founder, 2026-08-05) rather than dismissed: see `docs/BACKLOG.md` P2. The
reason it is not designed here is that this probe measured capability, not
throughput, and deliberately never measured the account's ceiling. Replacing OpenDota for public-cohort discovery — fenced by
B-H3: if no rank proxy exists, `/publicMatches` stays by construction, and a
future session must not read this probe as licence to drop it.
