> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: 0007 — Language switch (en/uk i18n seam)

- **Status:** implemented 2026-07-18 (d91a746..1521971); approved (founder, 2026-07-18 — plan review; i18n-with-toggle
  chosen over hard-replace, hero/medal names stay English)
- **Owner:** founder
- **Related:** SPEC-0006 (persisted reports — language is fixed at generation
  time), SPEC-0003/0005 (the gates this must not weaken), ADR-0002 (local LLM),
  ADR-0004 (findings computed, LLM phrases), `.claude/rules/analysis-quality.md`

## Problem / why

The first beta users don't read English; today every insight, lesson, focus and
narrative is authored in English inside `packages/core`, while parts of the web
chrome are already Ukrainian — users see mixed-language screens. The product
must speak Ukrainian by default, keep English available (toggle), and — the
sharp edge — the text-scanning quality gates must not go blind on Ukrainian
output.

## Scope

- In: a minimal typed i18n seam in `packages/core` (en + uk catalogs), locale
  threading through report/period/progress generation, a web language toggle,
  a locale-aware LLM prompt, bilingual quality gates, eval switched to uk.
- Out: an i18n framework (react-i18next/ICU — nothing needs it at 2 locales);
  translating `packages/dota-client` error text (deferred, see Non-goals);
  translating hero names, medal/bracket names, and metric shorthands (GPM,
  cs@10, KP) — they stay English in **both** locales: the Ukrainian Dota
  community uses them as domain-standard terms, like MMR.

## Behaviour (the contract)

### Locale model

- `Locale = "en" | "uk"` lives in `packages/core` (`i18n/locale.ts`).
- All user-facing text in core is produced by **typed formatter functions**
  grouped per module in `Record<Locale, XxxMessages>` catalogs
  (`i18n/{detectors,analyze,lessons,period,progress}.ts`). TypeScript enforces
  that both locales exist and take the same params — no string keys, no
  interpolation engine, no runtime lookup failures.
- Ukrainian pluralization via `ukPlural(n, one, few, many)` (1 гра / 2–4 гри /
  5+ ігор; 11–14 → many). English keeps its own `n === 1` logic inside en
  formatters.
- Core analysis entry points (`analyzeMatch`, `analyzePeriod`,
  `computeFocusProgress`, `describeFocusProgress`, `describeStatDelta`) accept
  `locale`, defaulting to `"en"` — so the en extraction is a zero-behavior
  change and existing tests prove it.

### Reports carry their language

- `Report.locale?: Locale` — **optional; absent means `"en"`** (all rows
  persisted before this spec lack it; the append-only `reports` table is never
  migrated or backfilled). New reports always set it.
- `sanitizeReportLessons` rebuilds the narrative in `report.locale ?? "en"` —
  the locale comes from the report itself, not a threaded parameter.
- **A stored report is served as-is regardless of the requested locale** (it is
  "what the user saw", SPEC-0006); `report.locale` tells the client what it is,
  and `regenerate: true` produces a new row in the requested locale. No LLM
  call is ever spent silently because of a language mismatch.
  _[amended 2026-08-02 by ADR-0011/SPEC-0031: rows stored since then are
  STRUCTURED and render in the requested locale at serve time (template
  strings; the LLM prose stays frozen in its generation locale, off-locale
  views get the template narrative) — still 0 LLM calls. Legacy rendered
  rows keep this rule verbatim; `regenerate` remains their path.]_

### API

- `POST /reports`, progress and period endpoints accept optional
  `locale: "en" | "uk"`; the server default is **`"uk"`** (a plain constant —
  no env var until a deployment needs one).
- API-owned user-visible strings (`ReportRequestError` messages,
  `progressService` data-coverage strings) come from small local bilingual
  tables; error **codes** are unchanged.
- LLM system prompt is locale-aware: for uk it instructs "write in Ukrainian,
  address the player as «ти», keep hero names and rank names in English exactly
  as they appear in the findings". One prompt across providers is preserved —
  locale is data, not a provider fork.

### Web

- Hand-rolled typed dictionary (`apps/web/src/i18n.tsx`) + locale context;
  toggle in the header; persisted in `localStorage["dotacoach.locale"]`;
  default `"uk"`. The chrome switches instantly; report text stays in its
  generated language (regenerate switches it).
- uk dict translates WIN/LOSS badges («Перемога/Поразка»); en keeps WIN/LOSS.
- Dates format with `uk-UA` / `en-GB`.

### Gates stay bilingual — always

The text gates are **never** locale-switched: the LLM may disobey the language
instruction, and legacy en reports flow through the same validators.

- `BANNED_GENERIC_PHRASES` gains Ukrainian mirrors (фарми краще, грай
  обережніше, більше вардів, дивись на карту, приймай кращі рішення,
  спілкуйся з командою, …).
- `OBSERVATION_ADVICE_BLACKLIST` completes uk coverage (грай обережніше, фарми
  більше, вмирай менше, став варди, спробуй — broad on purpose: an
  observation-kind insight has no business saying "try X").
- `ADVICE_SENTENCE_MARKERS` gains ти повинен / тобі варто / тобі потрібно /
  не забудь / переконайся; `CAUSAL_CONNECTIVES` gains оскільки / внаслідок.
