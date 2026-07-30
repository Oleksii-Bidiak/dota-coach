# Backlog

The task queue that survives AI sessions. One home for "what's next" —
sessions pick from the top, ROADMAP holds the phase-level plan, specs hold
the contracts.

**Conventions:**

- Priorities: **P0** = next up, **P1** = after P0s, **P2** = when it hurts.
- A session picks the top unblocked task it can finish, works spec-first
  (write-spec skill for the non-trivial ones), and moves the line to Done
  with the commit hash — in the same commit as the work when practical.
- Adding/reordering is cheap: edit this file, one-line rationale in the
  commit message. Anything phase-sized goes to `ROADMAP.md` instead.

## P0 — next up (order per ADR-0008: 0003 → verify → 0005 §1+§3 → 0006 → deploy → beta)

- [ ] **Deploy pipeline** (moved up from P2/P1 per ADR-0008):
      Railway/Fly + managed Postgres (PITR), env with STRATZ token, deploy
      from `develop` (closes the Phase 0 gate).
      _CI is done: lint + typecheck + test + build run on push, and since
      2026-07-28 (SPEC-0010) with a Postgres service and `db:migrate`, so the
      `skipIf(DATABASE_URL)` suites actually execute instead of skipping
      green._

## Founder queue — batched synchronous work (rule of 2026-07-30)

Everything that needs the founder LIVE collects here instead of blocking the
session that produced it. Batch it: one sitting clears the queue at a wave
boundary, or when ≥3 items wait. Sessions APPEND here; they do not ask.

- [ ] **Batch-2 matchup card review — deploy blocker.** 9 agent-authored
      cards shipped 2026-07-29; four still have no verdict: Witch Doctor,
      Snapfire, Necrophos (rotation), Sniper (`6eeefb7` closing note).
- [ ] **M3 demo-lobby questions (2 queued; custom-game lab trigger is ~5,
      ADR-0015 addendum):** the two tower-aggro claims from the curriculum
      topic. (The Reaper's Scythe dispute is NOT here — `6eeefb7` closed it
      from Valve's own datafeed, M2, in the founder's favour.)
- [ ] **Walkthrough queue:** SPEC-0026 (playback capture) + SPEC-0027
      (playback mapping) — 2 awaiting; run when the batch rule fires (≥3, or
      a wave boundary — one is right now, so the next live session qualifies).

## P1 — high value, not blocking closed beta

_Empty._ Everything here shipped on 2026-07-28, including the three items the
track created for itself. One deliberate deferral stays listed, because it is
not waiting on a decision — it is waiting on the deploy.

