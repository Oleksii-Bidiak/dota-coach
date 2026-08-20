# Constraints (from SPECs)

15 SPECs in this ingest. Each carries its own implementation-status line in the source (approved / implemented / shipped / CLOSED / withdrawn); that status is preserved in `content:` below so downstream planning can tell forward work from shipped behaviour. All 15 are `locked: false` per classification (SPECs are not append-only-locked the way ADRs are), default precedence 1 (SPEC, below ADR).

---

## SPEC-0003: Quality gate «урок або мовчання» (report shape v2)

- source: docs/specs/0003-lesson-or-silence-gate.md
- type: nfr
- content: **Status: implemented** (2026-07-12; approved 2026-07-07). Machine-checkable contract on every generated report: a coaching insight (`InsightKind: "coaching"`) must carry a `Lesson` with `why` (the mechanism) and `action` (must contain a number, time window, or trigger) sourced from a closed `LessonSource` union (`death-attribution`, `matchup-knowledge`, `bracket-comparison`, `explicit-rule` at the time this spec shipped — later widened by SPEC-0069/ADR-0020 to add `episode-rule`); anything that cannot meet this downgrades to `kind: "observation"`. Enforced by `validateReportLessonGate(report)` in `packages/core` and by `eval/hardChecks.ts` as a release gate. Amends the report contract from SPEC-0001.

## SPEC-0018: Report engages the player's story

- source: docs/specs/0018-report-engages-player-story.md
- type: api-contract
- content: **Status: the cheap half implemented** 2026-08-01 (approved same day); the expensive half (claim-confirming detectors) is future work. `POST /api/reports` body gains optional `playerStory?: string` (trimmed, capped at `PLAYER_STORY_MAX_CHARS`, zod-rejected above cap). The narrator never sees the story (D1); the report acknowledges it in the narrative plus a byte-exact gate strip (D2); it is persisted inside the stored report (D3); cap is 500 chars (D4). Response envelope is `{ report, stored, storyAttached? }` — `storyAttached` present only when the request sent a story, distinguishing a fresh story from a story-less re-view of a stored report.

## SPEC-0033: Go/manta replay-parser probe (the ADR-0013 durable path, probed first)

- source: docs/specs/0033-replay-parser-probe.md
- type: protocol
- content: **Status: probe complete 2026-08-04** — verdict GO in substance (decision artifact ADR-0016). Staged measurement protocol for the ADR-0013 durable path: Stage 0 measures replay acquisition + retention (three hypotheses about download URL shape, salt/cluster exposure, and the folklore "~2 weeks" retention window — each producing a recorded number, no fact assumed); Stage 1 runs one manta parse and diffs it against STRATZ playback as ground truth, with a fixed go/no-go rule stated in the spec (not left to session judgment) before any result exists.

## SPEC-0034: «Подарований простір» — the mirror of space creation

- source: docs/specs/0034-gifted-space-mirror.md
- type: protocol
- content: **Status: complete** — Stage A complete 2026-08-10, Stage B shipped 2026-08-10 with a tightened trigger (fires on 34/141 matches, 24.1%; reaches the reader on 26/145 covered, 17.9%, after the 7-insight cap). Mirrors the shipped "our space creation" run-finder with sides swapped: an enemy hero is a region HOLDER when dwelling ≥60s with allies ≥20 units away or absent ≥80% of the window; a window where the holder dies to our side within it or ≤15s after is a CONVERSION and excluded (a died run needs no lesson, mirroring SPEC-0030 D1). Detector name: `macro.gifted-space`.

## SPEC-0035: npcId probe (the last csEvents ban)

- source: docs/specs/0035-npcid-probe.md
- type: protocol
- content: **Status: probe complete 2026-08-04** — the gate FAILS and the ban on using `npcId` as identity STAYS (branch A), though the underlying identity question answers YES on evidence the gate does not read. Decisive test ordered first: H0 (are the ints per-match entity indexes or creep-type identities?) — tested by comparing each recurring int's per-match profile (median gold, median xp, lane-vs-jungle region share) for cross-match consistency before any coarse-class (lane/neutral/siege) verification is attempted.

## SPEC-0053: The first item coaching source — matchup-backed itemization, probe-first

