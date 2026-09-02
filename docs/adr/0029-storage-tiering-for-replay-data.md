# 0029. Storage tiering for replay data: the stream is the unit, the `.dem` is the axis

- **Status:** accepted; **D5 superseded in part by ADR-0030** (2026-09-03 —
  the entity artifact's NAME half stays in git, its VALUE half moves to
  `data/inventory/`; D1–D4 and D6 stand)
- **Date:** 2026-09-02
- **Deciders:** founder
- **Supersedes:** nothing. This ADR **EXTENDS ADR-0026**, it does not reverse
  it. ADR-0026 decided the REPRESENTATION and the GRANULARITY of the derived
  payload (per-stream jsonb columns, a re-encoded item-possession stream, a
  stream manifest); it deliberately did not ask how long any of it is kept.
  This ADR answers only that second question — RETENTION per stream — and it
  can only be asked because 0026's per-stream columns made "one stream" an
  addressable thing. None of ADR-0026's three revisit triggers fired; a
  different question arrived. Both decisions stand together.
- **Related:** ADR-0006 (store-once immutable jsonb — unchanged: a finished
  match's payload is still fetched once and never re-fetched; this ADR governs
  what happens to it AFTER that, which 0006 does not speak to), ADR-0013
  (the <57-day window, backfill impossible — the reason raw streams have any
  option value at all), ADR-0016 (the measured retention window, which this
  ADR gives a second meaning it did not have), ADR-0020 (episodes are the
  report's centre — why the fact table is the floor), ADR-0025 (the
  three-column read model — the discipline this ADR's numbers follow),
  `docs/specs/0085-derived-replay-storage.md` and
  `docs/specs/0086-the-read-floor.md` (the stream decomposition being tiered),
  `docs/EVENT-SOURCES.md` (the consumer inventory this ADR's axis reads).

## Context

**Every number in this section was measured 2026-09-02 at 0 vendor calls, and
none of it self-updates.** Where an earlier measurement exists it is printed
beside, because the trajectory is part of the argument.

### The size

`match_replay_derived` is **2,789 MB of a 2,912 MB database — 95.8%**. The
trajectory across four days: **2,022 MB (2026-08-30) → 2,435 MB (2026-08-31)
→ 2,789 MB (2026-09-02)**. One row banked by the current parser version
(`2026-09-01.message-layer`, 31 rows) costs **8,034 kB**:

| stream (column)          | kB/match | share |
| ------------------------ | -------: | ----: |
| `item_states`            |    3,191 | 39.7% |
| `modifiers`              |    1,764 | 22.0% |
| `damage`                 |    1,564 | 19.5% |
| `positions`              |      454 |  5.7% |
| `resource_samples`       |      334 |  4.2% |
| `heal`                   |      267 |  3.3% |
| `owned_unit_samples`     |      183 |  2.3% |
| `ability_cast`           |       78 |  1.0% |
| `creep_deaths`           |       51 |  0.6% |
| `item_state_descriptors` |       37 |  0.5% |
| the other 19 columns     |     ~165 |  2.1% |

### The disk

`DOTACOACH_DATA_BUDGET_GB` = 20, of which **8.85 GB is used: postgres
2.84 GB, `backups/` 4.4 GB, `data/` 1.7 GB**. The founder's machine has
**59 GB free of 206 GB** on the volume holding all three.

**A `.dem` costs ~56 MB against the 8,034 kB derived row it produces — 7.0×.**
Since D-05 (2026-09-02) a successful parse PRESERVES its replay by default, so
`data/` is now the fastest-growing consumer of the three, not the smallest.

### The consumer ladder — measured, not assumed

`docs/EVENT-SOURCES.md` already sorts streams by whether anything reads them.
Read against the code on 2026-09-02, that sort has **three** levels, not two,
and the middle one is where the bytes are:

1. **Read by a shipped rule.** The knowledge base holds **18 shipped rules**
   and between them they use **four** condition knobs: `minEnemiesSameRegion`
   (15 rules), `maxAlliesSameRegion` (8), `minUnionDisabledSeconds` (5),
   `mapHalf` (5). Those four reach exactly **two** streams — `positions`
   (5.7%) and `modifiers` (22.0%). A third, `damage`, is structurally required
   one level below: `computeMatchEpisodes` derives the burst window and the
   roster from it, so without `damage` there is no episode for a rule to
   attach to at all.
2. **Turned into an episode factor, read by no rule.** `item_states` →
   `availability` (`minItemsOnCooldown`); `resource_samples` → `resources`
   (`minHealthFraction`). Both knobs exist in `EpisodeRuleConditions`; **zero
   of the 18 shipped rules use either**, and the two factors are present on
   **16 of the 1,134 matches carrying episode facts (1.4%)**.
3. **Banked with a written question and no consumer at all**, pinned by
   `resourceSampleHasNoConsumer.test.ts` — **14 streams**, which is a gate, not
   an opinion: the pin is on imports and source substrings, so a stream cannot
   acquire a consumer without the pin failing first.

### Three corrections this ADR is obliged to state

**1. The 78:1 ratio is now 107:1, and it never meant "keep 26 MB, drop the
rest".** `match_episode_facts` is **26 MB over 1,134 rows** against 2,789 MB
of derived streams. But the facts are not independent: `episodeFacts.ts`
computes them from `damage`, `modifiers`, `item_states`, `item_purchases`,
`item_uses`, `gold_lost_steps`, `resource_samples`, `hero_deaths` and
`positions` — very nearly the whole payload. The ratio measures **what a
recompute would need**, not what may be discarded. The ratio also grows on its
own, because the numerator grows with acquisition and the denominator does not;
quoting it as a static "78:1" would already be wrong two days later.

**2. The premise behind "do not drop `item_states`" is not what the numbers
show.** The reasoning was: `episodeFacts.ts` reads it, and `episode-rule` is
the only teaching source that moved the product floor (18 of 18 shipped rules).
Both halves are true and they do not connect. `episodeFacts.ts` does read
`item_states` — into the `availability` factor, which **no shipped rule
reads**, on **1.4%** of fact-carrying matches. The floor was moved by rules
standing on `positions` and `modifiers`. What `item_states` actually holds is
OPTION VALUE, and real option value: `.claude/rules/analysis-quality.md`
§ Deductive lane point 3 requires a feasibility control — "he owned it and it
was off cooldown" — and `item_states` is the only stream that can referee it.
That is a reason to keep it RESTORABLE. It is not a reason to call it hot.

**3. The entity artifact does not "regenerate with one command".** It
**accumulates**: `entityAccumulatedFromArtifact` reads the previous file and
merges into it, "keyed by game build, **never erasing**". Re-rendering from
scratch would keep only what the ~30 `.dem` files currently on disk show and
would permanently lose every observation contributed by a replay that has since
expired. `docs/generated/replay-inventory-entities.json` is therefore a
**third unrecoverable asset**, not the most disposable one — and git is the
only replication this repository actually has for it.

### The event that forced this ADR, stated more precisely than it was reported

The 2026-09-02 preservation pass stopped at **14 of 113 approved in-window
matches**. The reported cause was `ENTITY_ARTIFACT_BYTE_BOUND` (60 MB) refusing
at 82.4%. The mechanism is narrower and worse:

- A census failure during a parse has been **non-fatal since 01.4-07**:
  `replayParse.ts` wraps the observer in its own try/catch and logs
  `census observer failed, derived row banked anyway`. That guard was installed
  precisely because the then-6 MB bound had discarded two fully-downloaded,
  fully-parsed replays.
- `preserve-plan.ts` then added a **pre-flight refusal of the whole pass** at
  80% artifact headroom. It reinstated, at pass granularity, the blocking
  behaviour the per-replay guard had removed — and it is what actually stopped
  the 99 remaining matches.

So the most regenerable-looking artifact blocked the least recoverable
acquisition **through a gate stricter than the failure it protects against**,
while the disk it was competing for sat at 8.85 of 20 GB. The artifact's
multiplier is not `backups/`'s ×2.1 either: it is every clone of the repository,
plus every historical version in the pack, forever.

> ⚠️ **The sentence above was written un-measured, and the measurement that
> followed cut it down — corrected in place 2026-09-02, the same day, in the
> ADR-0013 style rather than by silent rewrite.** The direction holds (git
> keeps every version and a clone fetches all of them) but the MAGNITUDE was
> overstated. Measured: the artifact's six committed versions occupy
> **3,338,903 bytes — 3.34 MB — of a 21 MB `.git` across 1,288 commits**.
> Two reasons, both structural: this JSON compresses **21.5×** (the current
> 51,825,260-byte blob is 2,411,595 bytes stored), and git stores similar
> versions as deltas — the three near-identical 6.2 MB versions cost 191, 205
> and 2,339 BYTES each. The expensive half is the WORKING COPY, not the
> history: 49 MB materialised on every checkout and read whole into memory by
> every tool that opens it. **D5 is unchanged and this makes it safer, not
> weaker** — keeping the artifact in git turns out to cost less than assumed.
> What changes is D5.3's rationale: the 250 MB bound is not protecting the
> repository from bloat, it is protecting the READERS. The audit script parses
> this file whole, in a repo that has twice had a backend killed by signal 9
> on an oversized payload.

### The tension, both directions

Raw streams are kept so a NEW detector can re-derive them from OLD matches.
That is only valuable because a replay outside its <57-day window can never be
re-requested (ADR-0013): **dropping raw streams means permanently declining to
ask new questions of games already played.** The other side is equally real:
at ~10 games/week/account the Postgres side alone projects **≈4.2 GB/year per
account** before the backup multiplier, and preserve-by-default adds
**≈29 GB/year per account** on disk. Neither cost is theoretical and neither
side gets to be the only one named.

### The limit of what tiering can reach

Of 1,178 rows, **143 carry per-stream columns** (112 at
`2026-08-29.stream-column-mapping`, 31 at `2026-09-01.message-layer`) and
**1,035 carry only the legacy `raw` blob — 1,143 MB, 41.0% of the table**.
Those 1,035 have no per-stream column to tier and no `.dem` inside the window,
so **per-stream tiering is a forward-only instrument**. It cannot touch 41% of
today's table. This is the same argument ADR-0026 made about sixteen rows: the
decision is cheap now and gets permanently more expensive with every wave.

## Decision

### D1 — The unit of tiering is the STREAM, and the axis is the CONSUMER

Not the match, and never the match's AGE. Age stopped being a proxy for
anything the day D-05 shipped: a demoted stream on a match whose `.dem` is on
disk is restorable for free, and a demoted stream on a match whose `.dem` is
gone is not, regardless of how old either match is.

Two retention classes, assigned per stream from the measured ladder above:

- **RESIDENT** — read by a shipped rule, or structurally required to build an
  episode, or too small to be worth a decision. Never demoted, at any age,
  `.dem` or no `.dem`. Today: `match_episode_facts` in full, plus `positions`,
  `modifiers`, `damage`, `creep_deaths`, `hero_deaths`, `item_purchases`,
  `item_uses`, `gold_lost_steps`, `player_ranks`, `owned_units`,
  `match_metadata_players`, `stream_manifest`, `parser_version`.
  **4,090 kB — 50.9% of the row.**
- **COLD** — every stream the `resourceSampleHasNoConsumer.test.ts` pin covers
  (14 today), plus `item_state_descriptors`, which follows `item_states`
  because the static half describes nothing once the volatile half is gone.
  **3,944 kB — 49.1% of the row**, of which `item_states` alone is 3,191 kB.
  Per the founder's 2026-09-02 ruling, `item_states` sits in this class and is
  the FIRST stream a demotion pass touches.

**A column with no assigned class is RESIDENT.** The default fails safe, and
the classification is owed rather than guessed. Two columns are unclassified
today and are named here so nobody has to infer them: `owned_unit_samples`
(183 kB, 2.3% — `docs/EVENT-SOURCES.md` says its second route to a consumer is
closed, but it is not in the pin) and the legacy `raw` blob on the 1,035
frozen rows.

**A stream the ROADMAP names as the subject of a phase that has not run is
RESIDENT for the duration of that phase, whatever the pin says.** This is not
hypothetical: `heal` and `player_stats` are pinned COLD today and are the
subject of Phase 1.9, which entered planning 2026-09-01. A tier that had
existed a week earlier would have demoted the exact input the current phase
exists to read.

### D2 — Demotion is allowed only while the `.dem` is on disk

A demotion writes `null` to the column and records the state in
`stream_manifest`. `StreamState` becomes
`"unattempted" | "empty" | "present" | "demoted"` — a fourth member, not a
convention, because without it every coverage pair ADR-0026 mandated would read
a demoted stream as never banked, and the D-22 pairs would start lying the day
tiering ships.

The rule that makes demotion safe: **a stream is demotable only on a match
whose `.dem` is on disk.** `pnpm replay:reparse-local` then restores it at 0
vendor calls and 0 transfer. When the file is gone, the row FREEZES in whatever
state it is in — it can no longer be demoted, because it could no longer be
restored. Space cannot be reclaimed by destroying something unrecoverable; that
pressure has to be answered by the budget or by the `.dem` policy, never
silently by the data.

### D3 — The `.dem` tier gets its own retention rule, and it is the expensive one

At ~56 MB against an 8,034 kB row, preserved replays are 7.0× the Postgres cost
they enable, and at ~10 games/week/account they consume a 24 GB allowance in
under a year for ONE account. This tier's rule cannot be deferred.

- A preserved `.dem` is kept while any COLD stream of its match is demoted — it
  is that stream's only restore path.
- When `data/` reaches its sub-budget, the oldest preserved replay is deleted
  **only after its COLD streams are restored into Postgres first**. The trade
  is explicit and priced: **56 MB of disk released for 3,944 kB of Postgres
  taken**, and what is lost is not any question the current parser can answer,
  but only questions requiring streams the schema does not yet have.
- Nothing about this runs automatically. Demotion, restoration and deletion are
  operator commands, for the same reason `replay:acquire` is: past the window,
  a mistake is permanent.

### D4 — The budget becomes three named sub-budgets, total 40 GB

`DOTACOACH_DATA_BUDGET_GB` = 20 was a single number over three consumers with
completely different recoverability, and on 2026-09-02 it produced exactly the
failure that shape invites: `backups/` — the **most** recoverable consumer, and
one the backlog already records as spending 3.5 GB on near-duplicates of a
single afternoon — held 4.4 of the 8.85 GB used, while the pass being squeezed
was the irreplaceable one.

**`data/` 24 GB, postgres 10 GB, `backups/` 6 GB.** Each is refused
independently; no consumer can spend another's allowance. Measured against
today: `data/` 1.7 (7%), postgres 2.84 (28%), `backups/` 4.4 (73%). The last
number is the point — the backup-policy defect becomes visible as a number
instead of sinking into a shared pool.

40 GB against 59 GB free leaves ~19 GB of machine headroom. The total is a
number about the founder's laptop and it carries no claim about hosting.

### D5 — The entity artifact stays in git, and comes off the acquisition path

Because it is unrecoverable (correction 3) and git is the only replication it
has, it is not moved onto `backups/` — a mechanism this repo's own backlog
already calls defective. Moving an irreplaceable asset onto a known-broken
mechanism is the same error this ADR exists to fix, wearing different clothes.

Three changes, in the order they matter:

1. **No acquisition, preservation or reparse pass may ever be gated on this
   artifact's size.** The per-replay guard already treats a census failure as
   non-fatal; `preserve-plan`'s 80%-headroom pre-flight refusal is removed as a
   BLOCKING gate and becomes a printed warning. A documentation artifact does
   not get a veto over data that expires.
2. **The census writes to a staging file under `data/`** during a parse, and
   `pnpm replay:inventory` merges staging into the git artifact as a deliberate
   operator step under the bound. No observation is lost when the bound binds;
   only the git artifact's freshness waits.
3. **`ENTITY_ARTIFACT_BYTE_BOUND` rises to 250 MB**, and it stays a HALT. At
   the measured **~1.79 MB per merged replay** that is ~110 further merges of
   headroom, against ~6 today. What the bound protects is the READERS, not the
   repository — the correction note in Context measured the git cost of the
   artifact's whole history at 3.34 MB, so "the repo must not be doubled" is
   not the reason it exists. The reason is that every tool opening this file
   parses it whole, in a codebase that has twice had a Postgres backend killed
   by signal 9 on an oversized payload. Both levers the halt names are already
   spent (`censusValueSetCap` = 32, `signatureScope` narrowed to a closed
   12-class set), so the next binding is a real decision about what
   accumulates — which is why it must halt and not warn.

### D6 — The same tiers for the operator and for a paying user, and no retention promise yet

The class a stream lands in is decided by its consumer and by whether the
`.dem` exists — never by who owns the account. A subscriber's match is exactly
the corpus a future detector needs, so making their raw streams cheaper to drop
would be backwards.

No user-facing retention promise is written here, because the subscriptions
table is empty (measured 2026-08-06, unchanged) and a promise would be about
nobody. **Trigger:** the first paid subscription. At that point the promise is
written before the first COLD demotion touches that account's data, and the
minimum it must state is which streams are permanent (`match_episode_facts` and
the RESIDENT set) and that the rest is best-effort.

### Fair play

Storage retention of already-finished matches. No live surface, no new data
source, no change to what any client can see. Green under
`.claude/rules/fair-play.md` without qualification.

### GDPR

ADR-0026's argument survives intact: this ADR adds no table and no
personal-data column, so `accountDeletion.test.ts` and `accountExport.test.ts`
stay untouched. One obligation follows from D2: `pnpm gdpr:export` must render
a demoted stream as demoted, never as absent — an export that silently
under-reports what was held is a worse defect than a large one.

## What is lost the day a stream is demoted

Named concretely, because "we might want it later" is not a cost anyone can
weigh.

- **`item_states` → `availability`.** The question that dies is «he was
  carrying the Blink and it was on cooldown» — the possession ∧ readiness leg
  of "there was no out". `.claude/rules/analysis-quality.md` § Deductive lane
  point 3 requires exactly that feasibility check as the deductive lane's
  CONTROL, and the deductive lane is the only lane that has moved the product
  floor. Demoting it does not weaken any shipped rule; it removes the referee
  for the next one.
- **`resource_samples` → `resources`.** «He died at 12% health, not at full» —
  the signal SPEC-0080 §B2 verified at 88.0 pp ±1.1 pp of placebo separation
  against a 20 pp bar. A future health-gated rule can never be MEASURED on a
  match whose samples are gone, even though it could still fire elsewhere.
- **The twelve pinned read-floor streams.** Each carries a written question in
  `contract.json` (D-16): which heal source kept a hero alive, what was
  actually cast as opposed to bought, which passive fired, how much output was
  crit, how long a hero was disabled. Demoting a stream retires its question
  for that match specifically.
- **The `.dem` itself.** Everything above, plus every question requiring a
  stream the parser does not yet write. That is the 56 MB's entire job, and it
  is the only loss the restore path cannot undo.

## Reversibility and the signal that must precede it

Demotion is reversible while the `.dem` is on disk (`replay:reparse-local`, 0
vendor calls) and irreversible after. The alarm therefore has to fire on the
FILE, not on the row, and it has to fire BEFORE, since after is a report of a
loss.

`pnpm replay:horizon` is already the weekly pre-flight, already counts what is
left oldest-first, already buckets by 24h/3d/7d and already names the next
match to die. It is where the new line belongs — no new command, no new habit:

- how many matches hold demoted COLD streams whose `.dem` expires within 7 days
  (the last chance to restore reversibly), and
- each sub-budget's headroom, so a cap is seen approaching rather than hit.

`pnpm replay:preserve-plan` keeps its role as the pricing pre-flight, minus the
artifact veto (D5.1). `.planning/STATE.md` records the last measurement, and
`#admin` mirrors it when a deploy is up — the CLI stays the source of truth,
because the CLIs are what still work when it is not.

## Alternatives considered

- **Compression, or a binary encoding.** Rejected, and it should not be the
  first reach. Postgres already TOASTs these columns — every number in this ADR
  is the COMPRESSED on-disk size — and a damage event is already down to ~33
  bytes. A hand-rolled format buys perhaps 2×, against a table that grew 38%
  in three days. It changes the constant and not the curve.
- **Tier by match AGE.** The obvious axis, and wrong since 2026-09-02. Age
  correlated with recoverability only while a parse deleted its replay; with
  preserve-by-default the recoverable set is "has a `.dem`", which a young
  match can lack and an old one can have.
- **Tier by MATCH rather than by stream.** Simpler to implement and it
  discards live streams alongside dead ones — the whole point of D1 is that
  49.1% of a row is demotable and 50.9% must not be, and a match-granular rule
  cannot express that.
- **Drop `item_states` outright instead of demoting it.** Rejected: it is
  restorable while the `.dem` is there, and it is the only referee for the
  deductive lane's feasibility control. Demotion keeps the option at the price
  of a reparse; deletion sells it for nothing.
- **Move the entity artifact out of git.** Rejected on correction 3 — it
  accumulates and does not regenerate, and outside git its only protection
  would be a backup policy the backlog already records as broken.
- **Raise `DOTACOACH_DATA_BUDGET_GB` to 60 and change nothing else.** Rejected:
  it would consume nearly all free space on the machine and would leave the
  single-pool defect that let 4.4 GB of near-duplicate dumps outrank an
  expiring corpus.
- **Delete the 1,035 frozen blob rows to buy 1,143 MB.** Rejected for the same
  reason ADR-0026 rejected it: their replays are past the window and 1,082 of
  them carry episode facts that exist nowhere else. It is the one option that
  destroys unrecoverable data to save recoverable bytes.

## Consequences

- **Positive.** Roughly half of every new derived row becomes reclaimable
  without touching the report or any shipped rule. The reclaim is reversible by
  construction, because it is only permitted where a restore path exists. Three
  budgets that fail independently mean a cheap consumer can no longer starve an
  expiring one. Acquisition stops being blockable by a documentation artifact.
  The consumer axis is enforced by a test that already exists, so "this stream
  has no consumer" stays true rather than becoming folklore.
- **Negative, stated plainly.** Tiering is forward-only: it cannot reach the
  1,035 legacy rows holding 41.0% of the table, so the immediate saving is
  bounded by the 143 rows that have per-stream columns (~1.15 GB of exposure
  today, about half of it demotable). The `.dem` tier is 7.0× the Postgres tier
  it protects, so D3's sub-budget binds within months for a single account and
  will force a real decision rather than a policy. A fourth `StreamState`
  touches every coverage pair and every reader that switches on it. A demoted
  stream makes a future probe's population smaller and its denominators
  messier — the pair-quoting discipline gets harder, not easier. And
  restoration costs wall-clock: ~10 minutes per match, sequential.
- **Follow-ups this ADR owes, not does.** The specs for the demotion,
  restoration and cash-out commands; the `StreamState` migration; the
  `replay:horizon` lines; the census staging split; the `owned_unit_samples`
  classification. Two BACKLOG rows from 2026-08-30 are answered by this
  decision (the P0 tiering row and the frozen-inventory row); the third — the
  backup policy's retention-by-count defect — is NOT, and D4 makes it more
  urgent by giving `backups/` a 6 GB cap it already fills to 73%.

## Trigger to revisit

- **A COLD stream acquires a consumer.** The pin test fails, which is the
  mechanism working; the stream moves to RESIDENT in the same commit and any
  demoted rows are restored while their replays still exist.
- **The `data/` sub-budget binds.** Projected within a year for one account at
  the current rate. At that point D3's cash-out is exercised for the first
  time, and its measured price replaces this ADR's projected one.
- **A second account arrives.** Every projection here is single-account
  arithmetic on a laptop. The moment the corpus is not one person's, the
  per-account allowance and the hosting question are both real and this ADR's
  40 GB stops being the right shape.
- **`item_states` acquires a rule.** The single largest stream sits in COLD on
  the strength of "0 of 18 rules". One rule using `minItemsOnCooldown` moves
  49.1% of the row's demotable mass back into RESIDENT, and the whole balance
  is re-priced.
