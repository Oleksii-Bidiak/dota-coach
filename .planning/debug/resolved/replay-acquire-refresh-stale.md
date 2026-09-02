---
status: resolved
trigger: "pnpm replay:acquire -- --match <id> --refresh-stale downloads, preserves the .dem and parses, but does NOT bank the row in Postgres and exits with code 13 printing no error"
created: 2026-09-02T16:52:42Z
updated: 2026-09-02T20:40:31Z
---

## Current Focus

<!-- OVERWRITE on each update - reflects NOW -->

reasoning_checkpoint:
hypothesis: "putDerived's INSERT...ON CONFLICT DO UPDATE (postgresReplayStore.ts) spreads the SAME `streamValues` object into both `.values()` and `.onConflictDoUpdate({ set })`, so postgres.js binds and transmits every large jsonb stream column TWICE per upsert. Match 8896917660's raw combined stream size is ~155MB (measured directly via the built Go parser, bypassing the DB); doubled, that is a ~310MB single INSERT...ON CONFLICT statement, which OOM-kills the local dev Postgres backend (dota-coach-postgres-1) mid-write. The crash closes the connection; `parseAndStore`'s catch handler then re-inserts the (Drizzle-generated, ~318MB) failure message whole as `markAttempt`'s `detail` parameter, and constructing THAT second failure's own error message re-embeds the already-huge string, throwing an uncaught `RangeError: Invalid string length` from inside Drizzle's error-wrapping code. That propagates into the script's top-level `finally { await db.$client.end() }`, which then hangs forever on the now-broken connection — Node's ERR_UNSETTLED_TOP_LEVEL_AWAIT fires and the process exits 13 with nothing printed."
confirming_evidence: - "Reproduced live TWICE with instrumentation, byte-identical: message.length=318,535,362 both times, cause alternating CONNECTION_CLOSED / PostgresError 'the database system is in recovery mode'" - "docker logs for dota-coach-postgres-1: 'server process (PID N) was terminated by signal 9: Killed' / 'Failed process was running: insert into match_replay_derived (...)' at the exact timestamp of every one of 5 repro attempts, each followed by automatic crash recovery ('database system was not properly shut down')" - "Direct parse of the .dem via the built Go binary (0 DB calls): item-state=65.6MB, damage=36.9MB, modifiers=29.6MB, heal=9.4MB, resources=7.9MB raw JSONL, ~155MB combined — vs the 31 other already-banked 2026-09-01.message-layer rows whose compressed item_states top out around 5MB" - "318,535,362 observed failure-message bytes ≈ 2× the ~155-160MB combined stream size — matching exactly what doubling every stream column across values()+set would produce"
falsification_test: "After applying excluded.<col> in the SET clause, the wire payload for this exact upsert should be ~155MB instead of ~310MB. If the write STILL crashes postgres at ~155MB, the doubling theory is wrong (or insufficient) and the true ceiling is environmental, independent of the query shape."
fix_rationale: "excluded.<col> is Postgres's own upsert idiom for 'reuse the row already materialised for the INSERT arm' — eliminates the double transmission entirely rather than masking it. The message-bounding (parseAndStore) and end()-timeout (replayAcquire.ts CLI) fixes address a SEPARATE, always-present masking defect: any large-row failure, for ANY reason, would still hang the process and print nothing — that needed fixing regardless of whether the OOM theory was correct."
blind_spots: "Have not independently proven the OOM is PURELY the doubling and not also touched by ambient memory pressure (swap was 1.8/2.0GB used mid-crash-loop, though a clean retry at 4.0GB available failed byte-identically, which argues against pure ambient pressure). Have not yet confirmed excluded.<col> round-trips correctly through Drizzle's query cache / postgres.js for a jsonb column, nor that it doesn't silently write NULL if `excluded` resolves oddly on an UPSERT whose INSERT arm used `sql`json array literal`` bind params."
candidate_causes: - "code: putDerived (postgresReplayStore.ts) doubles every stream column's wire payload by spreading the same values into both values() and onConflictDoUpdate's set{}" - "environment: the local dev Postgres container (default shared_buffers=128MB, wal_buffers=4MB, no elevated max_wal_size, ~5.8GB WSL2 VM ceiling) cannot reliably absorb a single ~310MB statement"
and_gate: "yes — both were required together: the payload-doubling code defect turned an otherwise-normal ~155MB write into a ~310MB one, AND the constrained local Postgres/VM memory is what makes ~310MB (but apparently not ~155MB, per the 31 other successfully-banked rows) cross the OOM threshold. The code fix is the correct, minimal, repo-controlled lever; DB-level verification below confirms whether halving the payload is sufficient."
test: re-run `pnpm replay:acquire -- --match 8896917660 --refresh-stale`, check real exit code, then query match_replay_derived.parser_version directly
expecting: exit 0, row 8896917660 carries parser_version 2026-09-01.message-layer
next_action: none — verified and closed 2026-09-02T20:40:31Z (see Resolution)