- source: docs/specs/0053-item-matchup-detector.md
- type: protocol
- content: **Status: CLOSED 2026-08-12** (founder: «закривай форму „композиція → покупка“, активи лишай») — the composition→purchase trigger FORM is closed (not item coaching in general); §A measured, §C stopped on its own evidence (all three candidate triggers clear the spec's floor but fail the control), §B (cards) was never written. Probe-first: (1) does toggling Power Treads emit `DOTA_COMBATLOG_ITEM`? (2) empirical activation rate per item key, to define the "measured passive set" so absence-of-uses is never misread as absence-of-item; (3) per-candidate-card trigger fire-rate probe. Surviving assets (the classifier) live in `pnpm probe:item-matchup`, recomputed on demand, not frozen into a generated table.

## SPEC-0060: The navigation becomes surfaces, and the shell moves to `packages/ui`

- source: docs/specs/0060-surfaces-and-the-shell.md
- type: api-contract
- content: **Status: approved** 2026-08-13. Route grammar contract: `#/`, `""`, `#code=<…>`, unrecognised → «Вхід і матчі»; `#/progress` and `#/focus` → «Прогрес і фокус» (the catalogue folds in); `#/subscription` → «Підписка»; `#/match/<digits>` → match page view `report`; `#/match/<digits>/<view>` → that view (unknown view falls back to `report`); `#/learn[/<topic>]` and `#admin`/`#/admin` unchanged and explicitly NOT surfaces; `#/design` stays dev-only (`import.meta.env.DEV`-gated). No 404: the fragment doubles as a credential transport (Steam sign-in returns as `#code=<…>`).

## SPEC-0068: Death episodes v1 — the report's atom, facts only

- source: docs/specs/0068-death-episodes-v1.md
- type: schema
- content: **Status: implemented** 2026-08-15 (same day as approval). For every death of every player in a match with banked coverage, computes one `EpisodeFacts` value: identity (match id, victim hero, slot, death tick/clock, killer); independently-optional factors — `control` (disable timeline pre-death from the MODIFIER stream), `positioning` (victim position/region, distance to nearest living ally), `presence` (living enemies/allies near death, with the SPEC-0057 corpse-rejection rule applied), `surprise` (visibility to enemy before the engagement window, `visibleTo*`). A missing stream produces an ABSENT factor, never a fabricated value; the episode is then `partial`. Persisted to Postgres.

## SPEC-0069: Knowledge base v1 — hero/phase rules that turn episode facts into verdicts

- source: docs/specs/0069-knowledge-base-v1.md
- type: schema
- content: **Status: implemented** 2026-08-15 (same day as approval, after the founder's wording review «затверджую всі три»). A rule is data, not code: `{ id, heroScope, positionScope, phasePredicate (match-relative), factorPredicates (typed predicates over SPEC-0068 EpisodeFacts), verdict (i18n refs, rendered at display per ADR-0011), provenance { sourceNote, patch, verifiedBy: datafeed|demo-lobby|etalon-corpus }, status: draft|validated|shipped }`. A rule fires only when its scopes match and every factor predicate evaluates on PRESENT factors — an absent factor never satisfies a predicate, so partial episodes get fewer or no verdicts, never guessed ones; when no rule fires, the episode renders facts + a question (quiz format) downstream. Also defines a patch-named key-item spike table consumed by SPEC-0068's `phase` factor.

## SPEC-0073: Room v0 — the match room

- source: docs/specs/0073-room-v0.md
- type: api-contract
- content: **Status: shipped** 2026-08-18 (approved 2026-08-16, live at the sitting). `POST /api/rooms { matchId }` (bearer auth) → `{ token }`, idempotent per (account, match) — a signed-in participant with a generated report for match M sees «Відкрити кімнату» on the match page. Creating a room attaches the creator's personal report to it (T2 opt-in = the act of creating a room; no report is ever attached by anyone but its owner). Introduces the token-capability access class recorded separately in ADR-0022. Records a deliberate contract change/supersession of SPEC-0046 (damage view).

## SPEC-0074: The mechanics lab and the verification ledger

- source: docs/specs/0074-mechanics-lab-and-ledger.md
- type: schema
- content: **Status: approved** 2026-08-16 (live at the sitting, written the same day as ADR-0021). New table `mechanic_claims`: `id` (slug), `claim` (uk+en), `tier` (M1|M2|M3), `provenance` (datafeed|lobby-protocol|scripted-lab|replay-measured), `status` (verified|awaiting|unverifiable-by-lab|stale|refuted), `dependsOn` (jsonb observable), `verifiedOnPatch`, `verifiedAt`, `note`. `unverifiable-by-lab` is a first-class terminal state (founder requirement) — the row stays visible with its reason in `note`. `stale` is set by ADR-0015's suspicion machinery or a lab self-test failure marking every `scripted-lab` row stale at once. Admin console (`#admin`, `OPERATOR_TOKEN`-gated) gets a «Механіки» section: counts per status, oldest-first awaiting queue, unverifiable list, last lab run.

## SPEC-0075: The UI wave — the design language lands

- source: docs/specs/0075-ui-wave-design-language.md
- type: nfr
- content: **Status: implemented, Phases 1–2**, 2026-08-18 (Phase 3 = named future specs, deliberately unshipped here). Approved 2026-08-18 live («затверджую» on five decisions + the three-phase plan). Defines the chronology axis component (`packages/ui`): input is an ordered list of MOMENTS `{ clockSeconds, endClockSeconds?, tone: positive|negative|attention|neutral, level: headline|supporting, title, detail?, side?: ours|theirs|neutral }` plus optional GAP markers; presentational only (core-portability: no fetching, no state beyond selection). Headline moments render serif/9px marker, supporting moments grotesk/7px; colour means SEVERITY (tone), never team — team is carried by geometry (side) only, consistent with the frontend rule that colour is a meaning, not a literal palette pick.

## SPEC-0076: Stage A of the vendor exit — the request path serves without vendors

- source: docs/specs/0076-vendor-down-request-path.md
- type: api-contract
- content: **Status: approved** (founder directive 2026-08-18: «потрібно відмовитись від нього. і від opendota. якщо не вийде - відкатити назад»). Implements ADR-0023 Stage A. Matches-list endpoint: inputs unchanged (`steamAccountId` path, `limit` 1–20 default 10, session required, own-account only). Output gains `source: "live" | "cache"`, always present. Vendor failure of any kind EXCEPT `NOT_FOUND` (rate-limit exhaustion, network refusal, unexpected shape) falls back to `player_match_summaries`, mapped through the existing `mapStratzMatchFacts` edge (raw jsonb never leaks), logged at `warn` so a code bug cannot hide inside the fallback. Vendor `NOT_FOUND` is NOT masked by the fallback (propagates as an honest "no such account" answer).

## SPEC-0077: Fights on the chronology — death clusters with the networth swing

- source: docs/specs/0077-fights-on-the-chronology.md
- type: schema
- content: **Status: shipped as a WORKING VERSION** 2026-08-20 (founder's eyeball verdict: «нехай буде як робочий варіант, хоча зараз щось не так, поки не можу пояснити» — accepted with an open reservation tracked in BACKLOG). A fight is a maximal chain of deaths where each next death is within `FIGHT_GAP_SECONDS` of the previous one, and — when both deaths carry positions — within `FIGHT_RADIUS` grid units of the cluster's running centroid; a death without a position joins by time alone; chains of one death stay plain moments (a fight needs ≥2). Both constants are ADR-0014 category-3 (calibrated thresholds) and ship with the probe's fire-rate numbers in their code comment. `RoomFight` carries `[startIndex, endIndex]` into the sorted chronology rather than duplicated entries; position coverage measured 100.0% (168,222/168,222) on the covered corpus.

## SPEC-0078: Stage A2 of the vendor exit — progress and period survive vendor-down

- source: docs/specs/0078-vendor-down-progress-period.md
- type: api-contract
- content: **Status: approved** (founder direction 2026-08-18: «я хочу максимального відступу від зовнішніх вендорів»; the gap was found by the SPEC-0076 docs-sync review the same day). Implements ADR-0023 Stage A2. `loadProgressHistory` returns `{ facts, synced }`: top-up success → `synced: true`, byte-identical to prior behaviour; top-up fails with vendor `NOT_FOUND` → propagates unchanged (SPEC-0076's rule — never masked by stored data); any other failure → logged `warn`, stored window serves with `synced: false` (stored window empty → original error propagates). `generatePeriodReport` appends an api-owned coverage line when `synced: false`, joined into the existing `dataCoverage` channel. The focus catalog and report follow-through consume `.facts` and serve the stored window silently rather than dropping the block on vendor-down.