- **Translation guardrail:** uk templates use noun phrasing («щонайбільше 5
  смертей»), never imperative stems from the blacklists. The existing
  banned-phrase sweep in `detectors.test.ts` auto-extends to every uk entry; a
  collision means reword the template — never soften the gate.

### Eval

- Eval cases run with `locale: "uk"` — the product default is what users see
  (parity rule). The judge prompt states the report is Ukrainian and that hero
  and rank names stay English; language choice is not penalized.
- The first uk run **re-baselines** `eval/results/latest.json`; judged scores
  before the switch are not comparable (recorded in `rubric.ts`). Rubric
  constraints and `passThreshold` are untouched.

### Edge cases

- Old persisted report (no `locale`) requested after the switch → served
  unchanged, treated as en everywhere (`?? "en"`).
- Request with `locale: "en"` on a fresh match → fully English report, stored
  with `locale: "en"`.
- LLM answers in the wrong language → groundedness/advice gates still apply
  (bilingual lists); worst case the template narrative in the requested locale
  ships (existing degrade path).
- Focus set by a report in one language, progress requested in the other →
  the follow-through sentence (and its data-coverage note) renders in the
  language of the report that SET the focus (`FocusProgress.locale`), because
  the quoted `focus.text` is verbatim user data — prose and quote never mix
  languages. Only the chrome around the card follows the UI locale.
  _[added 2026-07-18 after code review: the first cut rendered the wrapper in
  the request locale, which mixed languages around the quote.]_

## Acceptance criteria (testable)

- [x] With no `locale` in the request, a new report is generated with
      `report.locale === "uk"` and Ukrainian narrative/insight/lesson/focus
      text; with `locale: "en"` — English throughout. (route tests)
- [x] Extracting the en catalog changes no behavior: the pre-existing core
      test suite passes without edits in the extraction commit.
      _[implemented as: one mechanical exception — `progress.test.ts` called
      `.map(describeStatDelta)` point-free, and the new trailing `locale`
      param would receive the array index; the call became an explicit
      lambda. No assertion changed. Production code had no point-free call
      sites (grepped).]_
- [x] `ukPlural` unit tests cover 1/2/4/5/11/14/21/111/112 → гра/гри/ігор.
- [x] uk twins exist for detector/narrative/period/progress/lesson formatters,
      asserting Ukrainian text with English hero and bracket-pair names inside.
- [x] A Ukrainian generic-filler sentence («фарми краще») fails the
      groundedness gate; a Ukrainian unbacked-advice sentence («тобі потрібно
      …» without a traced number) fails; a fully grounded Ukrainian narrative
      passes. (unit tests)
- [x] The banned-phrase sweep over all detector outputs stays green with the
      uk entries added (no uk template trips a uk blacklist entry).
- [x] A report stored before this spec (no `locale`) round-trips through
      `sanitizeReportLessons` and the report endpoint unchanged (treated as
      en). (unit test)
- [x] Requesting a stored uk report with `locale: "en"` (no regenerate)
      returns the stored uk row and spends 0 LLM calls; with
      `regenerate: true` a new en row is added. (route test)
      _[amended 2026-08-02: for structured rows the same request now
      returns the row RENDERED in en — the route test asserts the new
      contract, and a legacy-row test pins the old one.]_
- [x] Web: toggle flips all chrome instantly and persists across reload;
      report body language changes only via regenerate. (web test for chrome;
      the report-body rule is the API contract above)
- [x] `pnpm eval` runs cases in uk with 0 hard failures; the judge prompt
      contains the language line.

## Fair-play check

Pure presentation-layer change: post-match analysis text rendered in another
language. No live data, no GSI, no memory/automation/file-mod. No new vendor
calls (language is applied at render time from already-fetched data).

## Data & dependencies

- No DB schema change: `report` jsonb gains an optional `locale` field inside
  the existing column; old rows stay valid (absent = en).
- No new runtime dependencies (hand-rolled catalogs; `ukPlural` is ~6 lines).
- Touched: `packages/core/src/i18n/*` (new), `analysis/{detectors,analyze,
period,progress,lessonGate}.ts`, `analysis/lessons/*`, `llm/groundedness.ts`,
  `domain/report.ts`; `apps/api` routes + `reportService`/`progressService` +
  `llm/prompt.ts`; `apps/web` chrome + `api.ts`; `eval/{run,judge,rubric}.ts`.
- Docs same-commit: this spec, CLAUDE.md (if commands change), eval
  `cases/README.md` (locale note), BACKLOG.

## Non-goals / future

- A third locale, ICU/message-format, or react-i18next — revisit at locale #3
  (rule of three).
- `packages/dota-client` error text ("Expose Public Match Data…") — user-visible
  via ErrorNote but vendor-boundary-owned; gets a locale seam only if beta
  users actually hit it (tracked, not translated now).
- Freezing eval cases from the Postgres cache instead of live STRATZ (saves ~1
  call/case; not worth coupling eval to apps/api yet).
- Localized hero/medal names (Valve's official uk names exist) — deliberate
  product decision to keep English; revisit only on user feedback.