## Symptoms

<!-- Written during gathering, then IMMUTABLE -->

expected: `pnpm replay:acquire -- --match 8896917660 --refresh-stale` exits 0 AND row 8896917660 in `match_replay_derived` carries `parser_version` `'2026-09-01.message-layer'`
actual: exits with status 13, no row written (parser_version stays `2026-08-29.stream-column-mapping`), no error printed; the next match in a list never starts — a 99-match run died after [1/99]
errors: |
[1/1] match 8896917660: requesting
match 8896917660: downloaded, parsing
...8896917660.dem.bz2: entities — newly merged
...8896917660.dem.bz2: build 6860 — already in the ledger
Warning: Detected unsettled top-level await at apps/api/src/scripts/replayAcquire.ts:251
await db.$client.end();
Exit status 13
reproduction: "`pnpm replay:acquire -- --match 8896917660 --refresh-stale` — FREE: both .dem files are already on disk, so the run prints 'replay already on disk, parsing without a call' and spends 0 vendor calls per iteration"
started: "worked at 39d0da9 (feat(01.4-01): open the --refresh-stale door end to end (GREEN)); broke by 38e51c6 (feat(01.5-01): preserve the .dem after a successful parse (D-05)) — the only change to either replayAcquire file since"

## Eliminated

<!-- APPEND only - prevents re-investigating -->

- hypothesis: the entity-inventory artifact gate tripped and halted the run before the write
  evidence: artifact grew 49.40 -> 49.42 MB against a 60 MB bound; no HALT message printed. Reporter's own first hypothesis, checked and false.
  timestamp: 2026-09-02T16:52:42Z

## Evidence

<!-- APPEND only - facts discovered -->

- timestamp: 2026-09-02T16:52:42Z
  checked: "`match_replay_derived` rows for both attempted matches, plus the count of rows on the current parser_version"
  found: "8887276147 and 8896917660 both still carry `2026-08-29.stream-column-mapping` (updated 2026-08-29); count on `2026-09-01.message-layer` was 31 before and 31 after the run"
  implication: "the row is genuinely never written — this is not a stale-read or a reporting artifact"

- timestamp: 2026-09-02T16:52:42Z
  checked: "the on-disk replay corpus via `pnpm replay:reparse-local -- --dry-run`"
  found: "33 files on disk (was 32); both attempted matches present"
  implication: "download AND .dem preservation both work — the failure is downstream of acquisition"

- timestamp: 2026-09-02T16:52:42Z
  checked: "run output for parse-stage markers"
  found: "'entities — newly merged' printed, which only happens during the parse"
  implication: "the parse itself completes — the failure sits between a successful parse and the Postgres write"

- timestamp: 2026-09-02T16:52:42Z
  checked: "the other door into the same parse+write path, `pnpm replay:reparse-local`"
  found: "banked 30 rows successfully an hour earlier"
  implication: "the parser and the writer are both healthy; something specific to the ACQUIRE path breaks. Compare the two call sites."

- timestamp: 2026-09-02T16:52:42Z
  checked: "`git log -- apps/api/src/scripts/replayAcquire.ts apps/api/src/corpus/replayAcquire.ts`"
  found: "exactly one commit since the last known-good state: 38e51c6 (D-05) introduced a `preserved` counter and replaced unconditional `remove: (path) => rm(path, { force: true })` with a CONDITIONAL removal"
  implication: "prime suspect (a commit-sequence suspicion, NOT a proven diagnosis): the conditional branch may leave an unsettled promise / unawaited path so the write never runs. Must be proven, not assumed."

- timestamp: 2026-09-02T16:52:42Z
  checked: "`apps/api/src/scripts/replayAcquire.ts:251` — `finally { await db.$client.end(); }` against exit code 13"
  found: "the pg client never closes; Node reports ERR_UNSETTLED_TOP_LEVEL_AWAIT and exits 13 BEFORE the try/catch rejection can print"
  implication: "exit 13 is a MASK, not the cause. Unmasking the real throw is step one — do not debug the exit code itself."

## Constraints

<!-- What the fix must NOT break — from the reporter, treat as binding -->