- [ ] **`MIN_WINRATE_GAP` does not gate anything — measured 2026-07-29,
      founder decision needed.** `pnpm period:sweep` cuts the founder's 1587
      cached summaries into non-overlapping stretches and re-runs each one with
      its win/loss ORDER permuted — the only input window selection reads. Real
      histories clear the 15 pp gate in 26/26, 15/15, 7/7 and 3/3 stretches at
      sizes 60/100/200/500. **Shuffled ones clear it in 99–100% of 200 runs
      each, and the median gap is the same number**: 45.0 vs 45.0 at size 200,
      55.0 vs 55.0 at 500. Stable across seeds. So `WINDOWS_INDISTINGUISHABLE`
      is a branch that cannot fire for a real player, and "best stretch vs worst
      stretch" is a separation that pure noise reproduces — which is the failure
      `.claude/rules/analysis-quality.md` names by name ("extreme windows exist
      in pure noise"). Note the p95 of the shuffled gap is ABOVE the real median
      at every size (45/55/60/65 pp), so there is no threshold that keeps the
      real signal and rejects the noise — raising the constant is not the fix.
      The options are a different null (compare against the player's own
      shuffled distribution, which the sweep already computes), or dropping the
      best/worst framing for something that survives the control. Not a code
      change until the founder picks one; the findings themselves stay honest
      because every one is phrased as a correlate.
- [ ] **Per-IP rate limit on `/api/auth/steam/return`** (SPEC-0012 open item,
      P0-coupled). Every local gate on that route is attacker-writable, so
      cheap-reject makes a hostile request cheap for STEAM, not for us. The
      nonce is bounded and indexed and both stores prune, so it is no longer a
      memory-exhaustion path — what remains is an unauthenticated route that
      can be made to POST outward. Belongs with the deploy, where a proxy does
      it properly (ADR-0007 defers the general case).

## P2 — when it hurts / Phase 2 seeds

**Execution order (founder decision 2026-07-28).** P2 runs now, ahead of the
P0 deploy. Work goes in waves of at most **two** concurrent tracks — a git
worktree plus `develop`, or two worktrees with `develop` idle. Never three:
setup is ~20 min + a database clone per tree, and `docs/QUIZZES.md` already
carries two walkthroughs at `awaiting` from concurrency of one.

Two invariants hold the schedule together, and both exist because of one
specific file:

- **One owner per wave for `packages/core/src/i18n/detectors.ts`.** A new
  detector edits it in three places (interface, `en`, `uk`), and git will
  happily merge two worktrees into a file where `en` has key X and `uk` has
  key Y. The `Record<Locale, DetectorMessages>` at the tail usually turns
  that into a compile error — but a design that relies on a compile error to
  do its job is how a wrong-language string reaches production.
- **One migration-bearing item per wave.** `apps/api/drizzle/meta/_journal.json`
  is an append-only array; two trees both appending `idx: 9` conflict
  textually, and a mis-resolution ships a migration that silently never runs.

| Wave | Track A                                                                    | Track B                    |
| ---- | -------------------------------------------------------------------------- | -------------------------- |
| 0    | `develop` alone: corrections, number stubs, RUNBOOK §7, hook fix           | —                          |
| 1    | ADR-0012 + withdrawals + STRATZ introspection probe                        | matchup cards              |
| 2    | SPEC-0024 CS series (farm flatline, lane-opponent diff)                    | ADR-0013 replay recon      |
| 3    | SPEC-0025 ward timing + sentries                                           | curriculum (+ hash router) |
| 4    | SPEC-0019 rotation facts v0 ✅                                             | SPEC-0017 focus catalog ✅ |
| 5    | SPEC-0022 query v2 + refetch ✅                                            | patch-aware content        |
| 6    | SPEC-0026 playback capture — `develop` alone (the wave's one migration) ✅ | —                          |
| 7    | playback mapping at the edge (`mapStratzPlayback` + core types) ✅         | —                          |
| 8    | SPEC-0021 decision freeze-frames (write the spec first — it is a stub)     | —                          |
| 9    | dead-map-death detector — first assertive tier-3                           | —                          |
| 10   | rotation attribution / lane state (tier-3 on SPEC-0019 stems)              | —                          |
| 11   | space creation (the WK case — its playback is captured)                    | —                          |
| 12   | player's story                                                             | —                          |
| 13   | structured findings — `develop` alone, nothing else in flight              | —                          |

**Waves 6+ were reordered on 2026-07-30 (the tier-3 pivot; ADR-0013
ratified).** The coaching-rate is 21.2% and only 10.0% carries a §1
mechanism (baseline 2026-07-30) — and only tier-3 mechanisms move it — so
capture and the detectors it feeds go ahead of player's story and structured
findings — narrating better around observations does not fix a report that has
nothing to teach. The tier-3 waves run single-track: every detector wants
`i18n/detectors.ts` (one owner per wave), and the perishable capture window
prices delay in permanently lost corpus, so nothing competes with it for a
session. The 2026-07-28 decision that P2 runs ahead of the P0 deploy was
reaffirmed with the pivot.

**Wave 1 was rewritten on 2026-07-28**, mid-flight, because its own probe
disproved its premise (ADR-0012). What replaced OpenDota is not a substitute
vendor — it is the data we were already caching and not reading.

Pairings are not arbitrary: each wave gives the detector catalog to exactly
one track and the web trio (`App.tsx`, `api.ts`, `i18n.tsx`) to the other. The
four new tier-2 detectors all want that catalog, which is why they occupy four
consecutive waves instead of shipping together. Wave 4 is safe beside the focus
catalog only because rotation facts are observation-only and therefore emit no
focus, so they never contend for `pickFocus` in `analyze.ts`.

`docs/BACKLOG.md` itself never enters a worktree — a Done entry is a separate
`docs:` commit on `develop` after the fast-forward merge, which is also the
only place the commit hash the convention asks for actually exists. Worktree
recipe and the merge protocol: `docs/RUNBOOK.md` §7.

- [ ] **Matchup card coverage — the rest of the hero pool** (follow-up to
      SPEC-0005 §2, founder question 2026-07-27 "хіба не потрібно описувати
      усіх героїв?"): the seed batch covers the heroes that actually trigger
      the §2 attachment most often; full coverage of ~126 heroes is a
      CONTENT track, not a code task — the mechanism ships done and a new
      card is one object plus a green content test. Ship in evidence-ranked
      batches (next batch = next tier of the corpus trigger table), each
      card carrying a stable mechanism + a number-bearing action + founder
      review. Cards for heroes that never kill in lane would be dead code:
      Crystal Maiden/Venomancer/Ogre Magi appear in 88 of the founder's
      games and trigger once between them.
      **Batch 2 shipped 2026-07-29** (9 cards, 26 total): Anti-Mage,
      Juggernaut, Zeus, Witch Doctor, Snapfire, Necrophos ×2, plus the missing
      rotation cards for Sniper and Skywrath Mage. §1 coaching lessons
      114 → 153 on the corpus; **truly silent triggers 210 → 171**, and that
      −39 equals the +39 in lessons exactly. **They are agent-authored and NOT
      founder-reviewed — that review is a deploy blocker**, and two claims were
      already pulled before shipping (see below). The ranking comes from `pnpm
cards:coverage`, which reads the trigger off the shipped attachment rule
      rather than a copy of it.
      **Read "uncovered" carefully.** A trigger with no card is silent only on
      the LANE tag: a rotation with no card still gets the vision-vs-roamer
      action, and a rotation on a hero with a lane card gets that card via
      `findMatchupCard`'s tag fallthrough. So the Sniper/Skywrath rotation
      cards added zero lessons — they bought specificity. Rank the next batch
      by the lane column, which is where the silence actually is.
      **Next tier, straight off that table** (all `deaths-in-lane`): Jakiro 6,
      Silencer 6, Slark 6, Techies 6, Phoenix 6, Mars 6, then the 5s — Lich,
      Wraith King, Phantom Assassin. (Those counts are TRIGGERS from
      `cards:coverage`, not churn — do not read them against the numbers below.)
      **The Techies caution was a hunch and `pnpm mechanics:volatility` refutes
      it.** Over 7.38 → 7.41d, Techies' abilities were touched 5, 5, 2 and 2
      times — while `juggernaut_blade_fury`, which we ALREADY shipped a card on,
      was touched **6** times and sits in the game's top 15. Churn for the nine
      shipped cards:

      | ability                     | patches touched | last  |
                                              | --------------------------- | --------------- | ----- |
                                              | juggernaut_blade_fury       | 6               | 7.41d |
                                              | necrolyte_ghost_shroud      | 5               | 7.41  |
                                              | snapfire_firesnap_cookie    | 4               | 7.41d |
                                              | antimage_mana_break         | 3               | 7.41b |
                                              | zuus_thundergods_wrath      | 1               | 7.41  |
                                              | witch_doctor_maledict       | 1               | 7.40  |
                                              | necrolyte_heartstopper_aura | 1               | 7.38  |
                                              | skywrath_mage_ancient_seal  | 1               | 7.38  |
                                              | sniper_shrapnel             | 0               | —     |

                                              Read it as risk ranking, not invalidation: Blade Fury's spell immunity is
                                              the ability's identity and six touches are probably number tweaks. That
                                              gap is exactly why `dependsOn` names a FIELD — churn ranks what to watch,
                                              the snapshot diff says what actually broke.
                                              The other caution stands and no measurement touches it: a hero whose lane
                                              kills have no single stable mechanism still gets no card, because silence
                                              beats a card that has to hedge.
                                              **Two claims pulled at review, both recorded in their `sourceNote`:** a
                                              Reaper's Scythe clause (author said its damage scales with the target's
                                              missing health, reviewer said damage scales with intelligence and only
                                              the disable duration scales with missing health — neither could verify,
                                              so it does not ship; settleable in a demo lobby alongside the tower
                                              questions), and a Magic Stick tip on Anti-Mage (the stick charges on
                                              enemy SPELL CASTS and Mana Break is a passive attack modifier, so the
                                              tip is right on Rubick/Ember/Skywrath and wrong here).

- [ ] **Extract the shared `stopOrThrow` run-stop helper** (code-reviewer
      finding on SPEC-0026, 2026-07-30): `ingest.ts`, `highMmrIngest.ts`,
      `publicIngest.ts` and now `playbackCapture.ts` each carry the same
      three-branch stop/skip classification — the rule-of-three line was
      crossed at the third copy. One helper in `corpus/`, four call sites,
      before a fifth CLI copies it again.
- [ ] **Backfill `dependsOn` on the 17 seed matchup cards** (SPEC-0020 §A):
      the 9 batch-2 cards declare what they rest on; the seed batch predates the
      mechanism and was founder-reviewed on 7.39 under the older "checked against
      patch X" convention. The gap is PINNED by
      `apps/api/src/content/contentProvenance.test.ts`, which asserts the count
      is exactly 17 — so it fails the day someone adds a card without
      provenance, and again the day the backfill lands. When it reaches 0, make
      `dependsOn` required on `MatchupCard` and delete the pin. Same job for
      `CurriculumCard` and `QuizQuestion`, which carry none at all yet.
      Cheap to do: `data/mechanics-snapshot.json` already holds every ability
      and item, so choosing a card's observables is a lookup, not research.
- [ ] **Report engages the player's story** (judge signal 2026-07-27): with
      `playerStory` in the judge context, the judge systematically penalizes
      reports that ignore the player's own hypothesis («не відповів на
      гіпотезу про інтернет/суперників») — 3 of 4 score drops in the first
      judged run. Today the report pipeline never sees a story; product
      shape would be an optional "як тобі ця гра?" self-assessment input
      whose claims detectors confirm/refute with numbers (the founder's
      original ai-coach motivation: «не розумію, чому гра йде/не йде»).
      Until then, read those judge notes as a product gap, not noise.
      **Split it in the spec, and put the cheap half first**: storing the
      story as report/judge CONTEXT (never as evidence) already closes the
      measured judge penalty. The expensive half — detectors that confirm or
      refute the player's claims — runs into a hole that needs its own
      paragraph before any code: `allowedNumberTokens`
      (`packages/core/src/llm/groundedness.ts:220-237`) builds its number
      whitelist from insight text. If a player writes «мене вбили 8 разів
      через пінг», the token `8` must NOT enter that set, or the gate starts
      licensing the narrator to assert a user's guess as a finding.

- [ ] **A golden-set case where `macro.vision-gap` fires** (SPEC-0025 follow-up)
      — the detector ships on unit tests plus a measured corpus fire rate, and
      **no frozen case exercises it**: all five support cases in the set happen
      to have no qualifying blackout. Candidates from `pnpm report:candidates`:
      `8678912769` (Venomancer pos5, §1 lesson + a 3:14 window at 12:47) and
      `8289468120` (Crystal Maiden pos5, an 11:20 window). Freezing either also
      needs `capture:playback` in the same sitting (ADR-0013 perishability).
- [ ] **Tier-1 detector leftovers** — `campsStacked` (camp stacking),
      `buybackCount` (buyback discipline), `stunDuration` (ability usage).
      **Premise corrected 2026-07-28:** the earlier version of this line called
      all three 🟢 tier-1 on the strength of SKILL-CATALOG saying "(field
      live-verified)" for `campsStacked`. That verification was of the
      **`heroStats` aggregate row**, a different type; the per-player match
      field is unprobed, and the other two have no probe behind them anywhere.
      All three now wait on `pnpm --filter @dotacoach/dota-client
probe:stratz-stats`, which says whether they exist at all.
- [ ] ~~OpenDota parsed-match source (4a)~~ and ~~tier-2 detectors on OpenDota
      (4b)~~ — **withdrawn 2026-07-28, ADR-0012.** The verify-first probe killed
      the premise: `od_data.has_parsed` is false on every match probed,
      including one from `/proMatches`, and not one of `lh_t`, `purchase_log`,
      `obs_log`, `teamfights`, `lane_efficiency_pct` exists in a response. The
      line above them claimed those fields were "probe-verified"; they never
      were. OpenDota stays for match-id discovery only. Re-runnable check:
      `pnpm --filter @dotacoach/dota-client probe:opendota`.
      **Amended hours later, same day:** the first introspection of
      `MatchPlayerStatsType` found 37 fields where our query selects 3. Item
      timings, starting buy, TP/smoke discipline, denies, camp stacking, APM
      and dewarding's kill half all have a STRATZ source after all
      (`itemPurchases`, `deniesPerMinute`, `campStack`, `actionsPerMinute`,
      `wardDestruction`) — they moved to SPEC-0022, which grew from a
      four-field top-up into the batch that carries most of tier-2. Genuinely
      sourceless now: `lane_efficiency_pct`, teamfight objects, buyback count.
