# Requirements: DotaCoach (working name)

**Defined:** 2026-08-20
**Core Value:** A player who reads a report learns the mechanism behind a mistake and a concrete way to fix it — never just a stat, and never a guess dressed as advice.

## Derivation note (read before editing this file)

`.planning/intel/requirements.md` is empty by design — this ingest carries
**zero PRD-classified documents** (`.planning/intel/SYNTHESIS.md`). Every
requirement below is therefore derived, not fabricated, from:

- `.planning/intel/constraints.md` — the 15 SPEC contracts, implementation
  status preserved from each SPEC's own `Status:` line.

- `.planning/intel/context.md` — `docs/PRODUCT.md` (personas/success
  criteria) and `docs/BACKLOG.md` (task queue), plus the ADRs in
  `.planning/intel/decisions.md` where a SPEC alone doesn't cover a decision
  (e.g. ADR-0018 rebrand, ADR-0023 vendor-exit stages).

Per the founder's explicit instruction this session: SPECs classified
**"approved / forward work"** in the synthesis (SPEC-0060, 0074, 0076, 0078)
are treated as requirements still to satisfy below. SPECs classified
**"implemented / shipped"** (SPEC-0003, 0018 cheap half, 0068, 0069, 0073,
0075 Phases 1–2, 0077) are treated as existing behaviour to protect, listed
separately under "Protected — Existing Behaviour", **not** phase-mapped and
**not** counted in v1 coverage.

**Known caveat, carried forward honestly:** `.planning/codebase/CONCERNS.md`
("Spec `Status:` is not a reliable index of what is built") measured that
SPEC-0076 and SPEC-0078 each carry `Status: approved` in their own source
despite at least partial code already existing under their names (SPEC-0078
in particular: `apps/api/src/services/progressService.ts:285-320` already
cites it). VEND-05 below exists specifically to close this ambiguity rather
than silently re-plan work that may already be done.

## v1 Requirements

Requirements for this roadmap's horizon (the founder's chosen "full H2
strategy" scope). Each maps to exactly one phase in `.planning/ROADMAP.md`.

### A Sixth Teaching Source

Added 2026-08-20 after the ingest, on the founder's own framing: the open
question is not whether the product can ship but **whether it is one he
likes**. No other requirement group below answers that — they all assume it.
`.claude/rules/analysis-quality.md` names the only admissible instruments:
new teaching sources or higher data tiers, never a loosened threshold.

- [x] **SOURCE-01**: A route is chosen, where **a "route" is a JOIN across banked signals, not one row of the `open` set** — founder ruling 2026-08-20, amending this requirement's original wording («One route is chosen from the open set — не відкриє всього контексту гри. потрібно комплексний аналіз і навчання бази даних для максимально точних висновків»). The join's reach is the **intersection** — which signals actually co-exist on the same match — and it is **measured at current numbers before the choice is committed**; the same pass refreshes the populations table, since every figure in it is cited at 2026-08-12/08-13. The chosen join is `trade-outcome` («розмін»), with a pre-authorised second swing on level investment if it dies (ceiling: two). The `open` set below is the supply catalogue the join draws from, and its candidates group by what blocks them, not by document section: (A) already banked, no parsing — vision/fog `visibleToRadiant`/`visibleToDire`, `targetSource`, pre-horn `clockSeconds`, all tier 3 on `forward`/192; (B) seven routes sharing one precondition, a parser extension plus `pnpm replay:reparse-local` — `PLAYERSTATS`, `HEAL`, `TEAM_BUILDING_KILL`, `ABILITY`, `GOLD`/`XP` with coordinates, team gold by source/sink, camps-stacked/smokes-used; (C) durable cache with no deadline — `stats.itemPurchases` (deep, no detector at all), `stuns`; (D) perishable vendor — buyback timing, rune events (8,060 events, no detector), OpenDota's referee layer. _Source: docs/ANALYSIS-ROUTES.md (`intel/context.md`); its own maintenance rule 4, "re-measure before quoting"._
- [x] **SOURCE-02**: The chosen route ships a spec carrying a **pre-registered bar and an explicit kill rule written before any number exists**, plus ≥1 control matched to the claim's failure shape. _Source: `.claude/rules/analysis-quality.md` ("Pre-registered bar + control before any new source ships", rule since 2026-08-15); `docs/specs/TEMPLATE.md`; the four probe-first waves SPEC-0064…0067, three of which closed by killing their own route._
- [x] **SOURCE-03**: The bar is answered and the outcome is banked either way — a sixth member added to the `LessonSource` closed union and its `LESSON_SOURCES` runtime mirror and firing on real reports, **or** a `killed` row in `ANALYSIS-ROUTES.md` naming what killed it and the next candidate. `pnpm report:candidates` is re-run and the coaching-rate/mechanism-rate delta stated, including a zero delta. _Source: `packages/core/src/domain/report.ts:29` (the union, five members, last extended by `episode-rule` 2026-08-15); ADR-0020; `.claude/rules/analysis-quality.md` (any wave touching `packages/core/src/analysis` states its delta)._

### The Availability Layer

Derived 2026-08-22 at planning time from the five numbered Phase 1.1 Success
Criteria in `.planning/ROADMAP.md`, which say outright that this phase's ids
are derived when it is planned rather than inherited. They carry SOURCE-03's
**intent** — a teaching mechanism reaching real reports — and deliberately do
**not** carry Phase 1 criterion 3's «a sixth `LessonSource` union member»
framing. That framing was retired by Phase 1's post-close re-read: ADR-0020 §9
rewrote the Phase C gate to ask for an episode-class source reaching readers,
`episode-rule` has satisfied it since 2026-08-15, and **no gate in this roadmap
requires a sixth union member**. What the re-read found the roadmap actually
wants is a wider CONDITION vocabulary — `EpisodeRuleConditions` is thirteen
knobs and every one of them describes what HAPPENED, none what was AVAILABLE.

