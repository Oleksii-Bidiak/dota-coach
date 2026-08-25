# 0025. The three-column read model

- **Status:** accepted
- **Date:** 2026-08-23
- **Deciders:** founder
- **Supersedes:** nothing — this ADR AMENDS the semantics of CLAUDE.md's
  «Generated facts are not written facts» rule (a doc, not an ADR); it does not
  replace any prior ADR. ADRs here are append-only.
- **Related:** ADR-0013 (replay retention <57 days, backfill impossible),
  ADR-0019 (our parser as the single source, behind measured gates),
  ADR-0021 (mechanics verification — patch CONTENT, not identity),
  `docs/adr/0026-derived-replay-storage.md` (the sibling storage decision,
  Plan 02)

## Context

The product has been reasoning on a fraction of the replay it already owns,
and until now nothing FAILED when that fraction went stale. Every force below
carries the number that made it non-negotiable, measured 2026-08-23 at 0
vendor calls against `docs/generated/replay-schema.json` and
`services/replay-parser/contract.json` (`01.3-CONTEXT.md` D-01…D-11a).

- **The gap is wider than the ROADMAP's own table.** `CMsgDOTACombatLogEntry`'s
  own combat-log type enum declares **45** combat-log types; the one-replay
  dump observed **20**; the parser reads **9**. The proto declares **82**
  fields on that message; **66** were observed across all types; **16** never
  appeared. So the ROADMAP's 20/9/11 accounting understates the format by 25
  types and 16 fields — every one of those 25 types is presently invisible to
  `pnpm docs:field-audit` unless recorded as falsifiably absent (Plan 01 Task
  1, landed before this ADR is committed — see the ordering-trap paragraph
  below).
- **The dump is a SNAPSHOT of one replay of one build, and a snapshot silently
  rots.** Nothing distinguishes «Valve never sent this» from «the replay that
  would have shown it expired». ADR-0013's <57-day window means every sample
  this artifact is ever built from is itself perishable — «not in the dump»
  drifts toward meaning «the replay expired» rather than «the client never
  sends it», and nothing today tells the two apart.
- **`declared` for entity properties is genuinely unavailable, not merely
  unread.** manta v1.5.0 keeps `class`/`serializer`/`field` unexported
  (`class.go:14`, `serializer.go:8`); only `Entity.Map()` is public. The
  artifact cannot state a proto-level `declared` column for hero-entity
  properties the way it can for combat-log types, and pretending otherwise
  would be a fabricated column.
- **Part of today's gap is our own cost knob, not Valve's and not manta's.**
  `censusSampleEvery = 500` (`census.go:39`) means «272 hero properties» is a
  **1-in-500 SAMPLE**, not a union over every read. Some of the declared-vs-
  observed distance this ADR is written to close is a knob this repo already
  owns.

## Decision

**The replay inventory carries THREE COLUMNS per type and per field —
`declared` (the proto) × `observed` (N replays, with counts) × `read`
(`contract.json`).** «Нема в дампі = не існує» survives unchanged and gains
precision: it now reads as «declared but never sent», a fact the artifact
could not express before.

- **The `observed` column ACCUMULATES and is keyed by game `GameBuild`**
  (`p.GameBuild`, exported by manta, parsed from `/dota_v(\d+)/`,
  `class.go:61`). No run erases a prior observation; every row states the
  build and date it was last seen and on how many replays. A field Valve
  stopped sending becomes «last seen build N» instead of silently vanishing —
  the same discipline `parserVersion`'s own schema comment already states for
  a different column: provenance can only be recorded at write time, never
  reconstructed afterward.
- **For entity properties, `declared` reads «unavailable — manta does not
  export the serializer», never a silent blank.** The phase measures the
  `censusSampleEvery` sampling step's own contribution to the gap — making the
  entity key union exhaustive or near, with old and new counts printed side by
  side — before any decision to fork or patch manta is even considered.
- **Layer 3 (demo/net messages and game events) is inventoried in FULL** —
  types and fields, at parity with the other two layers — with
  engine-plumbing messages SEGREGATED from Dota-domain ones rather than
  dropped.
- **The artifact is SPLIT BY LAYER**, three files plus a small generated
  index carrying the summary numbers. A source nobody can open in one pass is
  a weaker source: today's 2.27 MB artifact is 16 KB of `combatLog` (the half
  people actually grep) and 1.68 MB of `entities`; splitting keeps each file
  legible and lets the drift check report per layer.
- **«Exists» becomes `declared OR observed`, and a document must say WHICH.**
  Naming a declared-but-never-sent type is allowed; claiming the replay
  carries it is not. `ABSENT_BY_RECORD` in `apps/api/src/scripts/docsFieldAudit.ts`
  keeps its falsifiability across the change and gains coverage of
  `DOTA_COMBATLOG_*` type names, which it did not have before this phase.
- **Drift is detected in three legs and firing HALTS with a RECORDED
  ACKNOWLEDGEMENT that lands in the artifact — never a hard build failure.** A
  Dota patch is not our bug; the mechanism's job is to stop a change being
  silent, not to prevent change. The precedent already exists in this
  codebase: `HISTORICAL` and `ABSENT_BY_RECORD` are acknowledgement-with-reason
  lists, and `ABSENT_BY_RECORD` FAILS if the world changes back — the same
  shape, applied to a new subject.