- [ ] **Warm-up effect as a SPEC-0002 period factor** — game 1 of a session
      vs the rest (catalog row 81, 🟢 tier-1). Lives entirely in
      `packages/core/src/analysis/period.ts` + `i18n/period.ts`, which the
      report pipeline never touches — the cheapest item in P2 and the safest
      filler for any wave with a free slot. Factors are pre-registered:
      spec change in the same commit (SPEC-0002).
      **Landmine, 2026-07-29:** it is only cheap while it compares fields the
      summary row carries. The moment a factor compares a deep-payload field
      against "the player's history" it must reuse the between-the-windows
      coverage bar in `performanceMedian` — `periodService` enriches the two
      windows and nothing else, so the naive version reproduces the
      median-of-extremes bug that fix just removed.
- [ ] **Is the period report's window enrichment worth its calls?** (falls out
      of the SPEC-0002 factor-5 fix, 2026-07-29.) `periodService` deep-fetches
      up to 40 window matches per cold period report, and since cs@10 and KP
      can no longer reach `performance-median` at any history the windows do
      not cover, none of it feeds a period finding (`laningDeaths` never did).
      Three honest options: drop the enrichment from the period path (saves up
      to 40 calls, keeps the report identical); keep it purely as cache warming
      for reports/progress and say so in the code; or give the period report a
      factor that actually uses the depth. Measure first with `pnpm
period:sweep` — it runs the real `generatePeriodReport` offline.
- [ ] **Curriculum topics — the other nine** (follow-up to SPEC-0016): the
      shell, the router and the tower-mechanics topic shipped; the remaining
      nine SKILL-CATALOG §6 topics are a CONTENT track, exactly like matchup
      card coverage. A new topic is one object plus a green content test.
      **Founder topic list, support play (2026-07-29, SPEC-0017 walkthrough):**
      peeling for the carry, pulling waves to deny XP, contesting the rune on
      the 4:00 timer, ganking mid, and "creating space" as the idea that ties
      them together. Offered as focus-catalog candidates; they belong HERE
      instead, and the distinction is the useful part: a focus is a measurable
      goal with a verdict, a topic is knowledge that needs explaining. None of
      these five is measurable from cached data at any price — positions, rune
      events and wave state are tier-3 and do not exist without a replay
      parser — so as focuses they could only ever be silent, while as topics
      they need nothing but writing.
      **Order them by patch stability, not by perceived value** — there is no
      invalidation mechanism until SPEC-0020, so map knowledge (rune and
      spawn timings) rots fastest and neutral-creep tables next. The seed
      topic was founder-reviewed on 2026-07-29 (facts confirmed, patch
      `7.41d` recorded); what is left from it: **two tower-aggro claims
      nobody could confirm** — whether the aggro radius is smaller than the
      attack range, and whether tower aggro can be pulled onto creeps (the
      agent says no; if yes, one card and one question are wrong) — both
      settleable in a demo lobby, see the header comment in
      `packages/core/src/curriculum/topics/towers.ts`; and nothing counts
      curriculum usage (see the note in SPEC-0016 §C).