- [x] **AVAIL-01**: Before any availability term enters a rule, the field it rests on carries a corpus-scale verdict in `docs/DATA-VERDICTS.md`. `m_fCooldown` / `m_flCooldownLength` are the named trap: present on **344 of 348** `CDOTA_Ability_*`/`CDOTA_Item_*` classes (re-verified against `docs/generated/replay-schema.json` 2026-08-22), carrying names that read exactly like the answer, and whether the sampled value is remaining-time, absolute ready-time or last-started is **unread**. This repo has twice read a field as the thing its name suggested and been wrong — `value` on a death entry is not gold (1.1% agreement over 1,415 aligned events), and `is_target_hero` is false on a purchase whose target IS the buying hero. The referee is Valve's own datafeed, which pins `item_black_king_bar` at 95 s. A verdict of «not what the name says» closes this requirement as satisfied: banking the corpse is the deliverable, not confirming the guess. _Source: ROADMAP Phase 1.1 criterion 3; CLAUDE.md § "Generated facts are not written facts"; `docs/DATA-VERDICTS.md` maintenance rule._
- [x] **AVAIL-02**: The parser reads the hero-resource keys (`m_iHealth`, `m_iMaxHealth`, `m_flMana`, `m_flMaxMana`) and `pnpm replay:reparse-local` re-banks the `.dem` files still on disk against them. **The retroactive population is 16 files and no more** — everything else is forward-only, on replays that die inside 57 days and cannot be re-requested, so weekly ops discipline IS the data strategy for this requirement rather than a chore around it. _Source: ROADMAP Phase 1.1 criterion 1; ADR-0013._
- [x] **AVAIL-03**: Tier B — item possession (`m_hItems.NNNN`, 25 slots per hero) and cooldown state — is extracted, **contingent on a founder decision taken against AVAIL-01's banked verdict**. This is stated in the requirement rather than left implied because Tier B is the expensive half and has no precedent in this codebase: resolving an inventory-slot handle to an item entity and reading that entity's own state is a mechanism the parser has never built (`01.1-PATTERNS.md` records NO ANALOG for its three files). A requirement that can legitimately resolve as «decided not to build, and here is the reason and the named cost» must say so at the point it is written, not at the point it is closed. _Source: ROADMAP Phase 1.1 criterion 1; `01.1-RESEARCH.md` Open Question 4._
- [x] **AVAIL-04**: `EpisodeRuleConditions` gains availability terms, and **the legs land together**: «he had a stun» teaches nothing without «and it was up, and he had the mana». A partial availability read is worse than silence («урок або мовчання»), so a condition set that can express possession without expressing readiness does not satisfy this requirement. _Source: ROADMAP Phase 1.1 criterion 2; `.claude/rules/analysis-quality.md` § Detector rules._
- [ ] **AVAIL-05**: At least one shipped rule fires on an availability condition, carrying a **pre-registered fire-rate-vs-base-rate bar and its kill rule written before the number exists**; `pnpm report:candidates` is re-run and the coaching-rate and mechanism-rate delta stated in **both halves, corpus and covered, including when the delta is zero**. The direction closing on its own pre-registered gate is a legitimate way to satisfy this requirement — a kill is a result, and three of the four prior probe waves closed that way. _Source: ROADMAP Phase 1.1 criterion 4; `.claude/rules/analysis-quality.md` § The floor and § Deductive lane point 2._
- [x] **AVAIL-06**: Swing two — level investment — is answered against this vocabulary, closing D-07's hard ceiling of two swings. **Talents may be MEASURED but not NAMED** until the naming precondition clears: `data/mechanics-snapshot.json` at patch 7.41e holds 734 abilities and **zero** `special_bonus_*` entries (re-verified 2026-08-22), the twelve `CDOTA_Ability_Special_Bonus_*` classes in the dump are all generic (`Armor_5`, `HP_175`, `Attack_Damage_253`, `Attributes`…), and hand-written class-to-name tables are forbidden. _Source: ROADMAP Phase 1.1 criterion 5; D-17; SPEC-0035; ADR-0015._

### The Report Worth Returning To

Derived 2026-08-22 at planning time from the ROADMAP's five numbered Phase
1.2 Success Criteria and from `docs/BACKLOG.md` row 8 ⑦'s Tier 0/Tier 1
inventory, because the ROADMAP entry carried `Requirements: TBD`. Tier 2
(the shell) is OUT by founder decision and has no id here on purpose — a
deferral without a home decays into a gap nobody reopens, and its home is
`docs/BACKLOG.md` row 8.

