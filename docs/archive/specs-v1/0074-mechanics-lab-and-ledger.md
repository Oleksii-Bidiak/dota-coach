> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: The mechanics lab and the verification ledger

- **Status:** approved (founder, 2026-08-16, live at the sitting — written on
  his «оформи» the same day as ADR-0021)
- **Owner:** founder + session 2026-08-16
- **Related:** ADR-0021 (the decision), ADR-0015 (tiers/predicates — extended,
  not superseded), SPEC-0011 (operator console), SPEC-0035 (community-table
  ban), `docs/protocols/` (the manual protocols this industrialises),
  `docs/DATA-VERDICTS.md` (controls), fair-play rule (custom-game carve-out).

## Problem / why

Five M3 questions are queued for a demo lobby, one of them gates the last
batch-2 card verdict (→ timing-heroes batch → a deploy precondition), and the
founder's own time is the project's scarcest resource: «фізично важко буде
перепровіряти в лоббі усі механіки з точки зору часу». Meanwhile mechanics
knowledge must GROW (the planned synergy feature), every claim rots invisibly
patch to patch, and there is no place where «what is verified, what is not,
what CANNOT be verified» is a readable number. His requirements at the
sitting: record lab-unverifiable cases in the admin console; overall
reporting; the custom game doubles as marketing.

## Scope

- **In scope:** §A the verification ledger (DB + admin surface + operator
  CLI); §B the scripted lab (custom-game addon with a scenario battery and a
  verdict log format the ledger ingests); §C the unit-constants run artifact;
  §D the replay-measured probe class and its first candidate.
- **Out of scope:** the synergy feature itself (composes ON this later, own
  spec); the marketing shape of the public custom game (later decision, ADR
  names the intent); the parser orders-stream extension (named in §D as a
  candidate — its own probe spec when picked up); any live-match surface
  (permanently out, fair-play).

## Behaviour (the contract)

### §A The ledger

- New table `mechanic_claims`: `id` (slug), `claim` (one sentence, uk+en),
  `tier` (`M1|M2|M3`), `provenance` (`datafeed | lobby-protocol |
scripted-lab | replay-measured`), `status` (`verified | awaiting |
unverifiable-by-lab | stale | refuted`), `dependsOn` (jsonb, the observable
  — `{abilityId, field}` / protocol path / probe id), `verifiedOnPatch`,
  `verifiedAt`, `note`.
- **Status semantics:** `unverifiable-by-lab` is a first-class terminal state
  (founder requirement) — the row stays visible with the REASON in `note`
  (needs two human clients, non-reproducible timing, etc.). `stale` is set by
  the existing suspicion machinery (ADR-0015 rule 4: direct suspicion) or by
  a lab self-test failure marking every `scripted-lab` row stale at once.
- Admin console (`#admin`, behind `OPERATOR_TOKEN`): a «Механіки» section —
  counts per status, the awaiting queue oldest-first, the unverifiable list,
  last lab run (patch + date + battery pass/fail). Read-only view of the
  table; mutations happen via CLI/lab ingestion, never from the browser.
- Operator CLI `pnpm mechanics:ledger` — `--list [--status X]`, `--add`
  (interactive fields), `--set-status <id> <status> --note "…"`,
  `--ingest <verdict-file>` (see §B). 0 vendor calls. The CLI is the
  fallback when the deploy is down (house pattern).
- Seed rows at migration: the 5 queued M3 questions + the tower-aggro and
  orb-effect claims already living in curriculum/cards — every claim named in
  `docs/protocols/` gets a row (`awaiting`).

### §B The scripted lab

- A Dota 2 custom-game addon (Workshop Tools, Lua) living in
  `services/mechanics-lab/` (source in-repo; the addon is loaded locally by
  the founder — nothing publishes automatically).
- **A scenario = one Lua module** implementing: `setup()` (spawn units, levels,
  items), `run()` (issue orders — including commanded enemy casts, which
  demo mode cannot do), `observe()` (read targets/timers/positions via the
  scripting API), and a returned verdict `{claimId, verdict:
confirmed|refuted|inconclusive, numbers, notes}`.
- The battery writes a single **verdict log** (JSON file) per run, stamped
  with patch + addon version. `pnpm mechanics:ledger --ingest` reads it and
  updates rows (`verified`/`refuted` + patch); `inconclusive` leaves
  `awaiting` and prints why.
- **First battery (acceptance):** the five queued M3 questions — tower
  re-aggro onto own creep; tower switch radius/delay onto a hero attacking a
  hero; Assassinate LoS break (the last batch-2 verdict rides this one);
  TP-scroll grant on respawn; Lotus-reflected Dark Portrait's
  `damage_source_name` owner (cast + read one combat-log entry).
- A **self-test scenario** runs first in every battery (spawn a unit, order
  an attack, read the expected API fields); if it fails, the run aborts and
  the ledger marks all `scripted-lab` rows `stale` — a lab that cannot run
  must not read as «all green».