- [ ] **Patch-aware content** (SPEC-0020, rewritten 2026-07-29, draft awaiting
      founder approval) — a typed `checkedOnPatch` on curriculum cards, quiz
      questions and matchup cards, the live patch read from `gameVersionId` on
      matches we already cache, and an operator-only staleness report. Never a
      user-facing "may be outdated" badge and never auto-suppression: the first
      hands our maintenance problem to the player, the second silently empties
      the curriculum the week after every patch.
      **The benchmark half is withdrawn — ADR-0014.** `HeroStatsQuery.stats`
      takes no patch argument, so a patch-scoped aggregate cannot be requested
      at all; `week` is the only time filter STRATZ has. The per-pool patch
      digest went with it — its input does not exist. Not a loss worth
      mourning: the comparison layer was always the patch-resilient half,
      because a player is measured against their own bracket right now and both
      sides of that comparison move together when the game changes. What rots
      is what we hand-wrote, and that is exactly what the surviving half fixes.
- [ ] **Structured-findings storage → render-at-display** (founder UX
      question 2026-07-20): store computed findings instead of rendered
      text so the template part of a stored report can re-render in the
      viewer's locale for free (LLM narrative stays in its generation
      language). Removes the "generated in the wrong language → pay to
      regenerate" edge. Big refactor of report persistence — needs an ADR
      when prioritized. **Must land when nothing else is in flight**: its
      blast radius covers the files every other P2 item edits, so a worktree
      is actively harmful here.
- [ ] **Decision freeze-frames** (Phase 2; renamed from "decision quizzes"
      2026-07-28 — `docs/QUIZZES.md` already exists and means the
      `implement-spec` handoff-quiz log, so shipping a product feature under
      that word costs a session of confusion): freeze-frames from the user's
      own matches; the honest format when detector certainty is low.
      `docs/SKILL-CATALOG.md` proposal 3 makes the stronger case than "Phase
      2" does — this is what lets the 🔴 rows ship before the replay parser
      exists.
- [ ] Per-minute rate limiter with interactive-priority queueing (ADR-0007
      deferred trigger: background ingest contends with live traffic).
      Sequenced strictly AFTER the OpenDota source (4a): both rewrite the
      signature of `apps/api/src/budget/callBudget.ts`, and doing 11 first
      means writing that signature twice — 4a has to introduce per-vendor
      caps anyway.

## Done

- [x] **Wave 6 — SPEC-0026 playback capture while fresh** (`0f8e0ff` ADR-0013
      decision, `674192d` spec, `155a7de` implementation, `f5a1ed0`
      corpus:stats coverage line) — 2026-07-30, the tier-3 pivot's first
      shipped wave. First live run banked 131/153 of the founder's in-window
      matches (22 empty = parse lag, weekly retry); high-MMR etalon exposed as
      having ZERO fresh matches (newest 2025-02) — etalon capture needs a
      fresh `corpus:ingest --high-mmr` first; 3 lost golden cases confirmed
      unrecoverable. Coaching-rate floor landed alongside (`3c3e7ef`):
      21.2% / §1 10.0% baseline.
- [x] **Wave 7 — SPEC-0027 playback mapping at the edge** (`17ccae5` spec,
      `7e90409` implementation) — 2026-07-30. Core owns the tier-3 vocabulary
      (`MatchPlayback` + five streams), dota-client owns the one zod-guarded
      mapper, every stream sorted by `timeSeconds` in one place, validated
      against all nine golden captures. `csEvents.attacker`/`npcId` semantics
      remain unverified — probe before any detector consumes them. Coaching-
      rate delta: none, by design — this wave ships vocabulary, not lessons;
      the floor stays 21.2% until wave 8+.
- [x] **`DELTA_WINDOW` 10 → 15** (SPEC-0006 amended in the same commit) —
      founder decision 2026-07-29: raise the constant rather than write a
      carve-out. Stat deltas ARE a cross-match comparison, so the ≥15-game rule
      applies; `DEATH_PATTERN_MIN_GAMES = 10` stays where it is because it
      compares nothing and says so in a comment. Zero vendor calls (30 games fit
      inside the 40 already paged); the cost is silence on accounts with 20–29
      stored games. Two pins added so neither half can drift back: the ≥15 rule
      in core, and `PROGRESS_HISTORY_GAMES >= DELTA_WINDOW * 2` in the API —
      both mutation-checked, the second one because raising N past 20 would
      otherwise make the deltas silently never compute.
- [x] **`matches.fetched_at` corrected on all 2398 corpus rows** — founder
      authorised the bulk UPDATE 2026-07-29. The SPEC-0022 refetch rewrote
      `raw` and left the timestamp, so every row claimed to have been fetched
      days before its own payload. Set to `2026-07-29 12:12:50+00`, the moment
      commit `026a838` fixed the write path — before it the refetch was a no-op
      against `onConflictDoNothing`, so no row's current payload can predate it.
      A lower bound on purpose: erring early means a future staleness check
      refetches, never that it trusts a payload as fresher than it is. Backup
      taken first (`backups/dotacoach-2026-07-29T17-04-06.sql.gz`); the script
      already sets the column correctly for future runs.