- D-05: the .dem MUST remain on disk after a successful parse (01.5-01; `preserved` is a separate counter from `retained`; tests at `replayAcquire.test.ts:85,106,127,153`)
- SPEC-0091: `--refresh-stale` works ONLY with `--match`, and must fail loud otherwise
- Sequential only — never parallel against a free API
- Call budget stays `createPostgresCallBudget(db, vendorCaps(env))`
- Verification is BY DATABASE QUERY, never by the run's own report (precedent 01.3-15: a harness reported "exit code 0" while pnpm returned 13)

## Resolution

<!-- OVERWRITE as understanding evolves -->

root_cause: |
  Two defects, and BOTH had to be fixed — one caused the failure, the other
  hid it.

  (1) The cause. putDerived's upsert (postgresReplayStore.ts) spread the same
  `streamValues` object into BOTH `.values()` and `.onConflictDoUpdate({ set })`.
  A bound parameter is bytes on the wire regardless of whether two placeholders
  hold the same JS reference, so postgres.js transmitted every jsonb stream
  column TWICE. For an ordinary match that doubling is invisible; for match
  8896917660 (~155 MB of combined raw streams) it produced a single ~310 MB
  INSERT...ON CONFLICT that OOM-killed the local dev Postgres backend mid-write.
  Container logs show `terminated by signal 9: Killed` / `Failed process was
  running: insert into match_replay_derived (...)` at the timestamp of every
  repro, each followed by automatic crash recovery.

  (2) The mask. The crash produced a DrizzleQueryError whose `.message` embeds
  the entire failed query INCLUDING every bound parameter — 318,535,362 bytes,
  byte-identical across two clean attempts. `parseAndStore`'s catch handler
  passed that whole string to `markAttempt`'s `detail`, and constructing THAT
  second failure's own error message re-embedded the already-huge string,
  throwing an uncatchable RangeError from inside Drizzle's error-formatting.
  That left the script's `finally { await db.$client.end() }` waiting forever on
  a dead connection; Node reported ERR_UNSETTLED_TOP_LEVEL_AWAIT at
  replayAcquire.ts:251 and exited 13 with the real error never printed.

  NOTE the reporter's prime suspect — 38e51c6's conditional-remove / `preserved`
  counter — was NOT the cause. That commit is innocent. It changed which matches
  reach a large re-bank, not what the write does; the payload-doubling defect
  predates it and was simply never hit by a match this large.
fix: |
  - postgresReplayStore.ts: new `excludedStreamValues()` builds the SET half as
    `excluded."<column>"` (Postgres's own name for the row the INSERT arm already
    materialised) instead of re-passing the values. Halves the wire payload of
    every upsert; keyed by `column`, matching `streamColumnValues`, so it does
    not repeat the 01.4-07 "Drizzle silently drops unknown keys" defect.
  - corpus/replayAcquire.ts: `MAX_ATTEMPT_DETAIL_LENGTH = 4000` bounds what a
    caught error contributes to a logged/stored attempt detail, with the full
    length reported as a truncation note.
  - scripts/replayAcquire.ts: `db.$client.end({ timeout: 5 })` so a dead
    connection can never again swallow the real error behind an exit 13.
  The last two are masking fixes, correct independently of the OOM cause: ANY
  large-row write failure would otherwise still hang the process silently.
verification: |
  Measured 2026-09-02, NOT read off the run's own report (precedent 01.3-15):
  - Real shell exit code 0 (captured as REAL_EXIT_CODE, not a harness claim).
  - DB query: match 8896917660 now carries parser_version
    '2026-09-01.message-layer', fetched_at 2026-09-02 20:35:47+00 (was
    '2026-08-29.stream-column-mapping' / 2026-08-29). Cohort count 31 -> 32;
    stream-column-mapping 112 -> 111.
  - Streams are POPULATED, not NULL — the open blind spot about `excluded.<col>`:
    item_states 5135 kB, damage 3290 kB / 70,998 rows, modifiers 3707 kB, heal
    677 kB / 19,946 rows. Across all 32 rows on the new parser_version: 0 NULL
    item_states, 0 NULL damage, 0 NULL heal.
  - D-05 intact: `preserved: 1`, and `pnpm replay:reparse-local --dry-run` still
    counts 33 replays on disk with 8896917660 among them.
  - 0 vendor calls ("replay already on disk, parsing without a call").
  - Gates: pnpm typecheck 6/6, pnpm lint 12/12, api suite 1349/1349 in 106 files
    (run directly via vitest — turbo reported FULL TURBO from cache and was not
    trusted).
  NOT verified: whether ~155 MB alone would also OOM this container. The and_gate
  environment leg (dev Postgres memory tuning) is untested and stays open — it
  simply is not reached now that the payload is halved.
files_changed:
  - apps/api/src/corpus/postgresReplayStore.ts
  - apps/api/src/corpus/replayAcquire.ts
  - apps/api/src/scripts/replayAcquire.ts
