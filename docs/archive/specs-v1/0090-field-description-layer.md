> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: the field description layer — every name gets a prose description, fenced against guesses

- **Status:** approved
- **Owner:** 01.3 phase executor (Plan 16)
- **Related:** `01.3-CONTEXT.md` D-14/D-15; `docs/DATA-VERDICTS.md`; `docs/specs/0056-*`
  (the two damage enums stayed opaque at the 99% bar); `docs/specs/0066-*`
  (`behavior` decoded as a bitmask); `docs/adr/0025-the-three-column-read-model.md`;
  `.claude/rules/analysis-quality.md` §§ Deductive lane, Relative beats absolute

## Problem / why

Founder's own instruction, verbatim: «як програма мінімум треба прочитати і
зафіксувати кожне поле: [що] воно таке, яку інформацію несе, що всередині, і
звісно, якщо складна структура вмісту поля, то треба пройтись так само і в
глибину, звісно». Fifteen prior plans in this phase made EXISTENCE
machine-checkable — whether a name is present, absent or declared-but-unseen.
Existence is not what he asked for. He asked what each field IS.

The danger this spec exists to pre-empt is symmetrical and larger than the
existence work that preceded it: a ~4,002-entry document of confident-sounding
meanings, written by a model from field NAMES, cited afterwards as
institutional knowledge. This repo has read a field as the thing its name
suggested and been wrong three times. `value` on a death entry is not gold —
1.1% agreement against STRATZ, `docs/DATA-VERDICTS.md`. `is_target_hero` is
false on a purchase whose target IS the buying hero. And this phase's own
planning produced the third: `01.3-RESEARCH.md` claimed a `PatchRelease`
field was a `string` and marked it VERIFIED; it is a `number` and `patch`
belongs to a different type — corrected 2026-08-24. A description layer over
~4,002 names is that error with a multiplier. This spec exists to make the
multiplier impossible, not to make the descriptions pretty.

## Scope

- In scope: layers 1 (combat-log fields), 2 (entity properties), and — as of
  `01.7-02`, see below — 3 (network messages) of the accumulated inventory
  (`docs/generated/replay-inventory-index.json` and the layer files it names).
  The unit is the DISTINCT NAME, not the class×property pair — the same
  `m_iHealth` observed on hundreds of entity classes is ONE fact, not hundreds,
  and the same combat-log field observed on many entry types is ONE fact.
  D-14's own measurement at CONTEXT-authoring time: 45,920 class×property
  pairs collapse to 3,936 distinct entity property names, plus 66 combat-log
  field names, for **~4,002 distinct names** across the original two layers.
  Both counts move as the corpus grows — the live count the generator reads
  at any given run may differ from this approximate figure, and that is
  expected: D-14's own honest split says DESCRIPTION coverage is a rate that
  keeps rising, never a number frozen at plan-authoring time.
- **The unit is refined one step further as of `01.7-02` (D-02): the FAMILY,
  not the individual name.** `collapseToFamily` in
  `apps/api/src/corpus/entityFamilyCollapse.ts` is the implementation — every
  name differing from another only by a numeric per-instance index
  (`m_vecPlayerData.0000.*`, `m_vecPlayerData.0001.*`, …) collapses to one
  family key, and every member of that family INHERITS the one verdict a
  referee settles for it, rather than getting its own separate measurement.
  Every graded record names its `family` explicitly (see the authored-keys
  subsection below), so the substitution is visible in the artifact rather
  than hidden.