- [x] **STRATZ match query v2 + one corpus refetch** (SPEC-0022, `4918175` + `9b0130e` + `026a838` + `bd10561` + `7039d20` + `fd5f64d`) — wave 5 track A.
      The inventory is now complete: 56 fields on the match type and 55 on the
      player type against the 7 and 16 we selected. **The rule moved**, with
      arithmetic behind it: a call fetches a MATCH, not a field, so quota is
      indifferent to query width. What a wide query costs is payload (25 → 77
      KB/match) and other people's data — so the line is now "do we know what it
      weighs, and is it about someone else", while the consumer rule survives in
      `map.ts`. **Wide fetch, narrow map**; nothing new is mapped, because
      neither `leaverStatus` nor `gameVersionId` has a shipped consumer yet.
      Excluded on privacy, not cost: `chatEvents` (nine other players' chat),
      `spectators`. Excluded on measured weight: `playbackData` (791 KB/match,
      32× everything else, and perishable).
      **The probe earned its keep twice.** It killed this spec's own motivating
      number — the 192 ROLE_UNRESOLVED matches are not missing a label, 192 of
      192 are unparsed — and it dropped three fields that were empty or
      duplicated (`averageRank`, `actualRank`, `streakPrediction`).
      **The refetch changed reports, which the spec had predicted it would not**:
      41 rows were cached the day before `attacker` entered the query, so death
      attribution had been blind on them for two weeks. §1 lessons 111 → 114,
      rotations 434 → 448. The lesson is a qualification of ADR-0006 worth
      carrying: a finished match is immutable, **the vendor's data about it is
      not**.
      2398 matches refetched over six runs, five of them cut short by vendor
      503/504 — resumability cost 12 wasted calls in total, and slowing the pace
      did not help (recorded as an unconfirmed hypothesis, not a finding).
      Golden set topped up additively: 12 merged, 0 conflicts, `pnpm eval` PASS.
      **Open:** 2398 rows carry a `fetched_at` that predates their payload —
      `replaceMatch` did not update it. Fixed for future runs; the existing
      dates need a bulk UPDATE nobody has authorised, and nothing reads that
      column today.
- [x] **Focus catalog / user-selectable focuses** (SPEC-0017, `87ba03e` + `644549b` + `43e68cb`) — wave 4 track B.
      The founder idea from 2026-07-20, and the constraint that decided its
      size: progress can judge **five** metrics, so the honest version of a
      catalog is a short list. A goal we cannot follow through on is the
      invented target the whole gate exists to prevent.
      **The target is never invented either** — it is a value the player
      already records in `1 - FOCUS_HOLD_RATE` of the last 15 games, so the
      goal reads as «роби те, що вже робиш у 4 іграх з 10, у 6 іграх з 10».
      A fixed threshold («≤5 смертей кору») was rejected because nobody could
      say where the 5 came from.
      Types keep the promise the reserved stub demanded: `MeasurableGoal` is
      what following a goal needs, `GameFocus` adds the insight it must cite,
      `ChosenFocus` adds when the player picked it — a chosen goal is
      structurally unable to become `Report.focus`.
      **Tiering is deferred, not designed away.** No billing exists;
      `MAX_ACTIVE_FOCUSES = 1` is one named threshold over a table that already
      holds many rows per account, so turning tiers on is a number, not a
      migration. Recorded next to it: the value of a focus is that there is
      one, so «more focuses» may be a worse product, not a better tier.
      The GDPR manifest tests caught what the spec missed — a new table with
      `steam_account_id` belongs in SPEC-0010 and SPEC-0013, and in PRIVACY.md
      (`bf60010`).
- [x] **Whole-game rotation facts — v0** (SPEC-0019, `34318e3` + `da657fa` + `e1b79da`) — wave 4 track A.
      The premise the backlog corrected on 2026-07-28 was right that `isGank`
      is not cached, and wrong that this made the feature expensive: the query
      selects `deathEvents { time, attacker }` inside `players`, and `players`
      is **all ten**. Ten players' death events are a near-complete kill log —
      10/10 carry them in all 12 frozen cases, killer known on 98.4% of deaths.
      Zero vendor calls, no query change, no migration.
      `macro.rotations` fires on **two enemy rotation kills in the player's own
      lane** (28.0% of the corpus) and stays observation-only. It leads with
      the player's lane rather than with map activity for a product reason,
      not a technical one: 52% of enemy rotation kills land in the report
      player's lane, so the fact can be anchored to their game instead of
      handing them a well-sourced excuse.
      **Two defects the corpus counters could not see and the golden set
      could.** As an ordinary minor the finding shrank the strength budget and
      cost a clean won game its kill-participation strength; context now
      selects last, never displaces, and never counts toward the 4-insight
      floor (`CONTEXT_INSIGHT_IDS`). And the narrator no longer receives it, by
      the IMP precedent — a model handed the enemy's rotations writes the
      causal excuse the ladder bans. A fire-rate table answers "how often",
      never "at whose expense".
      Open for v1: pos4/pos5 rotators (+31% measured, 114 kills vs 87) — out of
      v0 only because the rotation rule must have exactly one definition,
      shared with death attribution.
- [x] **New-player curriculum + hash router** (SPEC-0016, `d18b19a` + `682820f` + `80ef2ac` + `d623c7f`) — wave 3 track B. Three deliverables, because
      two later specs inherit from this one: a hash router (SPEC-0017 and
      SPEC-0021), a topic-agnostic quiz shell (SPEC-0021), and one seeded
      topic.
      **The reason to build it now was not the roadmap.** Since SPEC-0014 made
      Steam sign-in the only way in, a signed-out visitor saw a header, a
      locale toggle, a sign-in button and a privacy note — no product at all
      until they handed over an account. The curriculum is the first screen
      that is true for a stranger, so it is reachable with no account, no API
      call and no migration; progress is a set of question ids in
      `localStorage`.
      Two design calls worth remembering: an unrecognised fragment resolves to
      the app rather than a 404, because the fragment is also the **credential
      transport** for the Steam code and a 404 would land mid-sign-in; and the
      seed topic is tower mechanics because it is the most **patch-stable** of
      the catalog's ten, which matters while content invalidation does not
      exist (SPEC-0020).
      Honest costs, both recorded in the spec rather than discovered later:
      **nothing counts curriculum usage** (SPEC-0008's vocabulary is
      server-written and a client-side action has no API call to hang an event
      on), and the content is agent-authored with the **patch number
      deliberately unrecorded** until the founder confirms the facts.
- [x] **Ward timing + sentries** (SPEC-0025, `f3ce4a3`) — the mapper reduced `stats.wards`
      to one observer count, throwing away every timestamp and every sentry.
      Sentries are **70.8% of the founder's ward events**, so the one vision
      sentence a support report has was describing under a third of their game.
      Now: `wardEvents` carries times and kinds, `macro.vision` names both, and
      a new `macro.vision-gap` reports the longest stretch with no team observer
      alive — 20 reports (7.4% of support games with ward data, 3 major), zero
      of them at the 7-insight cap.
      **The blocker is closed and the shipped code was right.** The ward `type`
      encoding had been an unverified assumption under a live detector since
      v1a; `pnpm --filter @dotacoach/dota-client verify:wards` now proves it from
      frozen payloads at 0 vendor calls, two independent ways — no player ever
      placed a kind they had not bought (13 stragglers vs 285 for the opposite
      hypothesis, all explainable as picked-up wards), and only item 42 tracks
      the team-shared observer stock ceiling (18/18 team-matches).
      Two design calls worth remembering: the window bounded by the **match
      ending** is never reported (11 of the 20 windows over 240 s were that, and
      a game ending is not a vision failure), and the darkness figure is a
      **lower bound** — dewarding only shortens a ward's life, so the number can
      never overstate.
- [x] **Farm flatline + lane-opponent CS difference** (SPEC-0024, `5d409f2` + `1737c90`) — the CS series was a per-minute time series all along and
      the pipeline read two points out of ~51, so a report could say "22% below
      bracket" and never say WHEN. Now it does, at zero vendor calls.
      Measured over 1549 corpus reports: flatline **26.3%**, lane cs **21.2%**,
      and the generic farm finding falls **29.6% → 10.5%** because the specific
      one supersedes it — mostly a rewrite of existing findings plus ~7pp of
      new coverage. Only 2.7% of reports reach the 7-insight cap, so
      displacement is rare; measured, not assumed.
      Two things the spec got wrong and the implementation corrected, both
      recorded inline in it: reporting the LONGEST qualifying window names a
      stall longer than the one that happened (stall 12:00–16:00, then farm at
      exactly the bracket rate, and 12:00–18:00 still clears the bar), so
      selection is deepest-first; and dead time is not computable from anything
      we hold — `timeDead` was never fetched — so the evidence names death
      TIMESTAMPS instead, on a founder call.
      Review caught a real defect: the suppression dropped `mid.farm` by id
      even when it was a STRENGTH, so a stall followed by a strong catch-up
      traded a verifiable number for generic filler. 6 corpus reports were
      affected. The regression test is mutation-verified — reverting the guard
      fails it.
- [x] **Steam is the only way in** (SPEC-0014, `9a08b6a`) —
      `POST /api/sessions` removed. ADR-0009 recorded the public mint as a
      closed-beta trade AND named its exit; left next to a working sign-in it
      would have been just the hole.
      What it closed, concretely: with a public Steam ID and nothing else,
      anyone could read another player's progress, and write reports and events
      under their account while spending the shared vendor budget —
      `assertOwnAccount` compared the session's claim against the URL, and the
      claim was the forgery.
      The founder's lookup survives behind `OPERATOR_TOKEN`
      (`POST /api/admin/sessions`, plus a console field reusing
      `SteamIdForm`). That session is deliberately unverified: operator
      privilege cannot turn "someone else's data" into "Steam vouched for me",
      so it reads and can never erase.
      `session_created` moved with the sessions, or the beta funnel would have
      silently lost its first step.

- [x] **`GET /api/account/export`** (SPEC-0013, `9a08b6a`) — the non-goal
      closed, once the projection had evidence instead of a promise.
      `accountExport.corpus.test.ts` runs it over the real 1500-match corpus on
      every test run and fails unless the output holds exactly one
      steamAccountId and every other player carries exactly two fields. That is
      what "let it earn trust" had to mean — waiting alone earns nothing.
      Users can download their data from the app now, gated like erasure.

- [x] **Steam OpenID sign-in + self-service erasure** (SPEC-0012 + ADR-0010,
      `8dc9bae`) — the follow-up ADR-0009 named. A session can finally prove
      something, and `DELETE /api/account` is the thin wrapper that promise
      implied.
      The design decision worth remembering: **verification belongs to the
      TOKEN, not the account**, and a token is never upgraded in place. An
      "upgrade this session" path would be account takeover — mint a token,
      get the victim to complete a Steam login carrying it, and the flip binds
      the attacker's token to the victim's steam32.
      `Session.verifiedAt` is REQUIRED rather than optional, which is what
      turns the Postgres adapter's explicit column projection from a silent
      fail-open into a compile error.
      Steam only speaks OpenID 2.0, so state, nonce replay protection and
      §11.1 return_to equality are all built by hand. The verification POST
      goes to a hardcoded endpoint (believing `op_endpoint` would send the
      question to the attacker), `claimed_id` is matched by an anchored regex
      and NOT by core's forgiving `parseSteamAccountId`, and every local check
      runs before the outbound call so the unauthenticated callback is not an
      amplifier pointed at Steam.
      The token never travels in a URL: the redirect carries a one-time code in
      the fragment, exchanged over POST.

- [x] **Data export / portability** (SPEC-0013, `8dc9bae`) — `pnpm gdpr:export`.
      Deletion fails by keeping something; export fails by handing something
      over, so the manifest here is (table, filter, **projection**).
      `matches` is the whole problem: a cached row holds ten players' death
      timelines and ward placements. The export gives the subject their own
      record in full and, for the other nine, hero and side only — as a
      whitelist over the mapped domain type, never a redaction pass over
      `raw` (a redaction list starts leaking the day the vendor adds a field).
      Verified on the founder's real 1561-game history: `matches.json` held
      exactly one steamAccountId across 1557 matches and no third-party metric.
      Session tokens are never exported — a token is a live key, not a record.
      Operator-only on purpose; the endpoint is a named non-goal.

- [x] **English privacy note** (`docs/PRIVACY.en.md`) — and a correction to the
      Ukrainian one it exposed. The old text claimed nothing identifying
      remains after deletion; a reviewer pointed out the steam32 is still
      inside the shared `matches` payloads. Both versions now say that
      plainly, because a privacy note that is comfortable rather than accurate
      is worse than none.

- [x] **Operator console** (SPEC-0011, `4bf1917`..`fce3aa1`) — ingest,
      run history, corpus and vendor spend behind an `OPERATOR_TOKEN` gate,
      plus a page at `#admin`. The backlog line said the endpoint contract was
      the risky part rather than the page, and that was right.
      Authorisation is a server-held secret compared in constant time, never a
      session (ADR-0009); missing and wrong values are byte-identical, and with
      no secret configured the routes are not registered at all. Single-flight
      is a partial unique index, not an in-process check — two instances would
      each pass their own. A dead process buries itself after five minutes
      without a heartbeat, or one crash would block every future run forever.
      Two things fell out of the work that were not on the list. The
      `usage(days)` LIMIT-by-rows bug is fixed (it under-reported spend, the
      dangerous direction). And the run service originally built a real STRATZ
      client inside a fire-and-forget task, which made a route test capable of
      spending live quota — the factory is injected now, so the admin tests are
      provably offline.
      Still needs the P0 deploy to be worth opening. **Add `OPERATOR_TOKEN` to
      `.env.example`** — the assistant's permissions block that file.

- [x] **GDPR-lite data deletion** (SPEC-0010 + ADR-0009, `d4d4485`..`cf2ed53`)
      — transactional erasure of the five personal tables, an operator CLI that
      dry-runs by default and needs the account id typed twice, `docs/PRIVACY.md`
      and an always-visible footer in the app.
      ADR-0009 is the load-bearing part: a session proves a CLAIM, not an
      identity, so anything irreversible stays operator-only until Steam
      OpenID. A delete button behind today's auth would let anyone erase anyone
      from a public Steam ID.
      The manifest test enumerates the LIVE schema through drizzle and fails if
      a table with a `steam_account_id` is missing from the deletion — the
      failure it guards is not today's SQL but next quarter's table. An earlier
      version of it passed vacuously; caught by mutation.
      `matches` is kept and the privacy note says so: each row is a public game
      holding nine other players who did not ask to be deleted.
      **CI gained a Postgres service and a migrate step** in the same work —
      three suites had been skipping there since they were written, silently
      and green, covering exactly the SQL a typechecker cannot see.
      Left open on purpose: rollback-on-failure is structural (one
      transaction) rather than tested, because forcing a mid-transaction fault
      would assert the mock, not the rollback.

- [x] **UI polish pass + `packages/ui`** (`d52e6fa`..`6dd241e`) — the package
      was born with `Card` and grew `Chip`, `SectionHeading` and `Button`, each
      earned by counting duplications (3, 3, 4, 4) rather than by hunch. Tones
      name a MEANING (`positive`, `attention`) so callers pick a verdict and the
      palette follows. The Tailwind v4 trap was proved before it was fixed: a
      build with no `@source` directive dropped `border-amber-900`,
      `border-emerald-900` and `bg-slate-900/60` from dist, and
      `apps/web/src/tailwindSource.test.ts` now fails if the line disappears.
      Dates became readable: `formatMatchDate` in core says «сьогодні, 21:30»,
      counts calendar days rather than 24-hour blocks, and always carries the
      time — the old «5 лип» could not tell two games on the same evening
      apart. It killed two duplicates (`formatDuration`, `dateLocale`).
      Accessibility was the biggest real gap: landmark names were English
      literals in a Ukrainian app, `<html lang>` was hardcoded to `en`, four
      loading states were drawn but never announced, and `SteamIdForm` rejected
      input by dimming a button and saying nothing. All fixed, all tested.
      Plus three empty states (a blank panel read as breakage) and a match row
      that stacks below `sm` — the app had exactly two breakpoints before this.
      Deliberately not built: `Skeleton` and `EmptyState` from the plan's list
      of six. A skeleton that replaces announced text trades accessibility for
      polish, and the three empty states are one line each — neither had earned
      a component. Web tests 46 → 52, workspace 508 → 528.
- [x] **Web component tests** (`6c8799b`, `2f457c8`) — 16 → 45 tests. The real
      gap was structural: no test had ever rendered a `QueryClientProvider`, so
      every loading path, error path and enabled-guard in `App.tsx` was
      untested by construction. Now all four queries are driven through idle →
      loading → error → success, with loading observed via a hand-resolved
      promise. `api.test.ts` covers the session client that had nothing: token
      minted once and reused, re-minted on account switch, and the 401 path
      that re-mints and retries exactly once (a loop there would hammer the
      endpoint, and the dev session store forgets tokens on restart).
      Rig: `globals: true` (removes the `afterEach(cleanup)` copied into five
      files), jest-dom, user-event, `src/test/renderWithProviders`.
      Assertions go through accessible queries only — now a written rule in
      `.claude/rules/frontend.md`, which is what makes the step-C extraction
      into `packages/ui` a refactor rather than a test rewrite. Verified by
      mutation, not by the green bar.
      One gap pinned on purpose: `SteamIdForm` gives no reason when it rejects
      a value (no message, no `aria-invalid`, no `aria-describedby`). Step C.
- [x] **Role-aware minute-bucket benchmarks** (SPEC-0009, `dd6303a`..`04a1470`)
      — merged the former "role-filtered via `positionIds`" and "honest farm
      benchmark" items. The 2026-07-28 probe killed the planned design (`time`
      is a minute-bucket index, not average duration) and replaced it with a
      same-minute comparison at zero extra vendor calls. Shipped: the farm
      detector alive after months of silence (**0% → 29.6%** of corpus
      reports), cs@10 on a real bracket benchmark, the §3 deaths bias fixed,
      `xpDevelopment` deleted (STRATZ publishes no XPM at all).
      Two bugs found on the way, neither in scope when it started: the eval
      harness judged benchmarks role-blind while production read them by role
      (`87d4526`), and windowing the death count let a 49-minute loss ship as a
      strength because four of its six deaths landed after 35:00 (`e84803f`).
      Corpus A/B, role-aware vs pooled on the same cache: §3 210 vs 215, farm
      459 vs 515, cs@10 538 vs 602 — fewer, better-grounded insights. Rollout
      needs `DELETE FROM benchmarks;` then `pnpm benchmarks:warm` (RUNBOOK §4a).
      Left open: every §3 deaths gap between adjacent bracket pairs measures
      0.15–0.30 deaths, which the 0.1-precision direction guard lets through —
      see SPEC-0009's closing note.