- **Drift is NAMES plus a per-field statistical SIGNATURE**, stated as
  history rather than preference: this repo has been burned twice by MEANING
  and never by a name — `value` on a death entry is not gold (1.1% agreement),
  and `is_target_hero` is false on a purchase whose target IS the buyer. A
  name-only check would have caught neither.
- **A field earns banking by naming the QUESTION it answers, and the
  question lives next to the field in `contract.json`** — because that file is
  already read by both language halves (`contract_test.go` and
  `parserContract.test.ts`), precisely so a rename that satisfies one language
  still fails in the other. A separate registry would be a third list to keep
  in sync, the exact defect `contract.json` was created to end.
- **Every described field carries a PROVENANCE tag** from exactly four
  permitted inputs (Valve's proto comments, the datafeed, our own parser
  code, the generated value profile), and an `inferred` description may never
  be cited as evidence.
- **Patch IDENTITY is in scope; mechanics CONTENT is not, and stays with
  ADR-0021.** This ADR's drift mechanism may ask «has the newest patch string
  changed since the inventory was built» (ADR-0021's unquota'd datafeed path);
  it must never characterise WHAT a patch changed mechanically — that
  boundary belongs to ADR-0021's scripted lab and replay-measured probes, and
  it is written here explicitly because a boundary nobody writes down is a
  boundary that drifts.

## Trigger to revisit

- **Manta exports the flattened serializer**, or a fork/upstream PR lands —
  the `declared` column for entity properties becomes available and this
  ADR's «unavailable» string is retired in the same commit.
- **The drift signature's measured fire rate makes the check noise rather
  than signal.** At that point the threshold is re-derived under
  `.claude/rules/analysis-quality.md` category 3, with the comment stating
  both the fire rate it produces and the rate the rejected value produced —
  never loosened silently.
- **The accumulated `observed` column outgrows a single generated file per
  layer.** No accumulation/merge algorithm existed anywhere in this repo
  before this ADR (every prior generated artifact — `replay-schema.json`,
  `censusDocumentJSON` — described one replay and was fully overwritten on
  each run); if the merged artifact's own size becomes the bottleneck, its
  storage shape is revisited on its own ADR.

## Alternatives considered

- **Keep the one-replay snapshot and re-run it after each patch.** Rejected —
  it is a remembered obligation with nothing to fail it, the exact defect
  `.claude/rules/frontend.md` already records about its own colour rule: a
  rule with nothing to enforce it is not enforced.
- **Enumerate layer 3's types only, not its fields.** The RESEARCH
  recommendation, rejected by the founder with the noise cost stated
  explicitly; mitigated instead by segregating engine plumbing from
  Dota-domain messages rather than narrowing the inventory.
- **A name-only drift check.** Rejected on the two measured misreadings this
  repo has already paid for — `value`-as-gold and `is_target_hero` — neither
  of which a name-only check would have caught.
- **A separate question registry outside `contract.json`.** Rejected as a
  third list to keep in sync, when `contract.json` already exists and is
  already read by both language halves for exactly this reason.

## Consequences

- **Positive.** A doc can finally distinguish three different absences
  («never declared», «declared but never sent», «never read») instead of
  collapsing them into one silence. A Valve change surfaces as a halt with a
  written reason instead of producing a wrong answer quietly. The read gap
  becomes a measurable rate rather than a one-time snapshot.
- **Negative, stated plainly.** `CLAUDE.md`'s always-loaded «Generated facts
  are not written facts» rule changes semantics under this decision, so every
  document graded against it is graded against a NEW rule — that edit lands
  in the same commit as the behaviour it describes (D-06, `01.3-14-PLAN.md`),
  never here. The artifact grows a merge algorithm that nothing in this repo
  has needed before. Description coverage over ~4,002 distinct names is a
  rate this ADR deliberately buys as permanently open, never a finish line.
- **The `docs:field-audit` ordering trap, and which of the two legal orders
  this phase took.** `pnpm docs:field-audit` was green before this phase at
  128 docs / 545 replay-field claims, under OBSERVED-ONLY semantics — so the
  moment this ADR (or any spec in `docs/`) wrote a name like
  `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` — declared-only, never claimed
  as carried — the gate would fail. Two legal
  orders existed: land the three-column semantics in code before writing any
  document naming the 25, or record the 25 as falsifiable `ABSENT_BY_RECORD`
  entries first. **This phase took the second order deliberately** — Plan 01
  Task 1 first closed the resurrection check's asymmetry (it previously
  consulted only entity properties, never combat-log types) and then recorded
  all 25 declared-but-unseen types, so this ADR could name them without the
  gate being weakened. The alternative — landing the three-column semantics
  before writing any document — was rejected because it would put the code
  before the ADR, inverting `.claude/rules/documentation.md`'s «docs lead,
  code follows». Silently weakening the audit to get this ADR committed was
  the one move that was never on the table (01.3-CONTEXT.md D-24).