- [x] **REPORT-01**: The laning cs@10 verdict (`laningLastHits`,
      `packages/core/src/analysis/detectors.ts:318`, the bracket-benchmark
      branch that actually fired on the founder's Undying game) and
      `laneCsDiff` (`:612`, the lane-opponent framing with the identical gap)
      do not fire a "fell behind" framing on a low creep score without
      accounting for trades — kills/assists/hero-damage the player earned
      instead of farming — during the same window. Any fix addresses the
      CLASS (both the bracket-benchmark and lane-opponent framings), never
      one hero. A WITHDRAWAL — the `945feda` shape, a bare fact with the
      «fell behind» framing stripped — satisfies this requirement; it is not
      an unconditional promise to ship a trade-aware detector. _Source:
      ROADMAP Phase 1.2 SC1①._

- [ ] **REPORT-02**: An array that disagrees with the player's own `deaths`
      scalar, and an entry attributed to its own victim, are each repaired
      at the `packages/dota-client/src/stratz/map.ts` mapping edge, refereed
      by the vendor's own scalar rather than by a hero id, with the
      root-cause hypothesis measured before the length arm ships. Written by
      SHAPE, not by hero: measured at planning time over the thirteen cached
      payloads in `eval/cases/data`, seven affected players appear and SIX
      of them are neither Tinker nor Meepo — heroIds 27, 54, 137, 84 and 21
      in `8576582862` and heroId 86 in `8901170402` each carry `deaths +
selfAttributedCount` entries — so a hero-keyed framing («Tinker: wrong array
      length; Meepo: correct length, wrong attacker») is too narrow.
      _Source: ROADMAP Phase 1.2 SC1②; `docs/specs/0081-death-events-shape.md`._
      _[2026-08-23, Plan 07: DEFERRED, not complete. The self-attribution
      clause ("an entry attributed to its own victim... repaired") shipped in
      Plan 01 (`55b5c18`), refereed by the vendor's own `deaths` scalar. The
      length-mismatch clause ("an array that disagrees with the player's own
      `deaths` scalar... repaired") did NOT ship — Plan 02 measured it at
      34/19,840 (0.171%) disagreeing player-slots, below the pre-registered
      100-slot necessity floor (`docs/specs/0081-death-events-shape.md` §
      Results), and REFUSED it rather than repair it. A refusal under a
      pre-registered necessity floor is not a repair, whatever this body's
      own "each repaired" wording might be read to excuse — unlike REPORT-01,
      this body carries no clause naming a refusal as an acceptable close.
      Filed `gated` in `docs/ANALYSIS-ROUTES.md`, reopening automatically on
      ordinary corpus growth (no new spec needed). The root-cause-hypothesis
      clause is conditional on the length arm shipping, which it did not, so
      it stays unconfirmed rather than closed either way.]_
      _[2026-08-23, FOUNDER RULING: stays OPEN, not accepted-as-closed. Asked
      to choose between accepting the refusal as this requirement’s close and
      holding it open, he chose to hold it open until the corpus grows past
      the 100 disagreeing-slot necessity floor. Nothing is owed to code: the
      measurement already said the repair is not warranted at 34/19,840. What
      is owed is a RE-RUN of `pnpm probe:death-events` (0 vendor calls) after
      any acquisition wave, and the reopening is automatic — no new spec, no
      new bar, the frozen one in `docs/specs/0081-death-events-shape.md`
      still applies. Do not re-litigate the refusal on a smaller corpus.]_
      _[2026-08-30, FOUNDER RULING: ACCEPTED NON-COMPLETION. «REPORT-02 не
      закривати роботою. Її відмовила наперед записана планка (34/19840 =
      0.171% проти порогу 100), і це процес, що спрацював, а не борг.
      Оформити як прийняте невиконання з посиланням на docs/specs/0081 §
      Results.» — cited by path, `docs/specs/0081-death-events-shape.md` §
      Results. This reconciles with, and does not overwrite, the 2026-08-23
      ruling directly above: **accepted non-completion is not
      accepted-as-complete.** Four things stay exactly as the 2026-08-23
      ruling left them — the requirement stays UNMET, its checkbox above
      stays unticked; the length-repair arm stays UNBUILT, no predicate,
      branch or helper was added to
      `packages/dota-client/src/stratz/map.ts`; the reopening on ordinary
      corpus growth stays AUTOMATIC against the same frozen bar, no new spec
      and no new bar; and the standing re-run of `pnpm probe:death-events`
      after any acquisition wave stays OWED. What changes is the one thing
      the 2026-08-23 ruling left open: it is no longer a debt PHASE 1.2
      owes, so this phase may seal over it while the obligation itself
      continues forward, unowed by any phase in particular. The number this
      disposition rests on: re-measured 2026-08-30 (`01.2-08-PLAN.md` Task 1) against the corpus as it stands today — **34/19,880 (0.171%)**
      disagreeing player-slots, still below the 100-slot necessity floor,
      unchanged from the 34/19,840 reading of 2026-08-22 despite the corpus
      growing by 4 matches and 40 player-slots
      (`docs/specs/0081-death-events-shape.md` § Results). The necessity
      floor is NOT cleared on this re-measurement; no repair is reopened or
      owed to a future phase either. The pre-registered bar refused the
      repair, and that is a process that worked, not a debt — the same
      class of outcome this repo has already banked for SPEC-0053,
      SPEC-0065 and SPEC-0066, each of which closed on its own kill rule
      rather than on a shipped fix.]_

- [x] **REPORT-03**: The `macro.data-coverage` finding
      (`packages/core/src/i18n/analyze.ts:111-112`, `noGapsTitle`/
      `noGapsEvidence`) is rendered in a distinct slot from lesson-bearing
      insights — the existing `Callout` pattern already used for
      `isThin`/`hasNoBracket` in
      `apps/web/src/components/ReportView.tsx:158-159` is the precedent to
      extend. No change to the underlying `Finding`'s `kind`/`severity` —
      this is a render-placement fix, not a data fix. _Source: ROADMAP Phase
      1.2 SC1③._

- [x] **REPORT-04**: The report's information architecture is rebuilt with
      visible hierarchy (not "all piled in one heap"), each lesson states
      what specific knowledge it delivers, and in-report navigation does not
      require scrolling past content to find what was clicked (the concrete
      mechanism found this session: no scroll-reset exists anywhere in
      `apps/web/src` on route change). The target information architecture
      is a founder decision taken against the existing Claude Design
      artifacts before any component is rewritten, not a design re-derived
      at implementation time. _Source: ROADMAP Phase 1.2 SC2._
      _[2026-08-23, Plan 07: COMPLETE on this body's own clauses — Plan 05's
      `adopt` decision (SPEC-0083, frozen `e96469f`) preceded any component
      rewrite, and Plan 06 rebuilt `ReportView.tsx` into six labelled bands
      with expand-in-place findings and a route-identity scroll reset. The
      founder's OWN live walkthrough — this repo's canonical validation
      format per `01.2-VALIDATION.md` § Manual-Only Verifications — could not
      run this session (local Postgres unreachable, `ECONNREFUSED
127.0.0.1:5433`, same environment limitation `01.2-06-SUMMARY.md`
      recorded); that confirmation is a distinct, still-outstanding step from
      this body's own textual clauses.]_

- [x] **REPORT-05**: Report components identified as movable (no
      `window`/`document`, no web-only charting library) land in
      `packages/ui`; components needing a web-only wrapper are named and
      wrapped rather than blocked; the mobile design is evaluated as its own
      layout, not a breakpoint reflow of the desktop one. «Mobile-first» is
      satisfied by a phone-shaped layout decision, not by adding breakpoint
      prefixes to the desktop one, and building React Native is explicitly
      NOT part of it. _Source: ROADMAP Phase 1.2 SC3._
      _[2026-08-23, Plan 07: PENDING, partial. The extraction clause is MET
      on the founder's `full` token — `InsightCard`, `VerdictBand`,
      `FindingsBand` and `StatStrip` all land in `packages/ui` with no
      `window`/`document`/i18n hook, and the web-only piece (`ReportView.tsx`
      itself, plus its `FindingRow` wrapper) is named and wrapped rather than
      blocked, per this clause's own second half. The "mobile design is
      evaluated as its own layout, not a breakpoint reflow" clause is NOT
      MET: `docs/specs/0083-report-information-architecture.md` § Non-goals
      names the one shipped mobile accommodation (the stat strip's
      `grid-cols-2 sm:grid-cols-4` fallback) an honest INTERIM, explicitly
      "never a claim that mobile-first is satisfied" — the genuine
      phone-first visual pass stays undesigned. SC3's own weaker promise ("no
      NEW web-only barrier", not "the report is portable today") is met by
      the extraction; the stronger clause in THIS body is not.]_
      _[2026-08-23, FOUNDER RULING: ACCEPTED AS A GAP — «05 - прогалина».
      Recorded as named-and-unmet rather than quietly satisfied, so the
      stronger clause stays visible instead of being read off SC3’s weaker
      one. He additionally opened a ROUTE for it: driving Claude Design
      remotely from Claude Code. MEASURED this session, not assumed — the
      `claude-design` MCP bridge exposes read (`list_files`, `read_file`),
      write (`write_files`, `copy_files`, `delete_files`), `render_preview`
      (a short-lived serve URL a headless browser can screenshot at phone
      width) and the comment round-trip (`list_comments`, `ack_comments`).
      So the phone layout can be drawn AND verified in the canonical
      «DotaCoach — Screens» project rather than generated fresh a third
      time. **Operational limit, measured rather than assumed: the bridge
      was present in the orchestrator session and ABSENT in the `01.2-05`
      subagent, which reported it and fell back to the in-repo
      transcription.** Design work against the canonical artifacts must
      therefore be driven from the main session, never delegated to an
      executor.]_
      _[2026-08-30, `01.2-10-PLAN.md` Task 3: COMPLETE, read clause by
      clause against what shipped across Plans 07, 09 and 10. **Clause 1**
      (movable components land in `packages/ui`) — MET since Plan 07,
      unchanged. **Clause 2** (a web-only wrapper is named and wrapped
      rather than blocked) — MET since Plan 07 (`ReportView.tsx`,
      `FindingRow`); Plan 10 adds a SECOND instance of the same pattern,
      `apps/web/src/useReportLayout.ts`, the one place in the whole
      workspace that reads `window.matchMedia`. **Clause 3** (the mobile
      design is evaluated as its own layout, not a breakpoint reflow) — the
      clause this ruling held open as «прогалина» — is now MET: Plan 09
      ruled the band-by-band design (SPEC-0083 § Mobile contract, ruling
      `approve`) and Plan 10 shipped its mechanism — `ReportLayout`
      (`"phone" | "wide"`, `packages/ui/src/reportLayout.ts`), resolved once by
      `useReportLayout()` and threaded through `VerdictBand`, `StatStrip` and
      `ReportView`'s episode digest — with the `sm:grid-cols-4` breakpoint
      fallback this clause originally named REMOVED, not merely
      supplemented. Zero new Tailwind responsive prefix was introduced;
      `docs/specs/0083-report-information-architecture.md`'s acceptance
      criteria for this mechanism are ticked with their evidence in the same
      commit as this ruling. **One property named in this clause's own
      framing stays outside code entirely and is stated here rather than
      folded into the checkbox above, exactly as `01.2-04`'s REPORT-04
      ruling already did for its own live walkthrough**: whether the phone
      report genuinely READS as a phone-shaped design — spacing, hierarchy,
      density — at 375px is checkable only by eye, and the founder's own
      walkthrough (`01.2-VERIFICATION.md`'s `human_verification` block) has
      not run in any session of this phase, blocked by the same unreachable
      local Postgres `01.2-04`'s ruling named. That is a DISTINCT,
      still-outstanding step from this body's own textual clauses, not a
      fourth clause the body itself states — the body asks for a "phone-
      shaped layout DECISION", which now exists and is ruled, built and
      tested; it does not ask this requirement to hold open until a human
      has looked at it, any more than REPORT-04's did. Plan 10 narrowed the
      cost of that remaining step to zero:
      `apps/web/src/design/DesignPreview.tsx`'s new "Живий звіт" lens renders the REAL
      `ReportView` on `FROZEN_REPORT` with no fetch, so the walkthrough is
      now performable on `#/design` with no database running at all — a
      README's away, not a deploy's away.
      **Channel-capability correction, append-only (Plan 10 Task 3).** The
      2026-08-23 FOUNDER RULING block directly above describes a
      `claude-design` MCP bridge exposing `render_preview` (a screenshot-
      able serve URL) and a `list_comments`/`ack_comments` round-trip.
      Measured 2026-08-30: that MCP server does NOT connect
      (`FIRST_PARTY_AUTH_REJECTED`), in the main session as much as in any
      executor, and the channel actually authorized for this work —
      `DesignSync` — exposes a different, smaller method set entirely:
      `list_projects, get_project, list_files, get_file, create_project,
      finalize_plan, write_files, delete_files, register_assets,
      unregister_assets, report_validate`. Neither `render_preview` nor a
      comment round-trip exists on it. The 2026-08-23 sentence is NOT
      deleted — a note that vanished cannot teach a future reader why the
      correction was needed — but its capability claim is corrected here,
      on the record, with the measurement stated: the phone artboard CAN be
      written back to the canonical project (and was — `Match Phone.dc.html`,
      `01.2-09-SUMMARY.md`) and CANNOT be rendered or
      screenshotted through the channel by any session, orchestrator or
      executor. Consequence for future work, stated plainly because it is
      the part a later plan would otherwise get wrong: no plan may write an
      acceptance criterion promising a bridge-rendered phone screenshot: as
      long as the visual outcome must be judged, the founder's own
      walkthrough — now reachable at zero infrastructure cost via `#/design`
      — is the verification path, not a channel capability that does not
      exist.]_

- [x] **REPORT-06**: `TeamChronology`
      (`apps/web/src/components/teamChronology.tsx`) survives the rebuild
      unbroken, and its dependency on `composeRoomTeamLayer`
      (`packages/core/src/domain/roomTeamLayer.ts:113`, itself dependent on
      the Trust Defect ② fix) is confirmed intact after REPORT-02 ships.
      _Source: ROADMAP Phase 1.2 SC4._
      _[2026-08-23, Plan 07: COMPLETE. `teamChronology.tsx` is untouched by
      every plan in this phase after Plan 02 — still imports its primitive
      (`ChronologyAxis`) from `@dotacoach/ui`, no platform API entered it —
      and its regression suite (`teamChronology.test.ts`, 6/6, including the
      `composeRoomTeamLayer` cases Plan 02 added for both the fixed and the
      refused `deathEvents` shape) passes unedited. "After REPORT-02 ships"
      reads as sequencing (verify once Plan 02's work has landed, whatever
      its outcome), which the ROADMAP's own ordering note already states —
      not "after REPORT-02 reaches Complete", which REPORT-02's own Deferred
      disposition above would make impossible to satisfy. The founder's own
      live walkthrough — this repo's canonical validation format — could not
      run this session (Postgres unreachable); the structural/test
      confirmation above is what this session could establish.]_

- [x] **REPORT-07**: "Розгортка" is renamed to "Подробиці" everywhere it
      appears (8 occurrences found); the damage shrug bucket
      (`t.damageUnattributedHeading`, `apps/web/src/i18n.tsx:908`) is
      replaced wherever `heroNamesFromStream` in
      `packages/core/src/analysis/damageSummary.ts` can resolve an owner,
      and states what it does not know (rather than implying Valve is at
      fault) where it cannot. The dominated-creep time-aware ownership fix
      is explicitly NOT promised here (no analog, Go-parser-level,
      `docs/BACKLOG.md` already names the correct shape as «a TIME-AWARE
      owner, not another name table»), and ~~damage TYPE stays permanently
      closed (SPEC-0056 corpse)~~. _Source: ROADMAP Phase 1.2 SC5._
      _[2026-08-23, Plan 07: COMPLETE on the two clauses this phase actually
      owed. The vocabulary rename shipped (Plan 04, `0d10619`; route id,
      `MatchViewId` union and URL grammar byte-identical). The shrug-bucket
      wording shipped, grounded in a `pnpm damage:summary` measurement across
      6 banked matches (pooled: 7.05% of damage unattributed, 26.93% of that
      the dominated-creep proxy) rather than an assumption. The
      dominated-creep time-aware fix stays correctly unbuilt, exactly as this
      clause anticipates. **The struck clause above is now FALSE and is
      struck in place, not deleted** — the founder's 2026-08-23 ruling
      (`01.2-05-SUMMARY.md` § Handoff) REOPENED the damage-type decode,
      because SPEC-0056's own numbers are a failed INSTRUMENT at a bar that
      still stands (referee 1: 98.00%/97.38% against a pre-registered ≥99%
      bar — one point short, not a rout), not a closed topic. This does not
      reopen work for THIS phase: `docs/specs/0083-report-information-architecture.md`
      § Non-goals keeps the reopened decode explicitly out of the report's
      own layout contract, and its own future spec/plan is `docs/BACKLOG.md`
      row 8's job, not this requirement's.]_

### The Complete Read

Derived 2026-08-23 at planning time from the six numbered Phase 1.3 Success
Criteria in `.planning/ROADMAP.md` and from the read-gap table in
`docs/REPLAY-INVENTORY.md` § «The READ GAP, measured 2026-08-23», because the
ROADMAP entry carried `Requirements: TBD`. The ROADMAP's own table
UNDERSTATES the gap it names: it reads 20/9/11 (types carried / read / never
read), but the full accounting is wider — the proto declares **45** combat-log
types against the one-replay dump's **20** observed and the parser's **9**
read, so the gap is **25** types and **16** never-observed declared FIELDS
wider than the ROADMAP's own table says. EXISTENCE coverage and DESCRIPTION
coverage are two different completenesses, counted separately (D-14): READ-01
can close in full while READ-10 reports a rate that keeps rising rather than a
binary «done».

- [x] **READ-01**: The inventory is GENERATED and carries three columns per
      type and per field: `declared` (the proto) × `observed` (accumulating,
      keyed by game BUILD, with counts and the date and replay count it was
      last seen on) × `read` (`contract.json`). For entity properties the
      `declared` column reads «unavailable — manta does not export the
      serializer» rather than a silent blank, and the entity key union is
      made exhaustive or near, with the old and new counts printed side by
      side so the sampling step's contribution to the gap is visible. The
      artifact is SPLIT by layer into three files plus a generated index.
      _Source: D-01, D-02, D-03, D-05; ROADMAP Phase 1.3 SC1._

- [x] **READ-02**: The THIRD layer (demo/net messages and game events) is
      inventoried in full, types AND fields, at parity with the other two
      layers, with engine-plumbing messages SEGREGATED from Dota-domain ones
      rather than dropped, and the 282 registrations code-generated from
      manta's own source rather than hand-written. _Source: D-04; SC1._

- [x] **READ-03**: The generation tool actually runs on the operator machine
      and the stream is read ONCE: `replaySchemaDump.ts` reuses
      `replayParse.ts`'s build→smoke-test→fallback launcher instead of
      hardcoding `go run`, and the census collector is folded into the
      extraction pass so every banked replay contributes to the inventory
      with no second read and no separate command. _Source: D-10, D-11a;
      SC1._

- [x] **READ-04**: The inventory runs on a DESIGNED sample: greedy by
      coverage over the cached corpus at 0 vendor calls and 0 parses, with
      the founder's named families (summoners, dominators, illusionists —
      searched by ITEM as well as by hero, because Helm of the Dominator
      makes the pool far larger than Chen's two in-window matches) as a
      guaranteed floor, a pre-registered stopping rule, and the achieved
      coverage reported as «X of 127 heroes, Y of 8 brackets». _Source:
      D-23; SC1._

- [x] **READ-05**: Drift is detected in three legs and firing HALTS with a
      recorded acknowledgement rather than failing the build: static (CI,
      declared set vs the pinned manta), live (every newly parsed replay
      censused against the accumulated artifact), and patch identity
      (Valve's unquota'd datafeed). Drift is NAMES plus a per-field
      statistical SIGNATURE, and that signature's threshold is a category-3
      calibrated threshold under `.claude/rules/analysis-quality.md` —
      admissible only with a comment stating the fire rate it produces and
      the rate the rejected value produced. _Source: D-07, D-08, D-09,
      D-11; SC2._

- [x] **READ-06**: «Exists» means `declared OR observed`, and every doc must
      say WHICH: naming a declared-but-never-sent type is allowed, claiming
      the replay carries it is not. `ABSENT_BY_RECORD` keeps its
      falsifiability across the change and gains coverage of
      `DOTA_COMBATLOG_*` type names, which it did not have. `CLAUDE.md`'s
      always-loaded rule is edited in the same commit as the semantics.
      _Source: D-06; SC2._

- [x] **READ-07**: The committed read FLOOR lands in full: all eleven
      observed-but-unread combat-log types (`HEAL`, `ABILITY`,
      `ABILITY_TRIGGER`, `CRITICAL_DAMAGE`, `PLAYERSTATS`,
      `TEAM_BUILDING_KILL`, `KILLSTREAK`, `MULTIKILL`, `BUYBACK`,
      `FIRST_BLOOD`, `GAME_STATE`), `heroDeath` widened from 7 fields to 35,
      `ownedUnit` with TIME-AWARE attribution rather than an aggregate
      census, and `m_flPhysicalArmorValue` + `m_flMagicalResistanceValue`
      on the hero entity. The cost story is measured, not feared: all
      eleven together are +16.0% of entries and `HEAL` alone is 83% of
      that. _Source: D-13; SC3._

- [x] **READ-08**: Each of the 25 declared-but-never-observed types and the
      16 never-observed declared fields carries a verdict written against a
      rule pre-registered BEFORE any number exists: a universal / common /
      rare classification per type with a different threshold per class,
      and «dead» writable only with external confirmation to the
      `m_fGameTime` standard. Everything else stands as «not observed on N
      replays of build X». _Source: D-17; SC3._

- [x] **READ-09**: The QUESTION a field answers lives NEXT TO the field in
      `services/replay-parser/contract.json`, and the contract test in BOTH
      languages FAILS on an empty one, so adding a field without naming its
      question is physically impossible rather than merely discouraged.
      _Source: D-16; SC4._

- [x] **READ-10**: Every distinct field name carries a prose DESCRIPTION
      with a machine-checkable PROVENANCE tag drawn from exactly four
      permitted inputs (Valve's proto comments, the datafeed, our own
      parser code, the generated value profile). Where none of them says
      anything the description says exactly that. An `inferred` description
      may never be cited as evidence, and `docs:field-audit` fails on such
      a citation. Description coverage is reported as a RATE that keeps
      rising, never as a binary «complete» — the ~4,002 distinct names
      across two layers cannot be described in one phase and the
      requirement does not pretend otherwise. _Source: D-14, D-15; SC1,
      SC3._

- [x] **READ-11**: `itemStates` is re-encoded to separate the STATIC slot
      descriptor from the VOLATILE per-tick value, with the measured
      before/after payload STATED, and it lands BEFORE any new stream is
      banked. The window is now: `itemStates` is 83.4% of a 136 MB row and
      is carried by 16 of 1,178 rows, so the fix costs a re-parse of
      sixteen replays today and hundreds of 21 MB rows after the next
      acquisition wave. _Source: D-19, D-18's hard ordering; SC5._

- [x] **READ-12**: Storage is decomposed and every row carries a STREAM
      MANIFEST naming which streams that parser version ATTEMPTED to
      write, not which came out non-empty; rows banked before the column
      get NULL, which is a true and useful statement. Every coverage figure
      prints the PAIR («N of M banked this stream / K of M in total»), and
      the 1,162 permanently-frozen rows stay — 1,082 of them carry episode
      facts and episodes are the report's centre. _Source: D-18, D-20,
      D-22; SC5._

- [x] **READ-13**: The three OOM tools (`pnpm probe:attribution`, `pnpm

duel:benchmarks`, `pnpm item:benchmarks`) run to completion under
      the DEFAULT heap, with no
      `NODE_OPTIONS=--max-old-space-size=12288`. RUNBOOK already calls the
flag «обхід, а не полагодження»; this closes it. _Source: D-21;
SC5._

- [x] **READ-14**: The floor delta is stated in BOTH halves of BOTH
      metrics from a SAME-SESSION before/after pair of `pnpm
report:candidates`, and is expected to be ZERO by construction: this
      phase ships no `LessonSource` member and no detector, so a non-zero
      delta means something changed that should not have. _Source: ROADMAP
      Phase 1.3 SC6; `.claude/rules/analysis-quality.md`._

- [x] **READ-15**: Two ADRs (① the read model, ② storage) plus a spec per
      implementation slice exist and PRECEDE their code, provable by
      commit order; ADRs are append-only. The `pnpm docs:field-audit`
      ordering trap is resolved deliberately and the choice is recorded —
      silently weakening the gate to get a document committed is the one
      move D-24 forbids, and it is forbidden because it is this phase's
      own defect performed on this phase's own gate. _Source: D-24;
      `.claude/rules/documentation.md`._

### Deploy Readiness

- [ ] **DEPLOY-01**: A deployment artifact and a chosen hosting target exist, so the application can run and be reached outside a developer's own machine — not just boot locally. _Source: docs/AUDIT-2026-08.md (`intel/context.md`, topic "Audit 2026-08", §7 blocker audit); docs/BACKLOG.md (`intel/context.md`, topic "Backlog", head row 10, "deploy — parked 3× knowingly")._
- [ ] **DEPLOY-02**: The request path is hardened for external exposure — per-IP rate limiting and CORS/security headers — closing the precondition `docs/BACKLOG.md` names for reopening the deploy row. _Source: docs/BACKLOG.md (`intel/context.md`, topic "Backlog", head row 10 precondition); corroborated by `.planning/codebase/CONCERNS.md` ("No rate limiting of any kind on the request path")._

### Mechanics Verification

- [ ] **MECH-01**: A `mechanic_claims` verification ledger exists in Postgres: `id` (slug), `claim` (uk+en), `tier` (M1/M2/M3), `provenance` (datafeed/lobby-protocol/scripted-lab/replay-measured), `status` (verified/awaiting/**unverifiable-by-lab**/stale/refuted — the third a first-class terminal state, not an error), `dependsOn` (jsonb observable), `verifiedOnPatch`, `verifiedAt`, `note`. _Source: SPEC-0074._
- [ ] **MECH-02**: The `#admin` console (`OPERATOR_TOKEN`-gated) gains a «Механіки» section: counts per status, an oldest-first awaiting queue, the unverifiable-by-lab list, and the timestamp of the last lab run. _Source: SPEC-0074._
- [ ] **MECH-03**: At least one `docs/protocols/` M3 protocol runs as a scripted, re-runnable custom-game scenario (Workshop Tools, Lua) and produces a `scripted-lab`-provenance verdict recorded in the ledger; a lab self-test failure marks every `scripted-lab` row stale at once. _Source: ADR-0021 (extends ADR-0015 — "nothing in 0015 is superseded")._

### Vendor Independence (ADR-0023 Stages B–E)

- [ ] **VEND-01**: Match/discovery for a new (uncached) match resolves through the official Valve Web API as the primary path (Stage B), with the STRATZ list query retired from that role; named accepted loss = T2 depth for new matches beyond parser reach. _Source: ADR-0023._
- [ ] **VEND-02**: Replay-acquisition salts are requested through the GC route rather than OpenDota `POST /request` (Stage C), once the founder's account decision is made; named accepted loss = no replacement for `publicMatches` rank-band sampling. _Source: ADR-0023._
- [ ] **VEND-03**: A dated, numbered decision (sample sizes stated, per bracket pair) exists for whether/when benchmarks move to being recomputed from the own corpus (Stage D, building on the ADR-0017 pattern) — ships only with that decision in front of it, never as a default. _Source: ADR-0023, ADR-0017._
- [ ] **VEND-04**: A dated, numbered decision exists for whether/when weekly playback capture stops (Stage E); the named loss (permanent tier-3 coverage of refused CDN clusters) is recorded as a conscious, numbered acceptance — "must never happen as a side effect." _Source: ADR-0023._
- [ ] **VEND-05**: SPEC-0076 (matches-list vendor-down fallback, Stage A) and SPEC-0078 (progress/period vendor-down fallback, Stage A2) are verified against the current codebase, regression-tested, and their `Status:` lines corrected to match reality before Stages B–E build on top of them. _Source: SPEC-0076, SPEC-0078; status-line reliability gap flagged by `.planning/codebase/CONCERNS.md`._

### Rebrand

- [ ] **BRAND-01**: A new product name is chosen (candidates evaluated, domain availability checked) and ready to replace the working name «DotaCoach» on every surface that becomes externally visible. The repo, package names, and internal docs may keep the working name — renaming them is mechanical and carries none of the public-trace cost. _Source: ADR-0018._

### Phase C Gate

- [ ] **GATE-01**: The Phase C external-contact gate is re-measured and confirmed open at execution time: clause 1 (mechanism-rate ≥60% of tier-3-covered reports, per `pnpm report:candidates` — already crossed once, 64.7% on 2026-08-18, but must hold when re-checked); clause 2 as rewritten by ADR-0020 §9 (≥1 NEW teaching source of the episode class — episode-rule already shipped per SPEC-0069, verify it satisfies the clause as written); clause 3 (unchanged), which `docs/BACKLOG.md` ties to Room v0's friends-checkpoint readiness. _Source: ADR-0019, ADR-0020; docs/BACKLOG.md (`intel/context.md`, topic "Backlog", head row 6)._
- [ ] **GATE-02**: The SPEC-0060 navigation/surfaces route-grammar contract (`#/`, `#/progress`, `#/focus`, `#/subscription`, `#/match/<id>[/<view>]`, `#/learn[/<topic>]`, `#admin`, dev-only `#/design`) is confirmed shipped and matches the spec, closing the doc/code status ambiguity `.planning/codebase/CONCERNS.md` flags for it. _Source: SPEC-0060._

### Closed Beta

- [ ] **BETA-01**: The ADR-0008 closed-beta gate is satisfied in full: SPEC-0003 validation active on every generated report (already true — verify, don't rebuild); `pnpm eval` green on the frozen golden set with ≥10 cases; SPEC-0005 (§1 death attribution, §3 higher-bracket comparison) and SPEC-0006 (progress tracking) shipped; the app deployed with minimal instrumentation (activation, return-within-48h, focus set/held) and a feedback channel. _Source: ADR-0008. Note: SPEC-0005 and SPEC-0006 were not part of this ingest's manifest — their current implementation status must be verified directly against the codebase when this requirement is picked up, not assumed from this document._
- [ ] **BETA-02**: 5–10 testers are recruited and using the renamed product post-match, once BRAND-01 and GATE-01/GATE-02 are satisfied. _Source: ADR-0008; ADR-0018; docs/business/STRATEGY-2026H2.md (`intel/context.md`, topic "Strategy — H2 2026")._

## Protected — Existing Behaviour

Shipped and confirmed in the codebase. **Not phase-mapped, not counted in v1
coverage below.** Any phase touching adjacent surface must preserve these
without regression.

- SPEC-0003 — «Урок або мовчання» quality gate (report shape v2), machine-enforced via `validateReportLessonGate` + `eval/hardChecks.ts`.
- SPEC-0018 (cheap half) — `playerStory` field on `POST /api/reports`, acknowledged in narrative, persisted, capped at 500 chars. (The "expensive half" — claim-confirming detectors — is out of scope, see below.)
- SPEC-0068 — Death episodes v1: `EpisodeFacts` computed per death, independently-optional factors, `partial` when a stream is absent.
- SPEC-0069 — Knowledge base v1: hero/phase rules turning episode facts into verdicts, `episode-rule` as a `LessonSource` member.
- SPEC-0073 — Room v0: token-capability match room (ADR-0022), creator-attached personal reports, guest reads.
- SPEC-0075 (Phases 1–2) — Chronology axis component in `packages/ui`, colour-means-severity/geometry-means-team convention.
- SPEC-0077 — Fights on the chronology (death-cluster + networth-swing detection). **Shipped "as a working version"** — the founder holds an open eyeball reservation tracked in `docs/BACKLOG.md`; this roadmap does not re-open it as a requirement, but a phase touching the chronology should read that BACKLOG entry first.

## Closed / Concluded Investigations (no forward action)

Probe-type SPECs whose verdict is already banked. Listed for traceability
only — none map to a phase.

- SPEC-0033 — Go/manta replay-parser probe: verdict GO (decision recorded in ADR-0016).
- SPEC-0034 — "Подарований простір" mirror detector: complete, shipped as `macro.gifted-space`.
- SPEC-0035 — npcId probe: gate FAILS, the ban on using `npcId` as identity stays.
- SPEC-0053 — Item-matchup detector: the composition→purchase trigger FORM is closed by founder decision; the classifier survives as an on-demand probe, not a shipped feature.

## v2 Requirements

None. This ingest carries no PRD or explicit v2 backlog beyond the
exclusions named under "Out of Scope" — there is nothing acknowledged-but-
deferred with requirement-level shape to list here.

## Out of Scope

Explicitly excluded from this roadmap's v1. Documented to prevent scope
creep and re-litigating closed decisions.

| Feature                                                            | Reason                                                                                                                                                                                                                 |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenDota as a tier-2 data source                                   | ADR-0012 — permanently rejected; OpenDota's only remaining role is match-id discovery (`/publicMatches`), a corpus-ingest dependency, not a `ReportDeps` source                                                        |
| Redis caching                                                      | ADR-0006 — Postgres jsonb suffices for MVP; introduce Redis only when a stated latency/short-TTL/multi-instance trigger actually fires                                                                                 |
| New-player/beginner onboarding (persona P3)                        | ADR-0003 — deferred to a future free, SEO-driven top-of-funnel module; the content model stays curriculum-aware so it can be reused later                                                                              |
| SPEC-0018 "expensive half" (claim-confirming detectors)            | Explicitly named future work in SPEC-0018 itself; the cheap half is already shipped and protected above                                                                                                                |
| SPEC-0075 Phase 3 (named future UI specs)                          | Deliberately unshipped per SPEC-0075's own three-phase plan; no successor spec exists yet to derive requirements from                                                                                                  |
| Productionizing the Go/manta parser as a live request-path service | ADR-0016/ADR-0019 — stays operator-CLI-only (`services/replay-parser`, outside the pnpm workspace); turning it into a live service is a separate, ungated future decision, not part of the ADR-0023 vendor-exit stages |
| `docs/WORKFLOW.md` as the current workflow authority               | ADR-0024 names it superseded — GSD / `.planning/` is authoritative now; this roadmap does not restate or re-derive its branching/commit content                                                                        |

## Traceability

| Requirement | Phase     | Status                  |
| ----------- | --------- | ----------------------- |
| SOURCE-01   | Phase 1   | Complete                |
| SOURCE-02   | Phase 1   | Complete                |
| SOURCE-03   | Phase 1   | Complete                |
| AVAIL-01    | Phase 1.1 | Complete                |
| AVAIL-02    | Phase 1.1 | Complete                |
| AVAIL-03    | Phase 1.1 | Complete                |
| AVAIL-04    | Phase 1.1 | Complete                |
| AVAIL-05    | Phase 1.1 | Pending                 |
| AVAIL-06    | Phase 1.1 | Complete                |
| REPORT-01   | Phase 1.2 | Complete                |
| REPORT-02   | Phase 1.2 | Accepted non-completion |
| REPORT-03   | Phase 1.2 | Complete                |
| REPORT-04   | Phase 1.2 | Complete                |
| REPORT-05   | Phase 1.2 | Complete                |
| REPORT-06   | Phase 1.2 | Complete                |
| REPORT-07   | Phase 1.2 | Complete                |
| READ-01     | Phase 1.3 | Complete                |
| READ-02     | Phase 1.3 | Complete                |
| READ-03     | Phase 1.3 | Complete                |
| READ-04     | Phase 1.3 | Complete                |
| READ-05     | Phase 1.3 | Complete                |
| READ-06     | Phase 1.3 | Complete                |
| READ-07     | Phase 1.3 | Complete                |
| READ-08     | Phase 1.3 | Complete                |
| READ-09     | Phase 1.3 | Complete                |
| READ-10     | Phase 1.3 | Complete                |
| READ-11     | Phase 1.3 | Complete                |
| READ-12     | Phase 1.3 | Complete                |
| READ-13     | Phase 1.3 | Complete                |
| READ-14     | Phase 1.3 | Complete                |
| READ-15     | Phase 1.3 | Complete                |
| DEPLOY-01   | Phase 2   | Pending                 |
| DEPLOY-02   | Phase 2   | Pending                 |
| MECH-01     | Phase 3   | Pending                 |
| MECH-02     | Phase 3   | Pending                 |
| MECH-03     | Phase 3   | Pending                 |
| VEND-01     | Phase 4   | Pending                 |
| VEND-02     | Phase 4   | Pending                 |
| VEND-03     | Phase 4   | Pending                 |
| VEND-04     | Phase 4   | Pending                 |
| VEND-05     | Phase 4   | Pending                 |
| BRAND-01    | Phase 5   | Pending                 |
| GATE-01     | Phase 5   | Pending                 |
| GATE-02     | Phase 5   | Pending                 |
| BETA-01     | Phase 6   | Pending                 |
| BETA-02     | Phase 6   | Pending                 |

**Status legend** (the non-standard tokens this table uses, one clause each):

- **Pending** — not yet started, or started but not yet satisfying its body.
- **Deferred** — measured and not shipped, and still read as owed; the gap
  stays open for a future phase to close.
- **Accepted non-completion** — measured and refused under a pre-registered
  kill rule, and the founder has ruled the refusal is not a debt any phase
  owes. Distinct from `Deferred`: nothing is owed until the refused
  measurement's own reopening condition fires on its own (see REPORT-02's
  2026-08-30 ruling above for the worked example). Distinct from `Complete`:
  the requirement's body is still unmet and its checkbox stays unticked.

**Coverage:**

- v1 requirements: 46 total
- Mapped to phases: 46
- Unmapped: 0 ✓

---

_Requirements defined: 2026-08-20_
_Last updated: 2026-08-20 after initial project setup (ingest-driven, mode: `new-project-from-ingest`)_
_Last updated: 2026-08-22 — AVAIL-01…AVAIL-06 minted for Phase 1.1, whose ROADMAP entry carried `Requirements: TBD` because its ids are derived at planning time; coverage 18 → 24._
_Last updated: 2026-08-22 — REPORT-01…REPORT-07 minted for Phase 1.2, whose ROADMAP entry carried `Requirements: TBD` because its ids are derived at planning time; coverage 24 → 31._
_Last updated: 2026-08-23 — Phase 1.2 dispositions set by `01.2-07-PLAN.md` Task 3, reading each body clause-by-clause against what shipped across Plans 01–07: REPORT-01/03/04/06/07 Complete, REPORT-02 Deferred (self-attribution shipped, length-mismatch refused under its own necessity floor), REPORT-05 Pending (extraction complete under the founder's `full` token, the mobile-as-own-layout clause still undesigned). Coverage unchanged at 31; no id added or removed._
_Last updated: 2026-08-23 — READ-01…READ-15 minted for Phase 1.3, whose ROADMAP entry carried `Requirements: TBD` because its ids are derived at planning time; coverage 31 → 46._
_Last updated: 2026-08-25 — Phase 1.3 dispositions set by `01.3-17-PLAN.md` Task 2, reading each body clause-by-clause against what shipped across Plans 01–16 (never off a plan's own `requirements:` frontmatter): READ-01 Complete (three-layer generated inventory + index, Plans 10/11/12); READ-02 Complete (layer 3 at parity, 282 registrations code-generated, engine plumbing segregated, Plan 12); READ-03 Complete (both halves — `goParserLauncher.ts` reuse, D-11a, Plan 04; the single-pass census fold, D-10, Plan 10 — proven byte-identical against the standalone census twice; the weekly `replay:acquire`/`replay:reparse-local` doors now feed the inventory with no second command); READ-04 Complete (SPEC-0089's designed sample reports 101/127 heroes, 7/8 brackets, Plan 15 — the founder APPROVED acquiring the 9-match sample, but `hasDerived`'s reuse-avoidance guard defeated it net-zero, an open architectural gap recorded in `docs/BACKLOG.md` rather than smoothed into a refusal); READ-05 Complete (three drift legs halt with acknowledgement, MIN_SIGNATURE_FILL_RATE_DELTA_PP=2 ships with its two-rate comment, Plan 13); READ-06 Complete (`declared OR observed`, the second failure mode, `CLAUDE.md` rewritten in the same commit as `docsFieldAudit.ts` — `de7fa48`, Plan 14); READ-07 Complete (all four D-13 floor items — eleven types Plan 08, `heroDeath` widened and `ownedUnitSample` time-aware Plan 09, the armour/resistance pair Plan 04); READ-08 Complete (all 25 types + 16 fields verdicted against SPEC-0088's pre-registered rule, zero resurrections, Plan 15); READ-09 Complete (every `contract.json` field questioned, red-checked in both languages, Plan 04); READ-10 Complete (SPEC-0090, 964 minted / 183 described as a stated rate, a third `docs:field-audit` fatal mode fencing `inferred` citations, Plan 16); READ-11 Complete (`itemStates` re-encoded, 113.46→43.71 MB measured, landed before Plans 07–09 banked new streams, Plan 06); READ-12 Complete (`stream_manifest` records attempted streams, NULL pre-column, `formatCoveragePair` the one renderer, the 1,162 frozen rows untouched, Plan 07); READ-13 Complete (three OOM tools stream under the default heap, byte-identical to the flagged baseline; `docs/RUNBOOK.md`'s one remaining literal mention of the flag is a regression-guard warning naming any recurrence a bug, not an instructional step — a plan-instrument false positive in this plan's own mechanical substring check, documented in `01.3-17-SUMMARY.md`, Plan 03); READ-14 Complete (this plan's own Task 1 — same-session before/after `pnpm report:candidates`, delta ZERO on all four figures, by-source and §1 identical, 1,633 analyzed both times); READ-15 Complete (ADR-0025 + ADR-0026, a spec per implementation slice, each preceding its code by commit order, the D-24 ordering trap resolved deliberately and recorded, Plans 01/02/05). Coverage unchanged at 46; no id added or removed._
_Last updated: 2026-08-30 — REPORT-02's 2026-08-23 FOUNDER RULING (holding the requirement open pending corpus growth) is reconciled, not overwritten, by a new 2026-08-30 FOUNDER RULING ("ACCEPTED NON-COMPLETION"), citing `docs/specs/0081-death-events-shape.md` § Results re-measured the same day at 34/19,880 (0.171%), still below the 100-slot necessity floor (`01.2-08-PLAN.md` Task 1). The requirement's checkbox stays unticked and the length-repair arm stays unbuilt; only the phase-level debt is retired. Traceability status `Deferred` → `Accepted non-completion`; a status-token legend added beneath the table. Coverage unchanged at 46; no id added or removed._
_Last updated: 2026-08-30 — REPORT-05 set Complete by `01.2-10-PLAN.md` Task 3, reading its body clause by clause against Plans 07/09/10: extraction and the web-only-wrapper naming stay MET from Plan 07; the "mobile design evaluated as its own layout" clause the 2026-08-23 ruling held open as «прогалина» is now MET — Plan 09's ruled band-by-band contract (SPEC-0083 § Mobile contract) shipped as code in Plan 10 (`ReportLayout`, `useReportLayout()`, the `sm:grid-cols-4` fallback REMOVED). The founder's own phone-width walkthrough has not run this phase (blocked by the same unreachable Postgres REPORT-04's ruling named) and is recorded as a distinct, still-outstanding step from the body's own textual clauses, exactly as REPORT-04's own ruling already treated its live walkthrough — not a fourth clause the body itself states. The 2026-08-23 FOUNDER RULING's channel-capability description (a `claude-design` MCP bridge with `render_preview` and a comment round-trip) is corrected append-only: that server does not connect (`FIRST_PARTY_AUTH_REJECTED`), and the authorized `DesignSync` channel exposes neither capability — no future plan may promise a bridge-rendered screenshot. Traceability status `Pending` → `Complete`. Coverage unchanged at 46; no id added or removed._

_Last updated: 2026-08-30 (second entry, same day) — REPORT-05's `Complete` disposition CORRECTED BY DISCLOSURE, on the founder's ruling «приймаю прогалину», after `01.2-VERIFICATION.md` found it complete-by-omission. What was wrong: the entry above set `Complete` while `docs/specs/0083-report-information-architecture.md` simultaneously carried a Band-4 acceptance criterion marked `[ ] UNMET`, and neither this file nor `.planning/STATE.md` disclosed that anywhere — unlike their correct disclosure of the still-outstanding founder walkthrough. A disposition that hides a known unmet criterion of its own contract is the defect, not the criterion. What the ruling settled: the CRITERION was wrong, not the code. SPEC-0083 § Mobile contract band 4 had specified that a finding's title and evidence stack on `phone` "rather than side by side on a shared baseline as `wide` does" — a delta from a `wide` composition that does not exist and never did, since `InsightCard.tsx` has been `flex-col` in every mode it has ever had. The clause was written by `01.2-09` Task 3 from the CANON (`Match.dc.html` composes its detail rows with `align-items:baseline`), not from the shipped component. The phone side was already what the contract wanted; Plan 10 correctly declined to fabricate a difference and recorded `UNMET` rather than ticking it. Both were corrected on the record rather than by overwrite: § Mobile contract band 4 now states stacking in BOTH layouts with a dated correction naming the canon's baseline row as an unadopted canon detail and not a debt, and the acceptance criterion is resolved with its superseded text kept verbatim for audit. `Complete` therefore stands, and now discloses what it rests on. STILL OUTSTANDING and unchanged by this ruling: the founder's own phone-width walkthrough, listed under `01.2-VERIFICATION.md`'s `human_verification`, which no test and no screenshot can substitute — `DesignSync` exposes no `render_preview` and no comment round-trip. Traceability status unchanged (`Complete`). Coverage unchanged at 46; no id added or removed._