- **Layer 3 (network messages) is now IN SCOPE, from `01.7-02` forward
  (D-01, D-22) — struck here from the exclusion this spec originally wrote.**
  D-01: measuring all three layers in one phase is the founder's own standing
  requirement, not an option this phase chose to expand into. D-22 corrects
  the counting: layer 3 is measured at LEAF-PATH granularity — 524 distinct
  sampled leaf paths across the accumulated
  `docs/generated/replay-inventory-messages.json` — never at callback
  granularity (63 declared callbacks observed of 282), because the same 63
  callbacks already carry those 524 leaf paths with sample values banked.
  `pnpm replay:families` (`01.7-02`) applies the family-collapse rule to that
  leaf-path union and finds it a measured NO-OP (524 raw names → 524
  families — no message leaf path carries a per-instance numeric index); the
  figure this phase's message-layer tasks are actually SIZED on is the
  NON-INHERITED remainder the same census prints: 67 of those 524 leaf paths
  sit under `OnCMsgDOTACombatLogEntry` and are combat-log field names that
  inherit layer 1's own verdicts rather than needing a fresh one, leaving
  **457** leaf paths as layer 3's own sizing number.
  `apps/api/src/scripts/replayDescribe.ts`'s `LAYER3_EXCLUSION_REASON`
  constant is the code that states the now-superseded exclusion; it names the
  code that MUST be removed, along with the early-return it guards, when
  layer-3 minting itself lands (`01.7-13`) — until that plan lands, this spec
  and that constant would otherwise silently disagree, which is exactly the
  drift this note exists to prevent.
- Out of scope: any consumer of a description (no detector, no report insight,
  no `LessonSource` member), any banked column, any `PARSER_VERSION` bump, any
  migration, any GDPR-manifest change (no new `PgTable` is introduced — no new
  table means no manifest is owed).

### The five authored keys added by `01.7-01`/`01.7-02`

Every graded entry of `docs/generated/replay-field-descriptions.json` may also
carry five AUTHORED keys, alongside the four this spec originally defined
(`description`, `provenance`, `evidence`, `opaque`/`opacityEvidence`). Full
shapes and worked examples: `docs/REPLAY-FIELD-BARS.md` § "The record shapes".

- **`family`** — the family key this name inherits its verdict from (D-02).
  Equal to the name itself when the name is its own family (no sibling shares
  its referee).
- **`routes`** — an ARRAY OF OBJECTS `{ id, statement, tier, rule, status }`,
  never a bare string list. `tier` is a property of the ROUTE (D-12), one of
  `1 | 2 | 3 | 4`; `rule` is REQUIRED and non-empty whenever `tier === 4` — a
  tier-4 route asserts a counterfactual ("you should have X"), which
  `.claude/rules/analysis-quality.md`'s insight ladder permits only behind an
  explicit rule or higher-bracket comparison, and a tier-4 route naming no
  rule is exactly the gap `pnpm docs:meaning-audit` (D-15) fails on. `status`
  is one of `candidate | pre-registered | shipped-elsewhere`. **`routes: []`
  is a valid, cheap answer** and REQUIRES a non-empty `subjectNote` (D-11/D-15)
  explaining why no route was written for this name — the gate demands a
  DECISION about a route, not a route itself.
- **Entry-level `tier`** — the HIGHEST tier reached by any of the entry's own
  routes, or `null` when `routes` is empty. This is DERIVED from the routes
  array on write, never asserted independently of it (D-12).
- **`subject`** — a CLOSED enum. Ruled by the founder on 2026-08-31 (`01.7-02`
  Task 1, D-13), recorded verbatim in `docs/REPLAY-FIELD-BARS.md` §
  "The record shapes": **six members** — `player | ally | enemy | pair | team
| neutral`. `m_pGameRules.*` (139 families, the entities layer's single
  largest group) takes `neutral`, and every `neutral` record explains itself
  in `subjectNote`.
- **`subjectNote`** — free text, REQUIRED non-empty on every record (D-13's
  precision half) — the enum keeps the count countable, the note keeps the
  precision the enum alone would lose.

### The fifth provenance tag: `undecidable`

`provenance: "undecidable"` (added `01.7-01`) pairs with an `evidence` object
of exactly four non-empty fields: `refereeAttempted`, `rung`, `number`,
`recordedIn`. D-07's reason: writing `undecidable` must cost exactly as much
as the probe or census run that failed to settle the family — it is never a
free alternative to describing something properly, and never cheaper than the
`measured`/`datafeed`/`proto` tags it sits beside. A record missing any of the
four fields is a gate failure, never a cheap close. Full shape and the two
ways `recordedIn` resolves to a real anchor: `docs/REPLAY-FIELD-BARS.md` §
"The record shapes".