- [x] Narrator ignores the IMP rule half the time — fixed by removing the
      input rather than restating the prohibition: the narrative payload is
      now `narratableInsights(report.insights)` (core), which drops the
      `macro.imp` headline. `Report.insights` is untouched, so the UI still
      shows it. A positive IMP no longer satisfies the "≥1 strength"
      requirement either, so the narrator always keeps a real strength to open
      on — measured over the 1349-match dev corpus: 142 reports (10.5%) gain
      one from `fallbackStrength`, none at the 7-insight cap, nothing
      displaced. The `causal-imp` gate stays as the backstop (the
      data-coverage note can still name IMP as missing data), and
      `eval/hardChecks.ts` keeps checking against the FULL insight set on
      purpose — the template narrative may legitimately state IMP.
      Re-measured with `pnpm eval`: **12/12 narratives now ship LLM phrasing
      (was 7/12)**, 0 hard fails, judge signal 3.68 → 3.84. Note the judge
      pulls the other way — three of its notes ask the report to _explain_
      IMP causally, which is exactly what the rule forbids; another reason it
      stays a signal, not a gate — `3befa04` (2026-07-28)
- [x] Dev-corpus cohorts (b) + (c) (SPEC-0004 complete) — `--public --count N`
      spreads across four rank bands, `--high-mmr --count N` reads the STRATZ
      Immortal ladder and verifies each lobby's own rank. Probes changed the
      design twice: OpenDota's feed needs a JUMPED cursor (paging 100 rows at
      a time covers minutes, not hours) plus a 3h freshness filter (the first
      live run burned 3 of 20 STRATZ calls on matches STRATZ had not parsed),
      and it cannot deliver Immortal at all (clamps at Divine 5) — hence the
      ladder for (c) and an honest `public:DIVINE` label for the top public
      band. Live-verified 8/8 per cohort, zero skips — `c67d9a6` (2026-07-27)