- A human (the founder) starts every run and reads every verdict before
  ingestion — ADR-0015 rule 5's epistemics unchanged.

### §C Unit constants as a run artifact

- Each battery run additionally dumps the unit-level constants the scenarios
  touch (tower acquisition range, attack range, etc.) via the scripting API
  into the verdict log. The ingest step stores them beside the snapshot
  machinery with patch stamps — the same diff-and-attribute treatment
  `mechanics:snapshot` gives abilities/items. No VPK/game-file reading
  anywhere (stays deferred per ADR-0015).

### §D Replay-measured nuances

- A `replay-measured` claim is born as a PROBE with the house protocol:
  pre-registered bar and kill rule in its own spec section, at least one
  control (placebo window / swapped assignment), verdict landing in
  `docs/DATA-VERDICTS.md` — no exceptions because the subject is mechanics.
- Its output is a DISTRIBUTION with sample sizes (e.g. «tower switched within
  X ms in p50/p95 over N events»), stored in the ledger row's `note`/payload —
  phrased as observation, never as the rule (ADR-0021 decision 2).
- **First candidate (not run here):** tower target-switch latency after a
  hero attacks a hero in tower range — computable from banked `damage`
  (tower attacker rows) + `positions` today, on 192+ matches. The parser
  orders-stream (spectator unit orders) is the named UPGRADE candidate for
  command-level nuances; it requires its own REPLAY-INVENTORY measurement
  first and is not assumed by this spec.

### Errors / failure modes

- Ingest refuses a verdict log whose patch predates the ledger row's
  `verifiedOnPatch` (no silent downgrades) and one whose addon version is
  unknown; both print the refusal reason.
- The admin section renders an explicit empty state before the first run —
  «жодного прогону лабораторії ще не було», never fabricated coverage.

## Acceptance criteria (testable)

- [ ] Migration creates `mechanic_claims` + seeds the named rows; the table
      enters `gdpr` manifests only if it ever carries user data (it does not —
      assert no account column).
- [ ] `mechanics:ledger --list` prints counts per status; `--set-status` with
      `unverifiable-by-lab` requires a non-empty `--note` (the reason is the
      point).
- [ ] `--ingest` on a fixture verdict log flips seeded rows to
      `verified`/`refuted` with patch stamps; an `inconclusive` fixture leaves
      `awaiting`; a stale-patch fixture is refused.
- [ ] The self-test-failure path marks every `scripted-lab` row `stale`
      (fixture-driven test).
- [ ] Admin `#admin` «Механіки» section renders counts, the unverifiable
      list with reasons, and the empty state, via accessible queries; the
      route sits behind `OPERATOR_TOKEN` like the rest of SPEC-0011.
- [ ] The addon skeleton + the five battery scenarios exist and run locally
      (verified by the founder's first run — its verdict log, committed as a
      fixture, is the E2E evidence); `fair-play-reviewer` pass recorded
      BEFORE the addon work starts.
- [ ] No code path here performs a vendor call (asserted by test for the CLI
      and routes).

## Fair-play check

Everything runs in our own custom lobby — the explicit carve-out (CLAUDE.md
invariant 2; ADR-0015 addendum). Read-only replay measurement is post-match.
No live surface, no game-file modification, no input automation in real
matches (scripted orders exist only inside the lab lobby). The addon goes
through `fair-play-reviewer` before the first line of Lua.

## Data & dependencies

- New: `mechanic_claims` (+ its migration). Existing read: banked
  `match_replay_derived.damage/positions` (§D), the datafeed snapshot
  machinery (§C ingestion path), operator console plumbing (SPEC-0011).
- Workshop Tools / Lua scripting API — external, un-versioned by us; the
  self-test scenario is the canary.
- `docs/protocols/*` stay the human-readable procedure of record; a scenario
  implements a protocol and links it; protocol files gain a «scripted:
  scenario <name>» line as scenarios land.

## Verification protocol

For §D claims — required and inherited in full (bar + kill rule + control per
claim, verdict to DATA-VERDICTS), stated above. For §A/§B/§C — N/A — because
they add no data-derived claim; they are infrastructure whose acceptance is
the criteria list. The lab's own trustworthiness is guarded by the self-test

- human-read-verdict rule, not by a statistical bar.

## Non-goals / future

- The synergy feature (items/heroes/mechanics) — its own spec, composing
  datafeed flags + modifiers-stream telemetry + ledger-verified claims.
  Founder addendum (2026-08-16, at the SPEC-0067 walkthrough): the scope must
  also cover **talents and innate abilities** — «станом на сьогодні існують ще
  таланти і вроджені здібності, вони теж впливають на гру».
- The public/marketing form of the custom game («test what you think you
  know») — intent recorded in ADR-0021; shape is a founder decision later.
- The parser orders stream — candidate, needs its own measured probe.
- Multi-verifier operation (someone other than the founder running
  batteries) — the addendum's hope; nothing here blocks it, nothing builds it.
