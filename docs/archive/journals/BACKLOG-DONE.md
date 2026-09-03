> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> Completed backlog rows, split out of `docs/BACKLOG.md`. Read for a commit
> hash or a date; never cite as a rule or a reason.

# Backlog — Done (split 2026-09-03)
## Done

Closures land here, newest first, with their commit hash. When this section
outgrows roughly fifteen entries, the oldest move to
[`BACKLOG-ARCHIVE.md`](BACKLOG-ARCHIVE.md) — the queue is what is next, and a
queue nobody can scan stops being one. Nothing is deleted, ever: the archive
is in the repo and one `grep` away.

**⚠ This section grew past 15 entries with Phase 1.3's close below — the
archive migration this section's own rule calls for is left to the next
session that edits this file, per this plan's own scoped-`Edit`-only
instruction.**

- [x] **[2026-08-31, Phase 1.7 «Replay Field Audit» CLOSED — the standing
      request this row answers, «а я вже яку сесію прошу перевірити усі
      ключі і дані, що дає реплей... аудит даних від реплеїв і аналіз, як їх
      можна обробляти для досягнення мети» (2026-08-30)]** Both obligations
      the founder named exist now: the audit (1945/1945 names across combat
      log + entities + messages/game events carry a provenance, enforced as
      an invariant on every `pnpm lint`, `pnpm docs:meaning-audit`) and the
      analysis (`docs/generated/replay-field-analysis.md`, `pnpm
replay:field-table`/`pnpm replay:fields`, every described name
      carrying its data tier and WHO it describes — «не лише про себе» now
      **622/1945 (32.0%)**, up from 0 before this phase). Three founder
      sittings held (`docs/REPLAY-FIELD-BARS.md` §§ "Sitting 1 — combat
      log", "Sitting 2 — entity families", "Sitting 3 — messages and game
      events"): **5 routes** left with a pre-registered bar
      (`purge-attribution`, `buff-debuff-source-attribution`,
      `structure-damage-attribution`, `ultimate-kill-attribution`,
      `playerResource-live-hero-pick`), **19** as a BACKLOG row, **2**
      killed. Sitting 3 additionally named a PRECONDITION on Phase 1.5's own
      planning (widening the messages parser from a census to a real banked
      stream must be its FIRST task) — recorded in `.planning/ROADMAP.md` §
      Phase 1.5, not smuggled into the D-19 route count. `.planning/ROADMAP.md`
      § Phase 1.7 carries the full SC1–SC6 disposition. Commits: `cd0b7ad`,
      `7c69771`, `9ffe970`, `7d6faf9`, `2877e88`, `1581ddc`, `872c052`
      (`01.7-15`), plus the fourteen plans before it (`01.7-01`…`01.7-14`).

- [x] **[2026-08-25, Phase 1.3 SC5 gap closure — CR-01, found at phase close and
      closed the same day]** The phase-close code review and verification pass
      independently found the same undisclosed regression: SPEC-0085's storage
      decomposition (migrations 0017-0019) moved every registered stream out of
      `match_replay_derived.raw` into its own jsonb column, and six call sites
      across five scripts (`deathStateProbe.ts`, `rankAgreementProbe.ts`,
      `itemMatchupProbe.ts`, `saveItemWindowProbe.ts` twice, and the
      already-logged `episodesProbe.ts`, `.planning/WINDOWS.md` id 4) still
      tested `raw` with the pre-decomposition predicate — silently matching
      zero/near-zero rows for any match parsed by the current parser, with no
      error. Fixed by routing each through the pattern already proven in this
      phase's own diff (`disableCrowdProbe.ts`); verified live against the
      corpus that every fixed predicate now finds the same 16 additional
      matches the old predicate silently missed (e.g. `playerRanks` 188 → 204).
      A pin test (`rawStreamKeyPin.test.ts`) derives its forbidden-key list from
      `streamManifest.ts` and was watched to fail before landing. `WINDOWS.md`
      ids 4, 7-10 closed; id 5 (the pre-existing, unrelated `derivedPayload()`
      OOM on damage-heavy rows) stays open — reproduced live during this fix's
      own verification (match 8916184791, signal 9, WAL auto-recovery, zero
      data lost), confirming it blocks a full-corpus `--coverage` run of
      `episodesProbe.ts` but is not introduced or worsened by this fix.
      Commits: `c6bf45c`, `523ff21`, `fd055e3`.
- [x] **[2026-08-25, Phase 1.3 CLOSED — all six ROADMAP success criteria
      closed, all fifteen READ requirements Complete.** `.planning/ROADMAP.md`
      § Phase 1.3 and `.planning/REQUIREMENTS.md` § Traceability carry the
      full disposition, each verdict quoting the requirement's own deciding
      clause rather than a plan's frontmatter claim. `Visible: NO` held as
      declared in advance. Commits: `b584ce4` (disposition), doc-sync commit
      below.
- [x] **[2026-08-25, Phase 1.3 Plan 17 Task 1 — criterion 6, same-session
      before/after, delta ZERO] `pnpm report:candidates` run once at phase
      close: coaching-rate 432/1,633 (26.5%) / 139/195 (71.3%) covered;
      mechanism 258/1,633 (15.8%) / 128/195 (65.6%) covered; by source
      `matchup-knowledge 150, explicit-rule 82, episode-rule 78,
death-attribution 15`; §1 lesson 165 (10.1%) — every figure
      byte-identical to Plan 01's same-session BEFORE reading. Predicted and
      confirmed: this phase shipped no `LessonSource` member and no
      detector. Stated including because it is zero, per
      `.claude/rules/analysis-quality.md`'s standing requirement.
- [x] **[2026-08-25, Phase 1.3 Plan 16 — the field description layer]**
      SPEC-0090 pre-registers four permitted inputs, a per-tag evidence
      shape, and a mechanical shape classifier with a density guard found on
      the real inventory; `pnpm replay:describe` mints/merges/halts; the
      whole combat log (82/82) plus 91 Dota-domain entity properties
      described from measured evidence (183 of 964 total, a stated rate,
      never "complete"); `docs:field-audit` gains a third fatal mode fencing
      `inferred` citations, watched to fail and to discriminate. Commits:
      `5b46925`, `11d7906`, `cd90a20`, `9d7ebc5`.
- [x] **[2026-08-25, Phase 1.3 Plan 15 — the designed sample and the D-17
      verdicts]** SPEC-0089's greedy sample predicts 101/127 heroes, 7/8
      brackets against the on-disk-16's 79 and a random control's 71; the
      founder approved acquiring 9 named match ids
      (`checkpoint:decision acquire-designed-sample`) but `hasDerived`'s
      reuse-avoidance guard defeated it net-zero (8 already stale-derived, 1
      unreachable) — reported as a finding, not routed around. All 25
      declared-but-unseen combat-log types and 16 never-observed fields
      carry a verdict against SPEC-0088's pre-registered rule; zero
      resurrections. Commits: `f5a53a5`, `ed2d4fe`, `b6e6acb`, `c6a7cf9`,
      `e626960`, `684a173`, `96b9709`, `9f286d9`, `e96428c`.
- [x] **[2026-08-25, Phase 1.3 Plan 14 — existence redefined to declared OR
      observed]** `docs:field-audit` now reads the accumulated three-column
      inventory instead of a one-replay dump; a second fatal mode (an
      unmarked declared-only citation) is watched to fail; `CLAUDE.md`
      rewritten in the SAME commit as the semantics (`de7fa48`). Commits:
      `ee2018f`, `fd1e986`, `de7fa48`.
- [x] **[2026-08-25, Phase 1.3 Plan 13 — drift detection, three legs]**
      static (CI), live (`pnpm replay:drift`), patch-identity (Valve
      datafeed) all halt with a falsifiable `--acknowledge`. The
      pre-registered sweep over 240 same-build pairs produced a MIXED
      outcome: fill-rate delta ships at 2pp (0.024% same-build fire rate);
      value-set novelty and range span multiple are DISABLED — every ladder
      candidate fired 3-6× over the 5% ceiling, structural to
      handle-typed fields across different matches. Commits: `acf6e8f`,
      `8210fc1`, `db3001c`, `6b821af`.
- [x] **[2026-08-24/25, Phase 1.3 Plan 12 — layer 3 (messages), 282
      registrations generated]** A stdlib-only Go generator reads manta's own
      `callbacks.go` via `go/ast`; 282 registrations / 281 types / 7
      families, domain 161 / engine 121 segregated; `OnGameEvent` inventoried
      as its own runtime-declared sibling. `docs/generated/replay-inventory-index.json`
      completed across all three layers. Commits: `0bf437b`, `6d3a711`,
      `63fceb0`.
- [x] **[2026-08-25, Phase 1.3 Plan 11 — layer 2 (entities), sampling
      cleared]** D-08's statistical signature (fill rate, bounded
      cardinality, honest range) shipped; the 1-in-500 sampling knob measured
      against an exhaustive reference and found to cost the entity KEY-NAME
      gap nothing (sampled = adaptive = exhaustive = 272). LAYER 2 merged
      **11 of 16** on-disk replays before its own 6 MB byte bound correctly
      halted — an open, documented ceiling, not a bug. Commits: `da557fe`,
      `905211e`, `39f1a8e`, `772678e`.
- [x] **[2026-08-24, Phase 1.3 Plan 10 — layer 1 (combat log) + the
      single-pass census fold]** The census collector folds onto `Extract`'s
      own manta pass (D-10), proven byte-identical against the standalone
      census twice; `declared`/`read` columns generated via reflection and an
      AST scan; the sixteen-replay census pass found NONE of the 25
      declared-but-unseen types on any replay of build 6869 — a real
      negative finding, no verdict written (handed to Plan 15). Commits:
      `4cb72bd`, `c5a3dc0`, `dec1d7b`, `360560a`, `9c73475`, `255474f`.
- [x] **[2026-08-24, Phase 1.3 Plan 09 — `heroDeath` widened, ownership
      learns a second]** `heroDeath` reads all 35 `DOTA_COMBATLOG_DEATH`
      dump fields (34 tagged, `type` the discriminator); a new time-aware
      `ownedUnitSample` stream (one row per owned unit per emitted second)
      banked alongside the unchanged aggregate `ownedUnit`.
      `EPISODE_FACTS_VERSION` measured, not assumed, to stay at 3. Commits:
      `f42bcea`, `2bd9f8a`, `56f1c84`, `f75a8af`.
- [x] **[2026-08-24, Phase 1.3 Plan 08 — the read floor, part 1: eleven
      combat-log types]** `HEAL`, `ABILITY`, `ABILITY_TRIGGER`,
      `CRITICAL_DAMAGE`, `PLAYERSTATS`, `TEAM_BUILDING_KILL`, `KILLSTREAK`,
      `MULTIKILL`, `BUYBACK`, `FIRST_BLOOD`, `GAME_STATE` now travel Go →
      contract.json → zod → domain type → eleven nullable DB columns; the
      D-13 prediction (+16.0% of entries, `HEAL` 83% of that) measured and
      HOLDS. Commits: `3a4086b`, `903ff03`, `b14afcf`, `29a5f34`.
- [x] **[2026-08-24, Phase 1.3 Plan 07 — per-stream storage decomposition]**
      `match_replay_derived` gained thirteen nullable per-stream jsonb
      columns plus `stream_manifest`; `formatCoveragePair` is the ONE D-22
      renderer everywhere a coverage figure prints; 16/16 replays re-banked,
      0 failed; the acquisition planner's `alreadyParsed` identical
      before/after across six cohorts. Commits: `560584a`, `72fd280`,
      `fc75ca0`, `d3cd45d`, `55a39f8`, `0cebaa2`.
- [x] **[2026-08-24, Phase 1.3 Plan 06 — `itemStates` re-encoded]** Split
      into a static `SlotDescriptor` table and a per-tick `SlotDelta`;
      measured on match `8916185554`: 113.46 MB → 43.71 MB combined, a 61.5%
      reduction, landed BEFORE any new stream was banked (D-18's hard
      ordering). Commits: `b18efdd`, `b1997a9`, `acb6b52`.
- [x] **[2026-08-24, Phase 1.3 Plan 05 — the drift signature and the
      25-verdict rule, pre-registered]** SPEC-0087 (drift bar, ladder,
      controls, kill rules) and SPEC-0088 (universal/common/rare verdict
      rule for the 25 unseen types + 16 unseen fields) both committed with
      empty `## Results`, before the plans that measure against them.
      Commits: `4513c6f`, `37d9b4d`.
- [x] **[2026-08-24, Phase 1.3 Plan 04 — the shared launcher, the question
      gate, mitigation's two floats]** `goParserLauncher.ts` extracted and
      reused by `replay:schema-dump` (D-11a, READ-03's first half); every
      `contract.json` field names its question, red-checked in both
      languages (READ-09 Complete); `m_flPhysicalArmorValue`/
      `m_flMagicalResistanceValue` banked on `resourceSample`. Commits:
      `95c9e71`, `899bb21`, `357a620`, `47214e2`, `31b959b`.
- [x] **[2026-08-24, Phase 1.3 Plan 03 — the three OOM tools stream (READ-13
      Complete)]** `probe:attribution`, `duel:benchmarks`, `item:benchmarks`
      converted to the `jsonb_exists` + select-id-only + per-row-fetch
      pattern; byte-identical output verified against the flagged baseline
      on the full 1,178-row corpus; `docs/RUNBOOK.md` no longer instructs
      the heap flag for any of the three. Commits: `f6e8178`, `091c894`,
      `92c19dd`.
- [x] **[2026-08-24, Phase 1.3 Plan 02 — the storage ADR and two
      implementation contracts]** ADR-0026 (per-stream jsonb columns, never
      a new table, the GDPR-manifest asymmetry stated as the mechanical
      reason); SPEC-0085 (storage redesign) and SPEC-0086 (read floor) both
      committed with empty `## Results` before any implementing code.
      Commits: `471aede`, `a6495bb`, `ce5f7f1`, `8fc551f`.
- [x] **[2026-08-24, Phase 1.3 Plan 01 — the falsifiable gate, the
      vocabulary, the read-model ADR]** `ABSENT_BY_RECORD`'s resurrection
      check widened to cover TYPE names, not just properties, BEFORE
      recording the 25 declared-but-unseen combat-log types (D-24's
      ordering rule); READ-01…READ-15 minted; ADR-0025 (the three-column
      read model) recorded before any implementing code exists. Commits:
      `084f32a`, `43b37f9`, `db82f11`.

- [x] **[2026-08-23, Phase 1.2 Plan 07 — packages/ui boundary applied,
      `full` scope] The report's presentational pieces land where a second
      platform can reuse them.** Founder token `full` (Task 1
      checkpoint, against the executor's own `primitives-only`
      recommendation): the finding row (`InsightCard`), the verdict band
      and findings band containers (`VerdictBand`, `FindingsBand`) and the
      stat-strip container (`StatStrip`, `StatCell` itself already shipped
      under SPEC-0062) all moved into `packages/ui` — this repo's first
      `apps/web` → `packages/ui` component migrations
      (`01.2-PATTERNS.md` § No Analog Found). Each inverts its two barred
      dependencies (`@dotacoach/core` domain types, `useUiStrings()`) into
      already-resolved presentational props; `ReportView.test.tsx` stayed
      byte-identical to the pre-move commit (`7bae25c`) across every
      commit. `packages/ui/CLAUDE.md` gained the migrated-vs-transcribed
      distinction the rule-of-three exemption never covered.
      `unusedComponents.test.ts`'s `IN_USE` list names all four. Commits:
      `ebf8400` (InsightCard), `c122f0a` (VerdictBand/FindingsBand/
      StatStrip), `b1a706a` (docs).
- [x] **[2026-08-23, Phase 1.2 Plan 05/06 — Tier-1 report architecture
      rebuild, CLOSED] «Все навалено на кучу» structurally impossible on
      either navigation axis.** Plan 05: the founder `adopt`ed the existing
      `#/design` report lens with no amendments, then `approve`d the
      resulting written contract (`docs/specs/0083-report-information-architecture.md`,
      frozen `e96469f`) with one amendment — the damage-type decode
      reopened (see the Tier-0 ⓒ/vocabulary entry below). Plan 06 rebuilt
      `ReportView.tsx` into six labelled bands (verdict, notices,
      player-story, findings, episodes, focus); a finding is now a native
      `<details>`/`<summary>` row that expands IN PLACE, never at the end
      of the page, and states either its mechanism (why/action headings)
      or an explicit no-mechanism sentence; `useScrollResetOnRoute`
      resets scroll on a route-IDENTITY change (browser back/forward is a
      named residual, see the open line above). Floor delta ZERO by
      construction (no `packages/core`/`apps/api`/`services` file
      touched). Commits: `9ff08c3`/`e96469f` (spec), `9447b94`/`e43174e`/
      `5ccdfaa` (rebuild).
- [x] **[2026-08-23, Phase 1.2 Plan 03 — Tier-0 ⓐ, THIRD hit of the
      trade-blindness class, CLOSED] The laning cs@10 verdict withdrawn,
      not retitled a third time.** `pnpm probe:laning-trade` measured the
      `laningKills` trade-context predicate against
      `docs/specs/0082-laning-trade-context.md`'s pre-registered bar
      (3,175 matches, 11,904 core-role slots): base rate **73.1%**
      against a 0.70 ceiling and usefulness ceiling **69.0%** against a
      50.0% ceiling both FIRED — the predicate describes the game, not a
      decision. `laningLastHits` and `laneCsDiff` both withdrawn to bare
      cs@10 comparisons (the `945feda` shape: no verb of failure, no
      uncalibrated focus target), addressing the CLASS on both detectors.
      `.planning/REQUIREMENTS.md`'s own REPORT-01 body states a withdrawal
      of this shape satisfies it. Floor delta ZERO (observation-only
      detectors, neither ever carried a `Lesson`). Commits: `01b89da`
      (spec), `9af9759` (measured, verdict banked), `d66904b` (withdrawn).
- [x] **[2026-08-22, Phase 1.2 Plans 01/02 — Tier-0 ⓑ, «12:11 Tinker — від
      Tinker», CLOSED by two separate arms] A field-shape defect and an
      attribution defect, no longer conflated.** The self-attribution arm
      (Plan 01, `55b5c18`): `deathEvents()` in `map.ts` drops a
      self-attributed entry ONLY when doing so makes the array's length
      agree exactly with the vendor's own `deaths` scalar — a genuine
      self-kill (Pudge's Rot) survives because the arithmetic does not
      close for it. The length arm (Plan 02) was measured and REFUSED:
      `pnpm probe:death-events` found only 34/19,840 (0.171%) player-slots
      still disagreeing after the self-attribution arm ran — under the
      2.0% usefulness ceiling but below the pre-registered 100-slot
      necessity floor (`docs/specs/0081-death-events-shape.md`). Filed
      `gated` in `docs/ANALYSIS-ROUTES.md` (reopens on ordinary corpus
      growth, no new spec needed). `teamChronology.test.ts` pins BOTH the
      fixed and the still-broken shape deliberately, per
      `.claude/rules/frontend.md`'s "pin today's behaviour, including its
      gaps." Commits: `55b5c18` (self-attribution arm), `bff0d46`
      (length-arm measurement), `7c76994` (refusal banked), `c8c7dd3`
      (chronology regression).
- [x] **[2026-08-22, Phase 1.2 Plan 04 — Tier-0 ⓒ + vocabulary + damage
      shrug wording, CLOSED] The report's own completeness note moved out
      of the lesson band; «Подробиці» replaces «Розгортка»; the shrug
      bucket says what it does not know.** The `macro.data-coverage`
      finding now renders in its own bare `Callout`, keyed on its own
      presence rather than on `isThin` (survives the exact four-insight
      case a naive fold would lose). «Розгортка» renamed to «Подробиці»
      everywhere it appears in Ukrainian; the `breakdown` route id,
      `MatchViewId` union and URL grammar stayed byte-identical. The
      damage-shrug wording (`damageUnattributedHeading`/`damageUnattributedNote`)
      rewritten after `pnpm damage:summary` on 6 banked matches (0 vendor
      calls) — see the `ownershipCollector` paragraph above for the
      pooled 7.05%/26.93% figures this grounded on. Commits: `9732783`/
      `cabb9dc` (coverage-note slot), `0d10619` (vocabulary + shrug
      wording).
- [x] **[2026-08-21, 01-06 D-03/D-08 — laning.deaths trade-blindness, SECOND
      HIT, CLOSED] The withdrawal, not another retitle.** The 2026-08-18
      retitle («Ранні смерті: лінія грала без тебе») was still a causal claim
      a bare death count cannot support — his second catch 2026-08-20
      («розмінювався задля фарму і кілів мого кері… щось із цією метрикою
      явно не так») named the SAME blindness a second time. The trade-aware
      gate this row used to ask for never got built: the route that would
      have separated a deliberate trade from a mistake, `trade-outcome`,
      died on its own pre-registered bar first (`docs/DATA-VERDICTS.md`,
      SPEC-0079 §Results, kill rule (v) — coverage passed, power did not,
      `MDE_lift` 0.193 vs margin 0.10, no lift/sweep/control ever computed).
      With no join to referee "traded vs mistake", the honest fix is
      withdrawal, not a third wording — the `items.tp-discipline` precedent
      (D-08): a wrong claim withdrawn is worth more than a stat retained.
      Both major/minor titles (en+uk) now state only the count, and the
      `laningDeaths <= 1` focus — a bare-count target with no fire-rate
      derivation behind it (`.claude/rules/analysis-quality.md` category 3)
      — is no longer emitted; the player's own history already offers this
      exact goal, calibrated, via the focus catalog (SPEC-0017). The
      `attributedDeaths`-driven death-attribution lesson is untouched.
      `test(945feda^)`/`feat 945feda`/`fix 84a890d` (TDD: RED asserted the
      withdrawn focus and the new titles against the OLD code and failed for
      the right reasons; GREEN made it pass; the api ripple fix rebuilds
      `progressRoutes.test.ts`'s follow-through fixture off `macro.deaths`,
      the metric the same fixture now naturally surfaces).
      **`pnpm report:candidates` re-run, 2026-08-21, 29 s (`01-BASELINE.md`'s
      own run: 28 s, sha `d00ed43`) — ZERO delta on all four figures, and
      that is the expected, correct result: the withdrawn claim lived in the
      TITLE and an un-calibrated FOCUS, neither of which the coaching-rate
      or mechanism-rate metrics read (they classify on `kind` and
      `lesson.source`, both governed by `attributedDeaths`, untouched).**
      Coaching-rate corpus: baseline 428/1,633 (26.2%) → now 428/1,633
      (26.2%), delta zero. Coaching-rate covered: baseline 139/195 (71.3%) →
      now 139/195 (71.3%), delta zero. Mechanism-rate corpus: baseline
      258/1,633 (15.8%) → now 258/1,633 (15.8%), delta zero. Mechanism-rate
      covered: baseline 128/195 (65.6%) → now 128/195 (65.6%), delta zero.
      By-source, unchanged: matchup-knowledge 150, explicit-rule 82,
      episode-rule 78, death-attribution 15. §1 lesson: baseline 165
      (10.1%) → now 165 (10.1%), delta zero — `laningDeaths` fires
      `kind: "coaching"` on exactly the same reports as before, because that
      path runs through `attributedDeaths`, which this change never
      touched.
- [x] **[2026-08-16, ADR-0020 row 5 — the episode queue is COMPLETE]
      SPEC-0072 the 2D reconstruction — the episode moves, and the
      freeze-frames die with their replacement shipped.** Core `f5d3ca7`
      (the builder: window [t−30, t+5] clamped, tracks normalized on the
      measured band, `missingHeroIds` stated never silent, marks
      death/burst-start closed union, `trackPositionAt` interpolation with
      4 s staleness; `lastKnownAt` + `MAP_COORD_*` moved to
      `analysis/positions.ts`, all consumers re-pointed), api `99f916b`
      (`GET …/reconstruction` — 0 vendor calls, episodes from the SAME
      `episodesForMatch` assembly composeReport uses, coverage
      ok/no-positions/no-match, `reconstruction_viewed` on ok), web/ui
      `9c4cc56` (the rAF player collapsed inside episode cards;
      `ReconstructionMap` in tokens generalizes the dead `FreezeFrameMap` —
      faded/dead dot states), removal `1f74993` (SPEC-0021 layer GONE:
      route, section, builder, «frames» match view, i18n, the
      `report:candidates` line; funnel slot renamed `reconstructionViews`;
      «Хронологія» pairs killers from the report's OWN episodes — one fetch
      fewer, parse-covered matches now pair too; golden capture pin
      re-pointed; `dota-client` gained the per-package `testTimeout` after
      a measured turbo flake). Founder format decisions in-session: 30+5 s
      window, schematic tokens-only map, delete-in-the-same-wave.
      `report:candidates` re-run: **399/1625 (24.6%), mechanism 227 — byte
      for byte the morning's numbers; delta ZERO**, as a view layer must
      be. No migration; GDPR untouched. Quiz block queued
      (`docs/QUIZZES.md`).
- [x] **[2026-08-16, ADR-0020 row 4] SPEC-0071 progress surface v2 — the
      curated catalog and the metrics table, and the player can finally SEE
      the rows their verdicts are computed from.** Core `aacb418` (catalog
      groups «загальні» + pos1–pos5 with curated per-position descriptions in
      both locales — browse-only is STRUCTURAL, an entry outside the
      selectable groups carries no `offer` at all; the metrics-table module
      with aggregates/coverage rendered client-side over the FILTERED visible
      rows; `median` extracted to `analysis/stats.ts` on its third private
      copy), api `46923b7` (GET `/api/players/:id/metrics` — 0 vendor calls
      by construction: no history top-up, deep metrics only from
      already-cached payloads via bulk `hasMatches`; `FocusStore.listAll`;
      the interval join `chosen_at ≤ start < cleared_at`), web `ac124c5`
      (grouped catalog; the table with period/position filters, aggregate
      header with `n=` per metric, honest empty cells, rows linking to
      `#/match/<id>/report`). No migration; GDPR manifests untouched. Founder
      decisions in-session: all positions visible / match rows + aggregate
      header / WK pos3 is the whole hero pool (recorded for the KB content
      wave). **The find of the wave, repaired in `46923b7`: `deps.focuses`
      was never wired in `buildApp`, so SPEC-0017 §F's chosen-focus tracking
      was DEAD on the live path** — progress kept judging the report focus
      after the player chose their own; one line + a route test through the
      real wiring, recorded in both specs. The wave DOES touch
      `packages/core/src/analysis` — only by moving `median` to
      `analysis/stats.ts` (byte-identical, rule of three) — so the duty ran:
      **coaching-rate 24.6% (399/1625), §1 mechanism 164 (10.1%); mechanism
      14.0% (227/1625) corpus / 51.9% (97/187) covered, by source unchanged
      (`episode-rule` 5)**. The wave's own delta is ZERO by construction;
      the +3 coaching reports against the 08-15 record (396) carry a
      byte-identical mechanism split, i.e. coverage banked between the two
      measurements (the 08-15 ops' second acquisition pass is the plausible
      carrier), not a source — recorded, not explained away. Quiz block
      queued (`docs/QUIZZES.md`).
- [x] **[2026-08-15, ADR-0020 row 3] SPEC-0070 composition v2 — the report
      speaks in episodes, and the floor moved by the honest path.** Core
      `01c9f19` (verdict insights through the new `{rule}` render ref —
      shipped rules append-only per the SPEC-0051 tombstone rule; verdicts
      lead their severity group and the narrative; **coherence rule #1**
      drops the kill-participation strength beside a death verdict — the AM
      contradiction dead by construction; the fallback strength REMOVED;
      `Report.episodes` capped at 4, rule-fired first then by price), api
      `b0e694b` (ONE assembly in `composeReport` — the live path, eval and
      `report:candidates` inherit the wiring because all three call it;
      end-to-end route test serves a Slark verdict in uk), web `121be35`
      (episodes region with honest absence; the two focus cards collapse to
      one line — «Прогрес і фокус» keeps the full card), gates `04588e2`
      (eval's `minStrengths` 1 → 0 — it demanded the fabrication the spec
      removed — schema doc updated same commit; the flaky-timeout filler
      closed with per-package `testTimeout: 30_000`). **Measured, the full
      pair: coaching-rate 394 → 396/1625 (24.4%) — the FIRST move from a
      new teaching source since the tier-3 detectors; mechanism 224 → 227
      (14.0%) corpus and 94 → 97/187 (51.9%) covered — +1.6 pp toward the
      Phase C 60% gate; by source `episode-rule` 5.** `pnpm eval`:
      deterministic gate PASS (judge signal 3.65, 3 drops >0.3 — a signal,
      quoted not hidden). Next: progress surface v2 (row 4), the KB content
      wave, the 2D reconstruction (row 5).
- [x] **[2026-08-15, ADR-0020 row 2] SPEC-0069 knowledge base v1 — the LOOP
      shipped the day it was approved, and its own validation killed the
      first illusions.** Machinery `9523e3c` (rule = DATA over a closed
      condition vocabulary; status ladder structural; `episode-rule` joins
      the LessonSource union; `mapHalfOf` shares the river with `regionAt`),
      probe `1c194be` + `42428c9` (`pnpm probe:episode-rules`, bars
      pre-registered, `conditionsEvaluable` keeps coverage gaps out of the
      shares), hybrid rework `90b2e68`, ship flip after the founder's
      in-chat review. **The first validation pass killed ALL FOUR drafts —
      three with the OPPOSITE direction** (Divine dies more accompanied
      76.2%/67.9%, more deep-alone 9.5%/5.8%, more chain-controlled
      62.5%/22.0% — SPEC-0057 §C at the rule level): **death-shape frequency
      measures the enemy's quality, not the victim's mistake** (DATA-VERDICTS + ROUTES killed row). Also measured: the Immortal etalon holds ZERO
      positional episodes, permanently (2024-25 leaderboard sample predates
      capture) — `public:DIVINE` (247 episode matches) is the reference.
      **Founder decisions, in-chat on the numbers:** the HYBRID basis
      (mechanics rules ship on the matchup-card foundation — relevance
      trigger, datafeed/lobby provenance, founder review, bracket claims
      BANNED from text by a content test; behavioral claims keep the etalon
      bar), `farming-deep-alone` KILLED rather than reworked (its trigger
      marks behavior higher brackets do MORE), and «затверджую всі три» —
      AM ×2 + Slark shipped with `founderReviewed`, plus the AM spike (phase
      reaches 452 episodes) and the 5-term glossary. Floor pair **394/1625 ·
      224/1625 — delta ZERO**, as a wave with no report-path consumer must
      leave it. Next: композиція v2 renders verdicts and re-runs the floor.
- [x] **[2026-08-15, ADR-0020 row 1] SPEC-0068 death episodes v1 —
      IMPLEMENTED the day it was approved, and the facts layer reproduces its
      references to the unit.** `bda6a57` (EpisodeFacts vocabulary in core +
      the one extraction in api, 20 fixtures) + the migration commit
      (`match_episode_facts`, this wave's one migration) + `adaa611`
      (`pnpm probe:episodes`, both GDPR manifests decided) + the closing
      commit. **96,833 episodes over 1,126 matches banked** (anchors: derived
      1,102, cached-match 24; 63 matches carry no anchor in any input).
      Reproduction, the spec's own bars: SPEC-0057's corpse rejection came
      back **369 TO THE UNIT** once the 4 matches acquired this same day are
      netted out (381 − 12, over their 338 new deaths — and 16,642 − 338 =
      16,304, that spec's death count exactly); the control tail pools to
      ~11%, which IS the 192-match figure (SPEC-0049's 9.6% was 142/1,474 on
      the original 16 — the probe now names both anchors); `goldLost` pairs
      on 1,575 episodes through the unchanged SPEC-0067 join; downtime is
      MEASURED (the position-sample gap — it tracks the death-timer curve,
      and ~0 s marks reincarnation/Aegis). Forward factors reach 17.2% of
      episodes — the corpus's history, not a defect: every new acquisition
      carries the full set. **coaching-rate 394/1625 (24.2%) and
      mechanism-rate 224/1625 — delta ZERO**, as a facts layer with no
      report surface must leave them. Two honest flags recorded where they
      belong: the `visibleTo*` semantic (whose visibility?) is an OPEN
      question in DATA-VERDICTS with a 97.8% base-rate warning on the
      surprise factor, and the unfarmed estimate prices dead time at a GPM
      the deaths already depressed (quiz Q1). Next: SPEC-0069.
- [x] **[2026-08-15] The gold a death cost is REAL, and there is nothing to
      compare it against yet** — SPEC-0067, `048ccc8` (the parser extraction)
      → `634d779` (the wire and the read edge) → `a46d003` (the pre-registered
      alignment in `core`) → `11770d3` (the probe and its no-consumer pin) →
      this commit (the report and the doc sweep).
      **§A SHIPPED and VALIDATED — the first source of this queue to survive
      its own gate.** `m_iGoldLostToDeath` is the first key we read of the
      ~1,285 on `CDOTA_DataRadiant`/`Dire`, banked as the wire's own positive
      STEPS rather than as per-death deltas, because pairing is a judgement
      with a tolerance and a judgement baked into a bank cannot be re-derived
      once the `.dem` expires (ADR-0013). **1,289 of 1,299 steps pair with a
      banked hero death of the same hero — 99.2% against a pre-registered
      ≥99%** — at a residual of **0.000 s p50 and 0.033 s p95**. The counter
      steps on the death tick itself.
      **The seating is PROVEN, not assumed, and that is the half worth
      keeping.** `m_vecDataTeam` is a per-TEAM array of five, so a team→slot
      join is unavoidable; `censusExclusionProbe.ts` has assumed Radiant 0–4 /
      Dire 5–9 for weeks with nothing checking it. The same pairing with the
      halves swapped scores **9.4%**. A validation that tests one hypothesis is
      not a proof, and the two-sided form is what turns a hypothetical 0% into
      a diagnosis.
      **The ±5 s window turned out not to be the question.** The pre-registered
      sweep is FLAT — ±1 s scores the identical 99.2% as ±10 s. Pre-registering
      the tolerance is what makes that a finding rather than a choice, but the
      honest reading is that this is an EXACT join, and no future spec should
      inherit a ±5 s habit from this one.
      **§B.2 died on kill rule (ii), which is a coverage fact and not a fact
      about the game.** The reachable population is entity state, so it is
      exactly the **16 `.dem` files on disk, all `public:HERALD_GUARDIAN`** —
      no banked combat-log row can recover this field, and `replay:acquire`
      deletes each replay after parsing it. Six cells clear the 100-death
      minimum, all in one bracket; the best cell outside it is `crusader|2400`
      with 35, **65 short**. §C is unwritten and `economy.gold-lost-to-death`
      does not exist. **The minimum was not lowered and no global median was
      substituted**, which is the whole content of the rule.
      **The shape is banked and waiting**: gold lost per death rises 26 → 418
      (p50) from minute 0–5 to 40+, and **185 of 1,474 deaths (12.6%) carry no
      step at all** — the empty pocket, reported as a distribution because it
      is the other tail of the same quantity and never a join failure.
      **Two things measured that nobody asked for.** All ten unpaired steps are
      PRE-HORN (clock −25 s and −5 s, 13–19 gold) on matches whose death stream
      holds no death before 0:45 — they stay in the denominator, because
      excluding them after seeing the data is the post-hoc filter
      pre-registration exists to stop, and «what moves this counter before the
      horn» is handed on as an open question. And the `CDOTA_Data` prefix the
      spec names takes **eleven entities across four classes**, not the two it
      says — kept as written, because the census had already measured that none
      of the four carries `m_hOwnerNPC`/`m_hOwnerEntity`.
      **`pnpm probe:attribution` is byte-identical before and after:
      186,792/188,168 (99.269%)**, and the sharper instrument agrees — the
      per-match `ownedUnits` count of all 16 re-parsed rows matches its
      pre-change value exactly, one by one. `pnpm replay:reparse-local`:
      **re-parsed 16, failed 0, deleted 0, replays KEPT.**
      **`report:candidates` was deliberately NOT re-run** (the SPEC-0064/0065/0066
      precedent): nothing under `packages/core/src/analysis` changed, so the
      coaching-rate and mechanism-rate deltas are ZERO **by construction** —
      still **coaching 24.2% (393/1621)** and **mechanism 13.7% (222/1621)
      corpus / 50.3% (92/183) of the tier-3-covered reports**. Read it the
      SPEC-0054 way: a report that gains no insight already sits in the
      denominator as a zero, so «the rate did not move» is evidence about the
      corpus, not proof that nothing shipped. _(Corrected during the docs-sync
      review, and the slip is worth naming because the rules file goes out of
      its way to prevent it: the first draft quoted «§1-mechanism 10.1% (164)»,
      which is a THIRD metric — the `laning.deaths` insight id — and not the
      mechanism-rate at all. Quoting it as half of the required pair would have
      understated the honest number by 3.6 pp while looking more conservative.)_
      **Two things the next spec inherits.** (i) The recorded **99.054%/504**
      attribution figure is STALE — the corpus is 1,166 parsed matches and the
      rate is 99.269%; four files still quote the 2026-08-06 number. (ii)
      `pnpm probe:attribution` now OOMs on the default heap, because it selects
      every derived row's full `raw` at once and those payloads carry ~28,000
      damage entries each since SPEC-0045; it runs under
      `NODE_OPTIONS=--max-old-space-size=12288`. Both logged as open items above.
- [x] **[2026-08-15] The `behavior` bitmask DECODES — and the finding it
      unlocked does not exist** — SPEC-0066, `1d3c1cb` (the pure window/bit
      helpers plus their 16 unit tests) → `f669daa` (the probe) → this
      commit (the report, the kill and the routes/EVENT-SOURCES closure).
      **Nothing shipped: `packages/core` and `packages/dota-client` are
      untouched, §C is unwritten, and there is no detector, insight id, i18n
      key or migration anywhere in this wave.**
      `pnpm probe:save-item-window`, **0 vendor calls** — no vendor client is
      constructed in the file, which makes that structural rather than a
      promise — nothing written, and deterministic (ascending `matchId`, no
      randomness drawn anywhere).
      **§A PASSED and it is the asset that survives: `bit 2 ∨ bit 3`, 96.3%
      agreement with the pre-registered 1.0% noise floor and 95.9% without
      it** (quote the pair; both clear 95%, so the verdict does not depend on
      which half is read). FP 0 — the decode never calls activatable anything
      192 matches saw nobody activate, and all eight errors are the other
      way, which is what an under-powered corpus looks like against a correct
      rule. 325 candidates were tried (every single bit and every two-bit
      disjunction over the whole snapshot). `item_ultimate_scepter` — the
      contradiction the spec named in advance — was the ONLY key the floor
      reclassified (2 of 644, 0.3%). **`docs/VENDOR-INVENTORY.md` row 18's
      open half is closed from data, with no bit named from memory.**
      **§B KILLED it, and not narrowly. K1 cleared its floor at 80.1 per 100
      covered reports (1,538 of 1,920 player-matches, 10,717 deaths, median 7
      per firing report) — which is the warning, not the result: a finding
      that fires on four reports in five is wallpaper.** K2 came back
      **−1.3 pp stratified / −0.2 pp unstratified against ≥ +10 pp**, and the
      sign survives NONE of the three controls: the gap sweep flips at 3.0 s
      (−1.0 / −1.3 / **+0.1**), the phase match flips and its strongest cell
      is **−10.2 pp after 30:00**, and 103 heroes come back weighted −0.4 pp,
      positive on 63 — SPEC-0053's 23-of-47 coin flip in a second costume.
      **The number that explains all of them: non-activation is 98.7% in the
      windows that killed people and 99.0% in the ones they survived.** Both
      arms sit against the ceiling, so there is no variance for a control to
      separate. That is a THIRD distinct failure mode — 0064 was a right
      answer with no reach, 0065 a real difference a placebo reproduced, this
      one a degenerate measure — and it is why «lower the bar» was never
      available here.
      **`report:candidates` was deliberately NOT re-run** (the SPEC-0064/0065
      precedent): nothing under `packages/core/src/analysis` changed, so the
      coaching-rate and mechanism-rate deltas are ZERO **by construction** and
      there is no figure to quote. Thickness is back to having no named fix,
      for the fourth time.
      **Two things the next item spec inherits.** (1) **The p90 ≤ 14
      anti-toggle rule excludes the canonical save items** — Force Staff 15,
      Mjollnir 15, Glimmer Cape 21, Lotus Orb 25 — including the very item
      the arc was named after, and the obvious explanation is MEASURED AND
      FALSE: the excluded keys' median datafeed cooldown is 16 s against 18 s
      for those that stayed, so it is not a cooldown proxy. What it separates
      is unknown. (2) **The family the four written conditions actually
      select is consumable-heavy** — 4 of 8 keys are consumables and 3 carry a
      datafeed cooldown of 0 (tango, clarity, flask), where E2 can never
      exclude a window and E1's «bought it earlier» keeps counting an item
      that was consumed. Possession without consumption tracking is the
      binding limit, and it is not banked.
      **Deviations, all recorded inline in the spec as `_[implemented as: …]_`:**
      `timeSeconds` rather than the `clockSeconds` the data table names; E2
      («off cooldown») read at the WINDOW'S START rather than before the death,
      because the literal wording — inherited from SPEC-0049's death-anchored
      window — makes non-activation a tautology and the lift identically zero
      in both arms; the pairing rule dropped on «never» (zero pairs) with no
      invented share; bits enumerated over the whole snapshot per §A step 2;
      local 900/1800 phase buckets rather than `phases.ts`'s 600/1500; and the
      labelled set recomputed on today's bank (founder decision) — **it
      reproduced 2026-08-12 exactly, 219/156/271, which is itself the
      measurement that the forward item streams have not grown by one match**.
      Cohort split: **192 of 192 are `public:*`, not one is the founder's own**
      — the spec predicted that from our operating history and the probe
      printed it rather than letting the prediction stand as evidence.
      Quiz queued below; the §B.1 family review was NOT held and no longer
      matters, because the form died before the list could gate anything.
- [x] **[2026-08-15] Phase linkage measured and killed — the flip window is
      decoration** — SPEC-0065, `ec91f1d` + `eb11054` (the probe) →
      `ebf273f` (the report, the kill and the routes/EVENT-SOURCES closure) →
      `6c241cc` (the self-review fix: a match with no death stream is excluded
      rather than read as zero, which re-drew the placebo to 1.30× without
      touching T, C or the verdict).
      **Nothing shipped: `packages/core` and `packages/dota-client` are
      untouched, §B is unimplemented, and there is no detector, insight, i18n
      key or mapping anywhere in this wave.**
      `pnpm probe:phase-linkage`, **0 vendor calls** (`pnpm corpus:stats` has no
      row at all for the day), nothing written, and **deterministic** — two
      consecutive runs are byte-identical, which is what the seeded placebo draw
      is for.
      **The bars, all fixed in the spec before a number existed: lift 1.28×
      against ≥1.5× (FAIL) · n 93 and 149 against ≥30 (pass) · terciles 3 of 3
      (pass) · placebo 1.30× against <1.2× (FAIL) → rule (ii).** The placebo is
      the one to remember: **a randomly-placed window of the same length in the
      same match reproduces the lift to the second decimal**, so T's extra
      deaths are about how often that player dies in a game they lose, not about
      the moment the lead flipped. The mirror pair («програв лінію, виграв
      файти») is **0.94×** and, per the founder's Q1 decision, could not have
      rescued it anyway.
      **`report:candidates` was deliberately NOT re-run** — the SPEC-0064
      precedent: nothing under `packages/core/src/analysis` changed, so the
      delta is ZERO by construction and there is no coaching-rate, §1 or
      thickness figure to quote. The thickness line above is updated to say it
      is back to having **no named fix**, for the third time.
      **The pre-registered 95% fallback FIRED and that is a finding in itself:**
      only **896 of 1,142** covered matches (78.5%) resolve to a side, because
      **`TIE` is a real vendor verdict on 1,548 field values** — a fifth of the
      population genuinely had no lane winner, and the bar had been written as
      if non-resolution meant absence. So cs@10 voted. The probe prints BOTH
      definitions in full and they agree (vendor verdict: 1.23× against a 1.21×
      placebo), so the verdict does not rest on which one voted.
      **What survived the kill, and it is worth more than the direction was:**
      the §A.0 census settled that «the deep block» is **three groups with
      different reach** — lane outcomes **1,310**, `radiantNetworthLeads`
      **1,143**, `deathEvents`/`killEvents` **1,142** of the founder's 1,621
      (526/1,237 public and 300/300 high-mmr for all three) — the five-member
      lane-outcome enum is now transcribed rather than guessed, and **STRATZ's
      death and kill positions sit on the playback grid** (p1 66/70, p99
      188/182 against 60/196, over 167,396 and 160,904 positions), so a
      position-based detector on the DURABLE cache needs no probe of its own.
      **The rule it leaves behind** (now in `ANALYSIS-ROUTES` killed and
      `EVENT-SOURCES`): a window defined by the net-worth curve is nearly a
      restatement of the match result — **95.7% of lost-game cells carry one
      against 34.9% of won-game cells** — so «localise a window, then count
      inside it» does not turn a state into an event, and any later window
      finding needs a same-length placebo beside it.
- [x] **[2026-08-13] The role referee ran and its own bars killed it** —
      SPEC-0064, `436cbd3` (the probe) → `ca2da92` (the report, the kill and
      two review fixes). **The 203 stay skipped.**
      `pnpm probe:role-source`, 263 OpenDota calls — exactly the pre-registered
      ceiling, sequential at 2.5 s, all through the daily budget, 0 failures,
      not truncated.
      **BAR 1 PASS · BAR 2 FAIL · BAR 3 FAIL**, so no source is adopted, §B is
      unimplemented, no table exists, `packages/core` is untouched — and
      `pnpm report:candidates` was deliberately **not** re-run, because nothing
      changed and there is no delta to quote.
      **BAR 3 is the fatal one: 20 of 203 (9.9%) against a 50% bar**, because
      `od_data.has_parsed` is **false on 184 of the 203**. On the confident side
      the same silence: **455 of 600 player-rows carried no `position_est`, all
      455 on unparsed matches**. This is the **SPEC-0022 result reproduced on a
      second vendor** — a vendor is quiet about a match because nobody parsed
      it, and both vendors are quiet about the _same_ matches. The spec named
      this outcome in advance as the likely one, which is why 11 minutes of
      calls was the right price to pay for it.
      **BAR 2 failed on SAMPLE, not on accuracy, and it is still a FAIL.** Every
      position supplied exactly **28** rows against the pre-registered minimum
      of 30: a parsed match yields 2 rows per position and **14 of the 60
      confident matches were parsed — the bar needed 15**. The per-position
      rates printed (96.4/100/96.4/96.4/96.4) are recorded as observations and
      are **not** a bar result; reading them as one is the re-read the kill-rule
      forbids. It changes nothing either way — BAR 3 refuses adoption alone, and
      a bigger sample would grade BAR 2 without moving the reach by one match.
      **What is worth keeping:** where the source speaks it is _right_ — **97.1%
      (136/140)** and a diagonal confusion matrix with 4 off-diagonal cells, no
      systematic off-by-one and nothing outside 1–5. So `position_est: n → posN`
      is confirmed as the **vocabulary**; the source's problem is reach, not
      meaning. A future spec may cite that instead of re-measuring it.
      **Two facts for whoever comes next:** `has_parsed` is a good predictor of
      the role fields, not a guarantee — one match served them with the flag
      false; and the 203 are the **founder's own cohort**, so this was always
      about what the floor metric sees, never about what a beta tester sees.
      Source (b) `m_iStartingPosition` is the remaining named option (spec
      non-goal 4) and, with 16 replays on disk, can only ever referee.
- [x] **[2026-08-13] The rest of the design system moves into `packages/ui`** —
      SPEC-0062, `db60b7e` (the rule of three) → `3ed4a93` (the six the screens
      use) → `382b5e9` (the remaining eighteen). Twenty-four components, seven
      to thirty-one in the package.
      **The rule had to change first, in writing, in both homes** — the founder's
      «все пригодиться» collides head-on with «a component earns its place on
      the third duplication», and porting twenty unused components is the exact
      thing that rule forbids. The amendment is narrow and names its source:
      the rule guards against INVENTING an API from one use, and a
      transcription invents nothing.
      **The mark is a test, not a promise** (`unusedComponents.test.ts`): it
      fails if an unused component lacks the «no screen uses this yet» line, if
      an in-use one still carries it, or if a file is on neither list. Only
      `ThemeToggle` of the six group-(a) components had a consumer on landing.
      **What the port had to CHANGE rather than copy, each for a rule already in
      `packages/ui/CLAUDE.md`:** `ThemeToggle` lost its `localStorage` and
      `documentElement` access to the app; `ProgressBar` gained `role` and its
      aria values; `Input`'s hint left the label wrapper (inside it, it becomes
      part of the accessible NAME — measured); `Tag` stopped nesting a button
      inside a button; `Tooltip` opens on FOCUS, not hover alone; `DataTable`
      became a real `<table>`, because a grid of divs tells a screen reader
      nothing about which column a figure is in; `NavItem`'s active marker is a
      border, since an arbitrary shadow utility is the trap SPEC-0063 gates —
      and writing that class in a COMMENT was enough to make the gate fire.
      **Two corrections to circulating figures:** `Pagination` has a file now,
      so its non-goal's own condition («until the design system actually
      contains it») was met and it is in; and one acceptance line is unmet on
      purpose — see the Founder queue.
- [x] **[2026-08-13] The match page's other three views, and the report's
      states at full size** — SPEC-0061, `7d04058`.
      «Хронологія» · «Розгортка» · «Стоп-кадри» join the view row; «Кімната»
      does not, and a test NAMES the four ids so it cannot arrive before its
      spec. The frames and the damage table MOVED out of «Звіт» (founder, in
      session) instead of being drawn twice. The stat strip the mockup draws is
      NOT built (founder, in session): `Report` carries none of those numbers
      and `measuredFacts` is barred — four placeholder cells on a SUCCESSFUL
      report would read as breakage.
      **`MIN_INSIGHTS` is now exported from `analyze.ts`** rather than copied
      into the view: the spec's argument was that screen and engine must agree
      by construction, and a copied `4` cannot. The two COUNTS still differ —
      the engine counts substantive insights and then pushes the coverage note,
      so a three-finding report lands at four — which is written into the spec
      with its boundary case rather than left to be rediscovered.
      **What review caught is the defect the spec exists to prevent, in a form
      the spec had not imagined.** The timeline paired a killer to a moment
      whenever a freeze-frame stood at the same SECOND, and seconds are shared
      between findings: `mid.farm-flatline` marks the start of a window a death
      plausibly caused, so a frame there would have printed «джерело урону»
      beside «Фарм зупинився». The spec warned about two lists inside ONE
      insight; the same defect was available BETWEEN two. Fixed with
      `DEATH_INSIGHT_IDS` in core, beside the detectors that fill those
      timestamps, and pinned by a test with a colliding second — the only way
      it shows up.
- [x] **[2026-08-13] The light theme gets a switch** — SPEC-0063, `247e220`,
      on `db60b7e` (the rule of three), `91e0d10` (two ramp steps) and `3ed4a93`
      (the six components).
      A theme nobody can switch to is a theme nobody has checked: `theme.css`
      had carried a complete `[data-theme="light"]` block since SPEC-0059 and
      nothing in the app wrote the attribute. `ThemeProvider` mirrors
      `LocaleProvider` line for line; the toggle landed in the shell's generic
      `actions` slot and `AppShell` needed no change, exactly as SPEC-0060
      predicted when it refused to name that slot `themeToggle`.
      **Both gates were checked against a mutated copy before being trusted** —
      a gate nobody has seen fail is a comment. Smuggling `--radius-art` into
      the light block makes the parity test name it; adding a `shadow-md`
      anywhere in either tree makes the depth test name the line. The negative
      lookbehind in the second one is load-bearing: `theme.css` names
      `--shadow-*` in the comment explaining why the glows are not shadows, and
      a gate that failed on its own explanation would be deleted within a day.
      **What the review caught, and it was real:** `ProgressBar` announced
      `aria-valuemax="1"` for `max={0}` — the divide-by-zero guard had leaked
      into what is announced, and "0 of 0" is a state this product genuinely
      has (no frames captured). The test covering that case only checked
      `aria-valuenow`, so it was green.
      **Outstanding and deliberately visible:** the manual walk. It sits in the
      queue above rather than being quietly claimed here.
- [x] **[2026-08-13] The navigation becomes surfaces, and the shell moves to
      `packages/ui`** — SPEC-0060, `d2b4af6` (spec) → `3b2cd05` (the swap), via
      `fe92404` (`AppShell`), `09ae766` (the dictionary) and `996d44a` (the
      extraction). Top-level navigation is the three surfaces and nothing else;
      a match is an address with a view row; the container is 1080 and the four
      `max-w-2xl` mains are gone. Four founder decisions in session: 0060 alone
      this session with 0061/0062/0063 as drafts; `#/focus` folds into
      «Прогрес і фокус» while `#/learn` stays a rail link; the wordmark stays on
      the existing 11px/.16em tokens; «Підписка» shows capture coverage and no
      invented plan.
      **Two facts the work measured, and both close questions rather than open
      them.** The 12px/.18em wordmark that the brief treated as a live conflict
      exists only in `sketch-Overview.dc.html` and `sketch-Match-Room.dc.html`
      — pre-token files still naming Archivo and Instrument Serif, the two
      Cyrillic-less faces retired the day before. Every current screen, the
      founder's own `Shell.dc.html` included, already draws it through the
      token, so there was never anything to reconcile. And the design system's
      readme now grades **22** components as proposals, not 18 (`Textarea`,
      `Breadcrumbs`, `Pagination`, `Link` were added; `Pagination` has no file),
      while the four drawn screens use only **11** distinct components — which
      is what turned SPEC-0062's «port all 26» into an ordered plan with six
      screen-verified components first.
      **The verification note that expired with this work:** `max-w-[1080px]`,
      `pt-11` and `dc-grain` were preview-only purely because `index.css`
      carries `@source not "./design"`. They are ordinary production classes
      now, and the build was checked the other way round — the escaped
      `.max-w-\[1080px\]` IS in `dist`, which is what proves the `packages/ui`
      emission path still works end to end. `dc-hairline-grid` and every preview
      fixture stay out, and `DesignPreview` is still absent from the bundle.
      **Two guards added because moving code is how decisions get lost:** the
      freeze-frames-above-damage order is asserted by document position and
      mutation-checked (flipping the JSX turns it red), and `App.test.tsx`
      finally resets `window.location.hash` between tests — it never did, and
      picking a match now navigates, so the first such test would have poisoned
      every one after it.
- [x] **[2026-08-13] «Terminal Editorial» is in the code — a token layer,
      and two of its three typefaces could not spell Ukrainian** — SPEC-0059,
      `066e6f8`. The design track's stated trigger («ця мова фінальна») was
      pulled by the founder in session; scope, type and delivery were his three
      decisions: tokens + `packages/ui` (not the screens), Playfair Display +
      Inter, self-hosted `woff2`.
      **What the port measured, and it is the part worth keeping:** verified
      against `METADATA.pb` in `google/fonts`, **Instrument Serif** (the serif
      on all nine drawn screens), **Newsreader** (the serif the design system's
      own readme substituted for it) and **Archivo** (all body copy) carry
      `latin, latin-ext` and no Cyrillic. The default locale is `uk`, so every
      Ukrainian verdict in those mockups rendered in a system fallback — **the
      founder had been approving the fallback**, and neither the readme nor
      nine screens caught it. Only JetBrains Mono survives unchanged. Rejected
      with reasons recorded in the spec: Prata (closest to the drawn look, no
      italic at all) and Literata (widest coverage, too calm at 52px).
      **Second thing measured rather than assumed:** Tailwind v4 INLINES a
      `--shadow-*` value into the utility it generates, so the ported
      light-theme glow override would have been dead code that looked live.
      The glows are plain custom properties behind `@utility`; colours do not
      have this problem (`.bg-panel` compiles to `var(--color-panel)`).
      Caught by building and reading `dist`, not by a test — which is also how
      the 2026-07-28 purge trap was caught, and the reason the build check is
      an acceptance criterion rather than a habit.
      Shipped: `packages/ui/src/theme.css` (the whole language, light theme
      ported but not switched on), six components repointed at tokens, ~130
      palette classes swept out of `apps/web`, radius to 0 everywhere except
      hero art, three inline copies of `Card` replaced by the real one, page
      titles and finding titles to the serif. Three new guards where there
      were none: the theme `@import` beside the `@source` line, `index.css`
      free of any URL scheme, and `designTokens.test.ts` failing on a literal
      palette class in EITHER tree. `pnpm lint`/`typecheck`/`test` green
      (1665 tests); the built CSS carries `#0d1210`, `#7dff9b`, `#2c5f3d`.
      **The fonts landed the same day** (`apps/web/FONTS.md`): eight variable
      `woff2`, **241 180 bytes (235 KB)** total, well under the 400 KB line the
      spec set, and the build resolves all eight. One measured fact worth
      keeping about the `unicode-range` split: it saves 52 008 bytes for a
      LATIN-only reader and nothing for the default locale, because digits,
      `MATCH 8865035960` and every mono label live in the Latin range — this
      product puts a number in every sentence by rule, so a Ukrainian page
      always loads both halves. The one gap left is the check nothing automated
      can make: whether **ґ є і ї** actually draw in Playfair/Inter, which is
      precisely the check whose absence produced this spec.
      **Shipped alongside: `#/design`**, a dev-only preview that renders the
      ported mockups in the real app on the real tokens, with the frozen
      `dumpCase` report for 8865035960 — the shell, the report lens and the
      timeline (direction 1c). It found its own defect and that is the part to
      remember: `lazy(() => import(…))` emits a production chunk regardless of
      the runtime route gate, so the first version put `DesignPreview-*.js`
      into `dist` with every mock number in it, unreachable but present —
      while a test that only checked for the lazy import passed. The gate now
      sits on the `lazy()` call site and the test checks `dist` itself. Named
      cost: +2.9 KB of CSS in production, because Tailwind scans `src/design`
      in both builds and excluding it would leave the preview unstyled in dev.
      **The probe's own verdict, recorded because it is not the flattering
      one:** the round trip it was defined by never happened.
      `list_comments` on «DotaCoach — Screens» returns **zero comments** — the
      "Send to Claude" loop has not fired once. The port arrived through a
      direct ask in session instead. The MCP read path is real and carried
      everything this spec needed; the comment loop is unproven and should not
      be described as working.

- [x] **[⭐ 2026-08-13] `damageSource` IS Valve's attribution, and the damage
      view now credits by it** — SPEC-0058, `f83ef90` (the name map, extracted
      and measured before anything was rewritten) → this commit. **112/160 →
      123/160** hero rows landing EXACTLY on Valve's own `m_flHeroDamage`, and
      no match worse; the per-match vector matched the spec's pin exactly, both
      before and after the rewrite. Verified by hand on 8916184791 — Shadow
      Shaman 6,640 = 3,843 own hand + 2,797 through his wards, buildings
      13,501, Spectre's named −119 untouched at 15,772 — and on 8916184844,
      where all four illusion-flip heroes land on the referee to the unit (Axe
      70,381, Phantom Lancer 31,429, Dark Seer 43,250, Grimstroke 39,174),
      because a replica now pays its OWNER instead of the hero it copies.
      `takenFromHeroes` mirrors the dealt side again, so Σ dealt = Σ taken per
      match — confirmed on real data, 114,716 and 403,136 both sides.
      `pnpm report:candidates` delta **ZERO** as predicted — coaching-rate
      **393/1621 (24.2%)**, mechanism **223/1621 (13.8%)** corpus and
      **93/183 (50.8%)** covered, all three identical to SPEC-0054's measured
      triple — because a dashboard may not move the floor. (Quote that triple,
      not `.claude/rules/analysis-quality.md`'s «current floor 389/1621
      (24.0%)», which is stale by one spec — the rule file's own «re-run the
      tool before quoting a delta» is what caught it here.)
      `ownedUnitOwners` left the production path and became
      the probe's referee, which is the only thing it can still do that the
      field cannot. 0 vendor calls throughout, no parser change, no re-parse,
      no migration. **Knock-on:** the Spectre line's «we over-credit» half fell
      from 20 rows to 9, measured rather than assumed.
- [x] **[Opus queue row 6] Reach is binary, and its unit is the CLUSTER — not
      the region we had been calling it** — SPEC-0052, `b858417` (the
      instrument, and the pre-wave table) → this commit (the wave, both §C
      reports, the correction). The wave: **200 matches drawn, 176 parsed
      (88%), 0 expired, 200 STRATZ + 385 OpenDota calls, ~15 s per match.**
      **The measurement, on 366 matches whose CDN host is on record:** 29 hosts
      served **176 of 176**; four (`413`, `414`, `415`, `417`) refused **190 of
      190**; **no host anywhere in between**. Region 2 contains both kinds
      (`121:4/4 122:3/3 123:7/7 410:6/6 412:2/2` vs `413:0/96 414:0/17
415:0/21 417:0/56`), so the pre-wave headline in this same spec — «reach
      is a REGION» — is corrected by its own follow-up: region was the finest
      key available while the cluster column was empty.
      **Delta ZERO, measured at three points rather than argued.** The rewritten
      AC-3 protocol (before / after acquisition pre-`--write` / post-`--write`)
      came back byte-identical all three times: coaching-rate **389/1621
      (24.0%)**, mechanism **223/1621 (13.8%)**, covered **93/183 (50.8%)**.
      (b)≡(a) says acquisition alone moved nothing; (c)≡(b) says the rebuilt
      tables moved nothing either — and the duel table shows why: rebuilt on
      **1164 matches / 5968 duels** against SPEC-0040's 471 / 2280, it produced
      the same thresholds to the digit (`p10 −7, p25 −4, p50 0` in all four
      pairs, fire rate 19.8% vs 19.9%). **SPEC-0040's flatness finding was not a
      small-sample artefact**, and the table was already converged at a quarter
      of the sample. The wave bought COVERAGE, not rate — which is what the
      honest attribution predicted before it ran.
      **Two operational findings.** `duel:benchmarks` now exhausts the default
      Node heap on the corpus it exists to read (3.9 MB per derived row) and
      needs `--max-old-space-size=12288` — a workaround in the RUNBOOK, not a
      fix; streaming is the fix. And «run each band twice» did nothing this
      wave: not one match ended `no-salt`.
      **One defect of the session's own making, and it cost real calls:** a
      backgrounded acquisition was killed by the harness while its `tsx` child
      SURVIVED, so a relaunch ran concurrently against Valve's CDN for ~9
      minutes and died on `ENOENT` renaming a `.part` another process had
      already taken. Nothing was lost — acquisition is resumable and `EXPIRED`
      stayed 0 — but «sequential, never parallel» was violated by a process
      nobody could see. Check for orphans before relaunching; prefer bounded
      foreground chunks.
- [x] **[Opus queue row 4] The replay's own rank, and the one-sided gap it
      found** — SPEC-0050, `31e2603` (parser) → `9307cef` (read edge) →
      `2a12cb7` (probe) → `8216a45` (§C report). 0 vendor calls throughout;
      `pnpm replay:reparse-local` re-parsed 16 of 16 replays on disk, 0 failed,
      replays kept. **`packages/core/src/analysis` is untouched and
      `report:candidates` was re-run anyway** (the acceptance criterion asked
      for it): 389/1621 (24.0%) coaching, 222/1621 (13.7%) mechanism, §1 164
      (10.1%) — **delta ZERO, measured rather than argued**.
      **The extraction reproduced both documented facts on the documented
      match** (8916184747: eleven rows, a real 0 at slot 6, slot 10 at 0), which
      is the instrument check this spec gets instead of a control.
      **The measurement: 16 matches, all `public:HERALD_GUARDIAN`, all compared
      with no exclusions of any kind.** Per bracket — herald 4/4 exact, guardian
      5/10, crusader 0/2. Nothing is more than ONE bracket out. **And all 7
      disagreements point the same way, replay lower, none higher** — a
      one-sided error is not noise, so the two candidate mechanisms (our median
      against their lobby average; the 14.8% zero tiers our median drops) are
      NAMED in the report and neither is adopted. Picking one from this table
      would be the name-that-fits reasoning gate 2 exists against; the follow-up
      that separates them is queued above and needs 0 vendor calls.
      **The scope limit is the headline, not a footnote**: the stream can only
      exist where a `.dem` still is, so three brackets are answered and five
      were never asked. SPEC-0052 is what widens that; no threshold can.
      **A documented claim narrowed on the way, in our favour.** The sweep's
      «index 0010 exists and reads 0» came from one replay; across all 16 the
      wire names slot 10 on **2**, reading 0 in both. Because the extractor
      banks the slots the wire NAMES rather than a fixed eleven, that cost
      nothing — an eleven-slot assumption padding with 0 would have invented 14
      uncalibrated players and inflated the very share §C reports.
      **Nothing consumes the stream**, pinned by
      `playerRankHasNoConsumer.test.ts` on names rather than counters, with the
      probe named as the single exemption and asserted to contain the same
      strings so the pin cannot go green on a typo. Gate 6's mixing rule stands;
      gate 2 is the founder's call, on the table above.
- [x] **[Opus queue row 3] The disable measured as a LENGTH — and the tail
      that earned a spec** — SPEC-0049, `1b16e57` (probe) → this commit
      (report + verdicts). 0 vendor calls, 16 banked matches, the same 1,474
      hero deaths as the SPEC-0045 §C report. **No detector, insight id or
      i18n key**, and `packages/core/src/analysis` is untouched, so the
      coaching-rate delta is **ZERO by construction**. `pnpm report:candidates`
      was deliberately NOT re-run — nothing it reads changed — so the numbers
      that stand are the last MEASURED pair, 389/1621 (24.0%) coaching and
      222/1621 (13.7%) mechanism, not a fresh reading taken today.
      **The instrument check passed before any new number was read**: the
      control reproduces 56.7 / 69.7 / 81.2 exactly, rebuilt from the same
      interval index the durations come from, so a dropped or duplicated `add`
      would have shown as a drift. **A claim narrowed by the review: that is
      all the control proves** — the index is filled at add-time, so it never
      exercises the pairing, and it must not be cited as evidence the pairing is
      right. The pairing has its own instrument, and that one is decisive:
      `|start + elapsed − removeTime|` is **0.000 s at both median
      and p95** over 8,469 intervals, 0 open-ended adds, 0 missing elapsed,
      and 11 orphan removes naming the exact size of the residual lower bound.
      **The review was right and the re-framing is now measured:** ACTIVE in
      the window is **75.4%** at 5 s against the control's 69.7%, and at 3 s
      the presence test missed **202 deaths** outright. Presence stays dead —
      82.2% of deaths carry some disable time, which is the game.
      **Length is the one framing that separated anything: 9.6% of deaths
      carry ≥5 s of union disable in their final 10 s against a median of
      2.0 s** — inside §C's «≲15%» bound, so the founder ruled it earns its own
      spec. That spec's first job is the confound this one deliberately did not
      pay for («5–10 s = a big teamfight»); the entry above carries the debt.
      **BKB closed on a fact.** At the real 95 s (Valve's datafeed, 7.41e) the
      control removes **72.0%** of the 75 — more than any of the 60/75/90
      guesses (53–65%), so the direction is WEAKER than the sweep implied.
      Residue 21 = **1.4% of all deaths**; founder decision: all deaths is the
      denominator that votes, so it stays closed, and the reusable output is
      the cooldown control itself — asked of the datafeed, never of a guess.
      **One defect of the session's own making, found by its own audit before
      the numbers were read:** 82,306 «orphan removes» were the removes of
      every non-disable modifier in the stream, whose adds were never queued —
      a diagnostic that read as a catastrophic join failure and was noise. Only
      a remove carrying a disable flag is evidence of one we failed to open,
      and that is 11 of 8,480.
- [x] **[Opus queue row 2] The ownership join — the damage view agrees with
      the Dota client** — SPEC-0048, `bacc671` (probe + gate) → `ed11a26`
      (the edge priced) → `ecafbe2` (§A amended) → this commit. **Shadow
      Shaman now reads Valve's 6,640 exactly and 7 of 10 exact became 8 of
      10**, verified by hand with `pnpm damage:summary -- --match 8916184791`.
      `pnpm report:candidates` delta **ZERO** as predicted — coaching-rate
      389/1621 (24.0%), mechanism 222/1621 (13.7%) — because a dashboard may
      not move the floor. 0 vendor calls throughout, no parser change, no
      re-parse, no migration.
      **The spec's own §A gate answered NO, and that is the finding.** Every
      rule over the `ownedUnits` census — `label`/`class` × exact/contains —
      is silent on all 74 units of the referee match: `label` is EMPTY on all
      23 census rows, and Valve spells the unit `ShadowShaman_SerpentWard` on
      the entity but `npc_dota_shadow_shaman_ward_1` in the combat log. The
      session STOPPED there, as §A instructs, and the probe reports are what
      it produced.
      **What shipped instead was already in the bank**: `creepDeaths`
      carries `attackerUnit` beside `attackerHeroId`, a (name → owner) pair
      Valve's own last-hit counter resolved — 4,710 pairs corpus-wide with
      **zero** disagreements against every naming rule. Keyed by (name,
      TEAM), a contested key resolving to silence; tightening it that far
      cost 8 unit keys and 4,014 damage (6.0% → 5.6% coverage) and zero hero
      rows, because dominated neutrals carry identical names on both sides of
      one match. Against STRATZ's own `heroDamage` over all 16 matches with a
      damage stream, hero rows landing on the vendor's number went **119/160
      (74.4%) → 131/160 (81.9%)**, none lost.
      **Two founder decisions, both taken in-chat mid-session and recorded in
      the spec**: «все власнику; споруди — за референсом» (an owned unit's
      non-hero damage follows it home, and the building half is Valve's answer
      — Shadow Shaman is −9,383 without his wards and +1,226 with them), and
      «правимо §A на місці й робимо» after the coverage price was measured
      rather than argued.
      **Three claims this work refuted, each corrected where it stood rather
      than quietly dropped**: Jakiro's +794 is NOT ours (the replay says
      9,950, STRATZ says 10,744, ours is 10,744 — two Valve counters
      disagreeing), so the residuals line is now Spectre alone;
      `dealtToBuildings` never was per-hero exact (SPEC-0046 §A quoted a TEAM
      total — per hero it is 6 of 10, its own new backlog line); and the
      SPEC-0046 §A definition of `unattributed` now means «no owner
      established». ADR-0019's «7 of 10» evidence carries an append-only
      addendum. **The known hole is stated, not discovered later:** a unit
      reaches the ownership edge only by last-hitting something or killing a
      hero, so a summon that only ever damaged heroes stays unattributed, and
      4 of the 16 matches gain nothing.
- [x] **[Opus queue row 1 · BETA BLOCKER] Display names + datafeed facts
      (SPEC-0047), `74a827d`…`a54f41b`.** The damage view says «Blade Dance»,
      not `juggernaut_blade_dance`. **coaching-rate delta: ZERO, as predicted**
      — 389/1621 (24.0%), §1 mechanism 164 (10.1%), mechanism-rate 222/1621
      (13.7%) and 92/183 (50.3%) covered, all unchanged; nothing under
      `packages/core/src/analysis` changed but a comment. 0 budgeted vendor
      calls throughout.
      **Measured on real data, not fixtures:** across all 16 matches that
      carry a banked damage stream, **282 of 285 distinct inflictors resolve
      to a name (98.9%)**. The three that do not are Valve's own gaps and all
      fall back to the key — `nevermore_shadowraze2`/`_3` (the feed carries
      only `…raze1` → «Shadowraze» while the combat log emits all three) and
      `dawnbreaker_converge` (absent from the feed).
      Seven fields flipped from stripped to READ — `name_loc`, `cooldowns`,
      `mana_costs`, `gold_costs`, `health_costs`, `item_cost`,
      `item_initial_charges` — one day after the census wrote them down,
      which is the census paying for itself. **BKB's cooldown is 95**, none of
      the 60/75/90 the death-state probe had to sweep (SPEC-0049's input).
      **Two things the run surfaced that the spec did not predict, both
      recorded inline rather than smoothed over:** ① the re-snapshot carried
      the patch **7.41d → 7.41e** (the file was two months stale), 81 entities
      moved, and the product's own rule over that drift gives **1 ambient
      suspicion, 0 withheld** — this incidentally closes item ① of the
      Phase-B patch-resilience sweep, leaving five; ② display-name coverage is
      **507/544 = 93.2% over all item rows, which does NOT clear the spec's >95% bar** — it clears at 408/415 = 98.3% over non-recipe rows, which is
      how the test asserts it, and both numbers are asserted so the miss
      cannot hide. The 37 blanks are Valve's own (30 recipes + 7 cut items).
      🔴 **The founder picks whether the criterion or the population gets
      restated** (Founder queue) — never what counts as a name.
      Both review subagents independently caught the same real miss: a second
      copy of «there is no source for one» in `apps/web/src/api.ts`, fixed
      before close. New: `pnpm mechanics:display-names [-- --write]`, a pure
      transform of the committed snapshot (0 calls, no DB) with a drift check,
      documented in RUNBOOK — **a stale table renders yesterday's names
      silently**, which is why it is one commit with the snapshot.
- [x] **[Phase A · step 1 of 3] Bank `DAMAGE` + `MODIFIER_*` — the wire only
      (SPEC-0045), `943826b`.** Sixth and seventh streams out of the one manta
      pass; 28,098 and 15,856 entries on the verification match, each exactly
      the census count. Every field read off `--census-combatlog`, which
      settled the one thing the spec could not assume: on a MODIFIER entry the
      BEARER is `target_name` and the SOURCE is `attacker_name`, NOT the
      mirror-image spelling the purchase/use pair uses — now a test, because a
      resolver that guessed by analogy would swap caster and victim on every
      disable with everything else still green. Two fields the inventory never
      listed: `modifier_elapsed_duration` on all 5,277 REMOVE entries (a
      disable's real length, off the wire) and `modifier_purged` plus its three
      cause fields. Nothing is dropped and no hero id is fabricated — a side
      that resolves to nobody keeps its unit NAME and has no id at all.
      **Verified against Valve's own counters, 0 vendor calls:** Radiant tower
      damage reproduces EXACTLY (634 vs 634), which is what says `value` is the
      damage that landed; hero damage reads 101.9% / 88.0% per TEAM and the gap
      looked like summon ownership _[superseded the same day by the per-hero
      pass: 7 of 10 heroes reproduce `m_flHeroDamage` EXACTLY once illusion
      targets and self-damage are excluded, the summon term is one hero, and
      self-damage — Pudge's Rot — was the larger term the team aggregate hid.
      See the SPEC-0045 probe report, which carries the table]_; `m_fStuns`
      is reproduced by neither the nominal nor the elapsed duration, in
      opposite directions on the two teams — recorded with its numbers as a §C
      question. **Cost measured rather than estimated:** the banked row goes
      0.41 MB → 2.73 MB (`pg_column_size`), 6.7× and not the 2.5–3× estimated
      when the «bank everything verbatim» decision was taken; Postgres
      compresses these streams ~8-fold. Re-check before any wave that parses
      thousands of matches. Coverage is forward only (`hasDerived` unextended).
      No coaching-rate delta claimed: nothing under
      `packages/core/src/analysis` changed and no detector reads either stream.

- [x] **[Phase A · step 2 of 3] The damage view over the banked streams
      (SPEC-0046).** `summariseMatchDamage` in `packages/core` (pure, 8 tests),
      a session-scoped route with 0 vendor calls, a report-page section, and
      `pnpm damage:summary -- --match <id>` — which exists because the stream is
      forward-only, so the only matches carrying it are public-cohort games the
      founder is not in, and the route is session-scoped by design. _[The
      session scope gained a recorded second door 2026-08-18: SPEC-0073 rooms
      serve the same view to token guests.]_
      **It corrected step 1's own probe report before it rendered anything.**
      Comparing per HERO rather than per team: with illusion targets and
      SELF-damage excluded, our number equals Valve's `m_flHeroDamage` EXACTLY
      on 7 of 10 heroes. Pudge had been reading 120.5% because Rot damages
      Pudge. The summon term the report had named as the explanation is real and
      is ONE hero (Shadow Shaman −2,797); Jakiro +794 and Spectre −119 stay
      unexplained. A team aggregate had hidden the larger term behind one hero.
      **Two constraints the measurement fixed, stated on the page itself:**
      there is no «by type» column (bare ints, no enum — ADR-0015), and a hero
      row can sit below the client's number, with the units that explain it
      listed by name underneath. **coaching-rate delta: ZERO, as the spec
      predicted** — 389/1621 (24.0%), mechanism 222/1621 (13.7%) corpus and
      92/183 (50.3%) covered, all unchanged. A dashboard may not move the floor.