- [x] Teaching sources §2 + §4 (SPEC-0005 complete) — matchup cards attach a
      human-curated mechanism + action to a repeated-killer pattern (17 seed
      cards, chosen by real trigger frequency, adversarially fact-checked),
      and §1 gained a second pattern so cards can teach where the rotation
      rule stays silent; cross-match death patterns ship on the progress
      page (rotation share, modal killer position, first-death attribution)
      reading cached payloads only, at zero vendor cost — `35ab5cb`,
      `b28711b` (2026-07-27)
- [x] Narrative causality gate — «IMP is a headline, never evidence» is now
      machine-enforced: a narrative sentence that mentions IMP plus a causal
      connective fails the groundedness gate (new `causal-imp` violation →
      template fallback); `CAUSAL_CONNECTIVES` extended with the observed
      misses («led to», «призвело», …) and the narrator prompt bans causal
      IMP framing. Scoped to IMP sentences so lesson mechanisms keep their
      "why"; 12/12 frozen cases pass the gate offline. Semantic slips
      (kills/deaths swap) remain the known 9B-narrator cost — out of scope
      (eval/results/judge-comparison-2026-07-18.md) — `20b9554` (2026-07-27)
- [x] Deepen golden-set ground truth — founder's own memory of each of the
      12 cases recorded as `playerStory` in `{matchId}.case.json` (Ukrainian,
      player's words; collected 2026-07-27 via a single 12-question review);
      field added to the eval case schema and fed to the judge next to
      knownIssues as a hypothesis-to-check ("don't reward agreement");
      15–20 cases stays the long-term goal (`pnpm report:candidates`) —
      `9da5893` (2026-07-27)
- [x] Hero icons + real hero names in the web match list — static id→CDN-name
      map in `packages/core/src/domain/heroIcons.ts` (parity-tested against
      HERO_NAMES; all 126 portrait URLs live-verified 2026-07-20), portraits
      load from Valve's public static CDN (no key, no quota, decorative
      `alt=""`, image drops silently on CDN failure — the name text always
      remains); `heroLabel` now renders real English names in both locales —
      `485f5ad` (2026-07-20)