## Behaviour (the contract)

### §A — The four permitted inputs, closed

A description may be written from exactly four inputs, and no others:

1. **Valve's proto comments** — the doc comment attached to a field or message
   in the pinned manta v1.5.0 proto sources (`github.com/dotabuff/manta`).
2. **The banked mechanics snapshot** — `data/mechanics-snapshot.json`, Valve's
   own datafeed for ability/item constants (cooldowns, costs, facts), read off
   disk, never fetched live.
3. **Our own parser code** — `services/replay-parser/`'s Go source and its
   generated `contract.json` (including the `questions` map and each stream's
   `$comment` block, which states what our own code has measured or decided
   about a wire field), and `packages/core/src/domain/replayDerived.ts`'s own
   doc comments, which are the same statements translated to the read edge.
4. **The generated value profile** — the observed value set, its truncation
   marker, the numeric range and the presence counts the inventory layer files
   already carry for a name (Plan 10/11's own census output).

This list is CLOSED. The model's own Dota knowledge, a wiki, a web page, a
vendor's own field documentation (STRATZ, OpenDota, Dotabuff), and a plausible
analogy to a similarly-named field in this game or another are each a FIFTH
input and therefore inadmissible, regardless of how confident the reading
sounds. **A reading arrived at from a name alone is `inferred` by definition**,
whatever its source claims to be — there is no tag for "I am confident about
this" that is not backed by one of the four.

### §B — The evidence shape required per tag

Four provenance tags, each with its own REQUIRED evidence shape. A mismatch
between a tag and its shape, or a tag outside this set of four, HALTS the
generator non-zero, naming the entry.

- **`proto`** — evidence names the message (`CMsgDOTACombatLogEntry`) and
  transcribes the comment text found on the field or message in the pinned
  proto source. No comment text found ⇒ `proto` is not available for that
  name; a bare field declaration (name, wire type, field number) with no
  attached prose is NOT proto evidence — it supports at most a `measured`
  reading of the wire TYPE, never a `proto` reading of the MEANING.
- **`datafeed`** — evidence cites `data/mechanics-snapshot.json` by path,
  together with the snapshot's own `patch` and `takenAt` values and the key
  read from it.
- **`measured`** — evidence cites the layer file and the row key read from it
  (a class name and property path, or a combat-log field name), the counts
  read from that row, OR a citation to `docs/DATA-VERDICTS.md`'s own verdict
  row, OR a citation to `services/replay-parser/contract.json` / `contract.json`'s
  `$comment` prose / `replayDerived.ts`'s own doc comment, naming the file and
  the measurement stated there.
- **`inferred`** — carries NO evidence field at all, and the description text
  MUST carry the plain sentence that no source states this and the reading is
  unverified. An `inferred` entry carrying an `evidence` field is a
  contradiction and HALTS the generator.

A fifth tag value (anything outside `measured`/`datafeed`/`proto`/`inferred`)
halts the same way, naming the entry and the invalid tag.

### §C — The mechanical depth rules, numbers frozen here

«В глибину» is MECHANICAL, never interpretive — `describeFieldShape` in
`packages/core` maps an observed value profile to one of six verdicts, and
every verdict keeps the word Candidate in its name except the three that are
not claiming structure at all (`scalar`, `opaque`, `unresolvedOnThisSignature`).

- **`bitmaskCandidate`** — every observed value is a union (bitwise OR) of
  distinct powers of two, AND at least two distinct values were observed (one
  value is an observation, not a structure — a single power-of-two value does
  not license the bitmask reading). Decomposed bit by bit: one row per bit
  that was ever set, each carrying the count of observed values containing
  that bit. Precedent: `behavior` (SPEC-0066, `bit 2 ∨ bit 3` decoded from
  data, needed BigInt above 32 bits).
- **`enumCandidate`** — the observed distinct-value count, UNTRUNCATED, is at
  or below a frozen ceiling of **32** distinct values. The whole observed set
  is written out in the entry, with no truncation and no sorting loss. The
  ceiling is chosen against the two precedents this repo already has, not
  against taste: `damageCategory` (SPEC-0056) is the known NEGATIVE case at
  382 distinct values incl. `uint32 −1` — nowhere near 32, so the ceiling does
  not risk relabelling a corpse as an enum. `behavior` (SPEC-0066) is the
  known POSITIVE case and is a bitmask, not an enum, so it does not bound the
  ceiling from the other side; the number 32 is chosen because it equals
  `ENTITY_VALUE_SET_CAP`/`censusValueSetCap`'s own registered cap
  (`inventoryMerge.ts`), the SAME bound the census itself already uses to
  decide "small enough to keep in full" — reusing an already-frozen number
  rather than inventing a second one that could quietly drift from it.
- **`referenceCandidate`** — the value shape matches a Source 2 handle or
  entity-index pattern (a `uint64`/`uint32` value whose magnitude and role
  match `m_hItems`/`m_vecAbilities`-style handle fields, per
  `docs/DATA-VERDICTS.md`'s own handle-resolution rows). Names WHAT the shape
  is (a handle, an index) and never WHAT it points at — the pointed-at meaning
  is a separate, harder claim this mechanical rule does not make.
- **`scalar`** — ordinary numerics that satisfy none of the above predicates.
  The observed range (if any) is carried through unchanged.
- **Refusal branch 1 — `opaque` with `truncatedValueSet`.** A value profile
  the census TRUNCATED (`distinctAtLeast` present instead of a complete
  `valueSet`) can NEVER be called an enum or a bitmask, even when the visible
  partial set would satisfy either predicate. A truncated list read as a
  complete one is precisely how a wrong meaning enters at scale — this branch
  fires FIRST, before the bitmask/enum checks run at all.
- **Refusal branch 2 — `unresolvedOnThisSignature`.** A name with NO value
  profile in its layer file (combat-log fields carry no per-value profile at
  all today — only `setOn` counts; entity properties carry a profile only on
  the 12 full-signature classes) returns this verdict rather than throwing,
  so the generator records a refusal per name instead of dying on the first
  thin row. This is a DESIGNED outcome, not a failure — it is the honest
  statement "the census has not measured this name's values yet."

Every mechanical verdict keeps the word Candidate (except the three refusal/
scalar verdicts) because the inventory interprets nothing by construction
(Plan 11's own prohibition) and a mechanical derivation is a SHAPE, never a
MEANING.

### §D — The OPAQUE verdict and its evidence

A name whose measurement supports no meaning is recorded `opaque` WITH the
evidence of opacity — the observed cardinality, the truncation marker, the
absent profile, or a failed referee — copying exactly how SPEC-0056 recorded
`damageType`/`damageCategory` (opaque at the 99% bar) rather than guessing a
decode that had not cleared it.

`m_fCooldown` and `m_flCooldownLength` are recorded OPAQUE on arrival, with
the retirement path named explicitly: whether the value is remaining-time,
absolute-ready-time or last-started is refereed against the datafeed's known
case — BKB's cooldown is 95 s in the pinned `data/mechanics-snapshot.json` —
BEFORE either name enters any future spec as a decoded meaning.
`.claude/rules/analysis-quality.md` §"Deductive lane" clause 1 names this
exact pair as «the next one waiting» after the two field misreadings already
on record; describing either from its name in THIS spec's own authored batch
would be the third instance the rule warns against.

### §E — The priority order

Pre-registered here so it cannot be reshuffled later to flatter a number:

1. The whole combat log first — every distinct field name the layer-1 file
   carries, none skipped. Small enough to close in one authoring pass.
2. Entity properties observed on `CDOTA`-prefixed classes (the Dota-domain
   classes — heroes, `CDOTA_PlayerResource`, `CDOTAGamerulesProxy`, item and
   ability descriptors), highest observation counts first.
3. The remainder — any other entity property, described only as budget
   allows.

The `CDOTA` prefix rule is a priority ORDER derived from a class-name prefix.
It is NOT a claim about what those classes mean — it only decides which names
get authored FIRST.

### §F — The enforcement

An `inferred` description may never be CITED AS EVIDENCE. «Cited as evidence»
is defined narrowly and frozen here, the same reasoning `docsFieldAudit.ts`'s
own docstring already gives for its own narrowness — "a narrow check that
fires honestly beats a broad one nobody trusts":

A backticked `m_*` or `DOTA_COMBATLOG_*` token is CITED AS EVIDENCE when it
appears inside one of these frozen positions:

1. A spec's **Acceptance criteria (testable)** section (`docs/specs/TEMPLATE.md`)
   — a criterion states what will be checked; an unverified name there
   presents itself as ready to test.
2. A spec's **Verification protocol (required for any new insight source / detector)**
   section (`docs/specs/TEMPLATE.md`) — the bar, kill rule and control a spec
   pre-registers; an unverified name there is a foundation nobody checked.
3. A spec's **Data & dependencies** section (`docs/specs/TEMPLATE.md`) — the
   section that states which fields a feature is built ON.
4. An ADR's **Decision** section (`docs/adr/TEMPLATE.md`) — the section that
   states what was actually decided, as opposed to what was considered.
5. Any line carrying an explicit evidence marker — a line matching
   `/\b(Verified|Measured|Source|Evidence):/i` — regardless of which section
   it sits in, because a line that announces itself as evidence is one by its
   own words.

A backticked name OUTSIDE every one of these five positions produces NO
finding: mentioning an unverified reading in ordinary prose is allowed
(«the field is named `m_fCooldown`; its content is not yet decoded» is a
true, useful sentence) and LEANING on it as if it were checked is not — a
check that cannot tell the two apart is the broad kind nobody trusts.

**The gate is EXTENDED and never weakened.** No token regex widens (the same
`m_[A-Za-z0-9_]+` and `DOTA_COMBATLOG_[A-Z_]+` patterns `docsFieldAudit.ts`
already uses), no `process.exit(1)` is dropped, no existing finding becomes
non-fatal, and the default scan directories stay exactly `docs`,
`docs/specs`, `docs/adr`.

### §G — Coverage is a rate

The reported figure is D-22's pair, rendered through the SINGLE renderer
`formatCoveragePair` (`apps/api/src/corpus/streamManifest.ts`, Plan 07) —
never a second, hand-rolled renderer. Two halves, always printed together:
the §E priority set's own coverage, and the coverage over the whole
~4,002-name denominator. The word «complete» is UNAVAILABLE to this artifact,
in its own output, in any doc, and in any SUMMARY that cites it. D-14's own
honest split stays true for the life of this artifact: EXISTENCE coverage can
close (it is machine work — Plans 01-15 closed it); DESCRIPTION coverage of
~4,002+ names cannot close in one phase, and counting the two as one number
is exactly how a phase either lies about being done or never finishes.

## Acceptance criteria (testable)

- [ ] Given the generator halts on a fifth provenance tag, when the entry is
      inspected, then the halt names the entry and the invalid tag (§B).
- [ ] Given an `inferred` entry, when it carries an `evidence` field, then the
      generator halts naming the entry (§B).
- [ ] Given an `inferred` entry, when its description text is checked, then it
      states in words that no source states this and the reading is
      unverified (§B).
- [ ] Given a value profile with `distinctAtLeast` present, when
      `describeFieldShape` runs, then the verdict is `opaque` with
      `truncatedValueSet`, even if the visible partial set would satisfy the
      bitmask or enum predicate (§C refusal branch 1).
- [ ] Given a name with no value profile at all, when `describeFieldShape`
      runs, then the verdict is `unresolvedOnThisSignature` and the function
      does not throw (§C refusal branch 2).
- [ ] Given `m_fCooldown` or `m_flCooldownLength`, when their entries are
      inspected, then both are `opaque` with the BKB-95 s retirement path
      named (§D).
- [ ] Given a doc citing an `inferred` name inside one of §F's five evidence
      positions, when `pnpm docs:field-audit` runs, then it exits non-zero
      naming the doc, the position and the name (§F).
- [ ] Given the same name in ordinary prose outside every evidence position,
      when `pnpm docs:field-audit` runs, then it exits zero (§F).
- [ ] Given `pnpm replay:describe --coverage`, when it runs, then it prints
      BOTH halves of D-22's pair through `formatCoveragePair` and never the
      word «complete» (§G).

## Fair-play check

Post-match only. The artifact this spec pre-registers is a generated
engineering DOCUMENT — nothing under `apps/web/` or `packages/ui/` reads it at
runtime, and no detector, `LessonSource` member or episode factor consumes it
(`Visible: NO` holds for the whole phase). Describing vision, fog and
detection fields (`is_visible_radiant`, `is_visible_dire`) is Green under the
founder's own 2026-08-11 test — «Все, що ти можеш дізнатись, дивлячись реплей,
… — це чесно» — and stays Green specifically BECAUSE there is no live surface
for the description to reach. No memory reads, no automation, no file
modification; this spec authors prose about already-banked, already-generated
data.

## Data & dependencies

- `docs/generated/replay-inventory-index.json` and the layer files it names
  (`replay-inventory-combatlog.json`, `replay-inventory-entities.json`) — read
  off disk, never regenerated by this spec's own tooling.
- `data/mechanics-snapshot.json` — the banked Valve datafeed, with its `patch`
  (7.41e as of this writing) and `takenAt` (2026-07-30) values.
- `github.com/dotabuff/manta` v1.5.0's own proto sources (vendored in the Go
  module cache; `CMsgDOTACombatLogEntry` is declared in
  `dota/dota_shared_enums.proto`).
- `services/replay-parser/contract.json` and `packages/core/src/domain/replayDerived.ts`.
- `docs/DATA-VERDICTS.md` — checked FIRST for every name before any fresh
  reasoning; a field already carrying a verdict there is described FROM that
  verdict, `measured`, never re-derived.
- **Zero vendor calls.** Nothing here reads STRATZ, OpenDota, or acquires a
  `.dem` — every input is already on disk.

## Verification protocol (required for any new insight source / detector)

- **The bar and the kill rule, pre-registered.** The bar: every entry the
  generator writes passes §B's evidence check, and every mechanical shape
  verdict is REPRODUCIBLE by re-running `pnpm replay:describe` on an
  unchanged inventory (determinism). The kill rule: a name whose evidence does
  not clear its tag's required shape is recorded `opaque` (if a measurement
  exists but supports no meaning) or `inferred` with the mandatory unverified
  sentence (if no measurement exists at all) — it is NEVER described with
  unbacked confidence, and the generator enforces this by halting rather than
  warning.
- **The control is the gate's own failing fixture.** `docsFieldAuditGate.test.ts`
  builds a fixture doc citing an `inferred` name inside an evidence position
  and asserts the real CLI, spawned as a subprocess, exits non-zero and names
  the doc and the name — then moves the SAME citation out of every evidence
  position and asserts the same CLI exits zero on the SAME name. This is the
  placebo/discrimination pair this protocol calls for: a check that only ever
  fires would be indistinguishable from a broken one, and a check that never
  fires would be indistinguishable from a check that was never run.
- **The referee is not a subset of the population under test.** The evidence
  check runs over EVERY entry the generator mints, not only the ones a human
  chose to author — an entry with no `provenance` field at all (minted but
  undescribed) is simply skipped by the evidence check rather than excluded
  from the corpus the generator tracks.
- **The verdict lands in this spec's own Results section**, in the same
  commit as the first coverage number — pass or fail, and it is filled
  exactly once, by the authoring task that produces the first real coverage
  figure.

## Non-goals / future

- **Authoring layer-3 (network message) descriptions themselves** — layer 3
  is now IN SCOPE as of `01.7-02` (see § Scope above); its records are MINTED
  and its `OnCDOTAMatchMetadataFile` scoreboard authored by `01.7-13`, not by
  this spec's original 01.3 authoring pass. This bullet is kept as a marker
  that the message layer's authoring work started later than layers 1/2's
  own, not that it is unfinished — `01.7-13`'s own SUMMARY records the actual
  coverage reached.
- Any consumer of a description — no report insight, no detector threshold,
  no `LessonSource` member reads this artifact. That is future work, gated on
  its own spec and its own verification protocol, should it ever happen.
- Any banked column, migration, or `PARSER_VERSION` bump — this artifact is a
  generated doc, not a data-pipeline change.
- A completeness claim of any kind, at any coverage percentage.

## Results

Filled 2026-08-25, in the same commit as the first authored batch (Plan 16
Task 3) — `pnpm replay:describe --coverage`, 0 vendor calls:

- **Priority set (the whole combat log + entity properties observed on a
  `CDOTA`-prefixed class): 183 of 896 rows banked / 183 of 896 in total.**
- **Whole denominator (both layers, every distinct name): 183 of 964 rows
  banked / 183 of 964 in total.**
- By provenance tag: `measured` 173, `inferred` 10, `datafeed` 0, `proto` 0.
- By mechanical shape: `unresolvedOnThisSignature` 483, `enumCandidate` 335,
  `referenceCandidate` 68, `opaque` 45, `bitmaskCandidate` 33, `scalar` 0.

**Findings, honestly reported rather than smoothed:**

- **`proto` fired zero times.** `CMsgDOTACombatLogEntry` (the pinned manta
  v1.5.0 proto, `dota/dota_shared_enums.proto`) carries NO per-field doc
  comments at all — every one of its 82 fields is a bare
  `optional <type> <name> = <n>;` declaration. §B's `proto` evidence shape
  requires transcribed comment text, which does not exist here, so the tag
  was never usable for this batch. This is itself the kind of thing D-15
  exists to surface: a field's proto declaration confirms its wire TYPE, not
  its MEANING, and conflating the two is exactly the third misreading this
  spec's `## Problem / why` names.
- **`datafeed` also fired zero times.** `data/mechanics-snapshot.json`
  carries ability/item constants (cooldowns, costs), not combat-log or
  general entity-property semantics — it entered §D's `m_fCooldown`/
  `m_flCooldownLength` retirement note as a REFEREE for a future decode, not
  as this batch's own evidence source.
- **The `inferred` count (10) is a floor, not a ceiling.** It covers a small,
  deliberately chosen set of ability/item boolean flags
  (`m_bActivated`, `m_bToggleState`, `m_bStolen`, …) where no permitted input
  spoke and the honest reading is a name-suggested guess, marked unverified.
  Hundreds of remaining names in the priority set carry no description at
  all rather than a padded `inferred` entry — leaving a name UNDESCRIBED is
  preferred over describing it from nothing just to raise the tag count.
- **Two mechanical shape verdicts are known to mislead on this small a
  corpus and are named explicitly in their entries**: `m_iHeroFacetKey` and
  `m_vecAbilities` both mechanically read as `bitmaskCandidate` (a handful of
  large, near-arbitrary integers will often show bit co-occurrence by
  chance on 16 replays), but their AUTHORED descriptions override the
  mechanical suggestion with the DATA-VERDICTS-sourced truth (facet keys name
  nothing; the ability array's ownership leg is unfalsified) — the worked
  example SPEC-0090 §C's own "Candidate, never a decoded meaning" framing
  exists for.
- The mechanical bitmask predicate itself needed a density guard, added
  after the first live run: `m_iCurrentLevel` (93% density) and
  `m_iRankTier` (24%) both mechanically satisfied the raw
  "witnessed-a-combination" test before the guard — neither is a real flag
  field. See `packages/core/src/domain/fieldShape.ts`'s own doc comment on
  `BITMASK_DENSITY_CEILING`.

**Amended 2026-08-31, `01.7-02`:** the layer-3 exclusion above is struck (D-01,
D-22) and the unit is narrowed a second time, from the distinct name to the
FAMILY (D-02, `collapseToFamily` in `apps/api/src/corpus/entityFamilyCollapse.ts`).
`pnpm replay:families` (`01.7-02`) censused all three layers with denominators:
combat-log fields 68/82 observed (families 82/82, no-op); combat-log types
20/45 observed; entities across the 12 `signatureScope: "full"` classes 1,323
raw names → 438 families; entities across all 1,013 classes 4,136 raw names →
929 families (491 of those families exist only in `namesOnly` classes with no
per-property detail banked); messages 524 distinct leaf paths → 524 families
(measured NO-OP), of which 67 sit under `OnCMsgDOTACombatLogEntry` and inherit
layer 1's own verdicts, leaving **457** as the message-layer's own sizing
number; game events 2/364 observed. The founder's `subject` enum ruling (six
members — `player | ally | enemy | pair | team | neutral`) is recorded in
`docs/REPLAY-FIELD-BARS.md` § "The record shapes" and cited from the new
authored-keys subsection above. No description was authored by this plan —
Task 3 is a census and a scope/schema amendment, not an authoring pass.

**Amended 2026-08-31, `01.7-07` Task 3:** `replayDescribe.ts` now MINTS an
entry per combat-log event TYPE alongside every field name — the 20/45
observed-vs-declared split `01.7-02` already censused above finally gets its
own artifact entries. A type is namespaced `type:<NAME>` (e.g.
`type:DOTA_COMBATLOG_DAMAGE`) so it can never collide with the combat-log
field literally named `type`, and the artifact's own `$comment` header
states the convention. The `layer` union is NOT widened for this — a type
entry carries `layer: "combatLog"`, the same value its sibling field entries
carry, since both are graded, routed and ledgered by the identical schema
(`family`/`routes`/`tier`/`subject`/`subjectNote`) and nothing downstream
needs to tell them apart by layer value alone. All 45 types are authored:
the 20 observed ones individually (`family: "types"`), and the 25
declared-but-never-observed ones by the SAME generated declared-only
record `apps/api/src/scripts/declaredOnlyRecords.ts` also mints for the 14
declared-but-never-observed combat-log FIELDS (`family: "declaredOnly"`,
`provenance: "undecidable"`, `evidence.refereeAttempted: "existence census"`
— ADR-0025's rule holds: an existence-only record asserts no meaning).

**Amended 2026-08-31, `01.7-13`:** layer-3 minting has LANDED.
`replayDescribe.ts`'s `LAYER3_EXCLUSION_REASON` constant — the code this
spec named above as owed a removal — is gone, along with the
`excludedLayers: { messages: ... }` write it fed; the artifact no longer
carries an `excludedLayers` key at all. The `layer` union in both
`MintedName` and `DescriptionEntry` now includes `"messages"`. One entry is
minted per DISTINCT leaf path across every observed callback in
`docs/generated/replay-inventory-messages.json`, namespaced `msg:<path>` —
the full dotted leaf path, prefixed so a message name can never collide with
a combat-log field name or an entity property name (the messages layer's own
leaves are frequently bare names — `stun_duration`, `type`, `value` — that
already mean something different on the other two layers). The 67 leaf
paths observed under the `OnCMsgDOTACombatLogEntry` callback are themselves
combat-log field names (measured, `01.7-02`); each carries `inheritsFrom`
naming that combat-log entry, and the generator RESOLVES its
`provenance`/`description`/`evidence`/`opaque`/`opacityEvidence`/`family`/
`routes`/`tier`/`subject`/`subjectNote` from it at generation time, on every
run — never a copy authored once and left to drift. `replayDescribe.test.ts`
pins both the minting and the inheritance-tracks-its-source behaviour.