- [x] Closed-beta instrumentation (minimal) — SPEC-0008 implemented:
      append-only `events` table written server-side on successful requests
      (session/report/period/progress + feedback; only steam32 + timestamp,
      no IP/UA; insert failure never breaks a request), in-app feedback form
      (founder call 2026-07-20; failed submit keeps the text, so its insert
      failure surfaces as 500), and `pnpm beta:stats` funnel (activation =
      ≥1 report; return = an event 6–48h after the first) — `a334e5c`
      (2026-07-20)
- [x] Golden set 1 → 12 cases + judge demoted to a signal — 11 new frozen
      cases picked from the 1549-game corpus by `pnpm report:candidates`
      (founder approved the shortlist), authored in Ukrainian: §1×6, §3×4
      (one dual), observation-only anchors, a no-focus silence case; roles
      pos1–5, lobby brackets crusader/archon/legend, wins and losses. The
      set immediately caught a real bug (pre-horn deaths clamped to 0:00 —
      now honest "-0:23" + eval pre-game floor). Judge noise MEASURED:
      same-code runs 3.56/3.78/3.58 avg, ±1.5 per case → founder decision
      2026-07-18: PASS/FAIL from hard checks + expect blocks only, judge
      average/drops reported as a signal — `180af37` + follow-ups
      (2026-07-18)
- [x] Language switch en/uk — SPEC-0007 implemented: typed formatter catalogs
      in `packages/core` (no i18n framework), `Report.locale` (stored reports
      keep their language; `regenerate` switches), server default uk, web
      toggle (`localStorage`, УКР/ENG in the header), quality gates bilingual
      ALWAYS, LLM prompt locale-aware, eval re-baselined in uk (WK 4.80 PASS).
      Hero/medal names + GPM/cs@10 stay English in both locales. Landed before
      golden-set growth so new eval cases are authored in Ukrainian —
      `d91a746..9aab179` + review fixes (2026-07-18)
- [x] Dev-corpus ingestion, cohort (a) — SPEC-0004 implemented: operator CLI
      `pnpm corpus:ingest -- --account <steam32>` (never an endpoint), paces
      itself at ~1 call/1.5s and stops at 1500 calls per run (founder call
      2026-07-14 — STRATZ has unverified per-minute/hour limits on top of the
      daily quota), resumable because matches are immutable (a re-run costs 0
      match calls), skips-and-counts a payload that fails validation, and
      records provenance in the new `corpus_labels` table. `--public` /
      `--high-mmr` refuse to run until their id discovery is live-verified
      (P1, ADR-0008). `corpus:stats` shows corpus size + call usage —
      `832cf34` (2026-07-14; live smoke: founder history = 1535 ranked games,
      1490 still without a stored payload — one full run collects them)
- [x] Persist reports + progress tracking — SPEC-0006 implemented: append-only
      `reports` table (a served report is user data — repeat request = stored
      row, 0 LLM calls; `regenerate` adds a row, both readable), focus
      follow-through (≥5 games before a verdict, ≥60% = holding, games without
      the metric left out rather than counted as misses) and stat deltas (last
      10 vs the 10 before, sample sizes always, no causal connectives).
      Founder calls 2026-07-13: the block is `Report.focusProgress`, not an
      insight; the games a focus is judged on get deep-fetched (cap 20,
      cache-first) so `laningDeaths` focuses are actually trackable —
      `9023182`+`7e59554`+`c36bd8d` (eval unchanged: 4.20 PASS; the same code also
      scored 3.00 once — single-case judge variance, see the golden-set item)
- [x] Teaching sources §1 + §3 — SPEC-0005 implemented: death attribution
      (STRATZ attacker, conservative rotation rule, ≥2-same-hero lesson,
      hero names map) + higher-bracket comparison (full lesson, both n,
      direction guard) + per-sentence unbacked-advice gate (closes the
      SPEC-0003 known gap); WK case re-frozen, observation-only by design;
      post-0005 eval baseline 4.30/5 PASS — `a4b0be7` (2026-07-13; §2/§4
      stay P1)
- [x] deathEvents verify-first probe — STRATZ HAS killer identity:
      `stats.deathEvents.attacker` = heroId (9/9 on WK case, + assist +
      positions); OpenDota fallback not needed; no native rotation flag
      (lane-based rule stands) — `51198c8` (2026-07-13, 3 live calls)
- [x] Quality gate «урок або мовчання» — SPEC-0003 implemented: report
      shape v2 (kind + Lesson, optional machine-checkable focus), core
      lesson gate (validate + prod degradation with narrative rebuild),
      eval hard-fails on degraded violations, per-kind prompt/web cards,
      first web test rig — `b971a2c` (2026-07-12; template-path eval PASS,
      LLM+judge re-baseline pending)
- [x] v1b live smoke: LM Studio qwen3.5-9b (thinking off) → web report
      with `narrativeSource: llm` → first LLM eval baseline, judge avg
      4.80/5 (`eval/results/report-v1b-qwen3_5-9b.md`) — `e20aa52`
      (2026-07-12; en route: sessions migration applied, test-gate hook
      fix `8053db9`)
- [x] SPEC-0001 v1b — LLM narrative (local-only, groundedness-gated,
      template fallback) + bearer sessions + eval harness with frozen WK
      case — `6616057..d0dc30d` (2026-07-05; anthropic adapter deferred —
      no API budget)
- [x] SPEC-0001 v1a — tracer slice (Steam ID → matches → deterministic
      report) — `d06812f..ce477c6` (2026-07-04)
- [x] STRATZ live verification + `verify:live` script — `293075d`
- [x] `pnpm db:backup` + Postgres host port 5433 — `e269c1e`
- [x] SPEC-0002 period analysis (windows, factors, budget, web) —
      `89ce857..6fe7386` (2026-07-04)
- [x] Vendor call budget (ADR-0007) — `0ce8ec1`
- [x] Eval case seed: founder's WK match 8879735392 frozen + v1a baseline
      recorded (2026-07-04)
- [x] (founder, manual) `.env.local` + `.env.example` DATABASE_URL port →
      5433 — done 2026-07-05
- [x] Skill catalog expanded: laning cluster, ganks/diving, знання-гри
      entry-barrier track, patch adaptation (2026-07-05)
