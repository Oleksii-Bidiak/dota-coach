# Spec: Structured report persistence + render-at-display

- **Status:** approved 2026-08-02 (the contract realizes ADR-0011 option A
  - D2, both founder-decided in-chat the same day; no open founder choices
    remain — this document is the engineering contract)
- **Owner:** Oleksii
- **Related:** ADR-0011 (the decision + its measured basis), SPEC-0006
  (stored reports — the invariant this wave NARROWS, see ADR consequences),
  SPEC-0007 (locale), SPEC-0018 (playerStory + acknowledgment — re-applied
  at render), ADR-0004 (gates run at generation on rendered strings),
  probe `renderAuditProbe.ts` (`231df42`)

## Problem / why

See ADR-0011. One sentence: rendered strings frozen in stored rows create
the «wrong language → pay to regenerate» edge; the founder chose to cure
the disease (store structure, render at display) rather than patch it.

## Scope

- In scope: the render-ref vocabulary in core; every report-string
  assembly site emitting refs; `renderStructuredReport` (total,
  deterministic); versioned persistence (`v: 2` structured payload, old
  rows untouched); serving in the requested locale; ref-stripping so the
  SERVED/judged report shape stays exactly today's; the corpus-wide
  byte-equality gate.
- Out of scope: period reports (composed fresh per request already);
  `focusProgress` re-rendering (frozen as generated, v1); backfilling old
  rows; any narrative/LLM change beyond D2 serving semantics; web changes
  (the locale toggle already refetches — the server just stops charging
  for it).

## Behaviour (the contract)

### Render refs (core)

```ts
type RenderArg = JsonPrimitive | JsonArray | JsonObject | RenderRef;
type RenderRef =
  | {
      msg: "detector" | "analyze" | "lesson" | "progress";
      key: string;
      args?: RenderArg[];
    } // catalog call (string props allowed, args then empty)
  | { concat: RenderRef[]; sep?: string } // joins: evidence lines, why-prefixes
  | { card: string; field: "why" | "action" } // bilingual committed card content
  | { lit: string }; // locale-neutral literal
```

- `renderRef(locale, ref): string` — recursive; Ref-valued args render
  first. Unknown key/card ⇒ throw (a structured row referencing a deleted
  catalog key is a deploy bug, not a silent blank).
- Args MUST be locale-neutral (hero names, clocks, numbers, enums). The
  two known non-neutral sites are restructured, not smuggled: the
  data-coverage note stores gap KEYS (each a `{msg,key}` ref), and
  matchup-card text is a `{card}` ref into the bilingual committed
  content.

### Emission

- `CoachInsight` gains internal `refs?: { title; evidence; lessonWhy?;
lessonAction? }`; `FocusCandidate`/`GameFocus` gain `textRef?`. Every
  detector, lesson module and analyze fallback builds the REF first and
  derives its rendered string from it (`renderRef(locale, ref)`) — one
  source of truth, byte-equality by construction.
- `stripRenderRefs(report)` removes them for serving, the judge, and any
  consumer — the outward `Report` shape is unchanged from today.

### Structured payload (persisted, `v: 2`)

```ts
interface StructuredReport {
  v: 2;
  matchId;
  role;
  bracket;
  generatedLocale: Locale;
  /** Post-gate LLM prose, frozen, WITHOUT the story acknowledgment. */
  llmNarrative?: string;
  playerStory?: string;
  insights: {
    id;
    phase;
    severity;
    kind;
    metric?;
    timestamps;
    title: RenderRef;
    evidence: RenderRef;
    lesson?: { source; why: RenderRef; action: RenderRef };
  }[];
  focus?: { metricId; comparator; target; insightId; text: RenderRef };
  focusProgress?: FocusProgress; // frozen as rendered (v1 scope)
}
```

- `structureReport(report): StructuredReport` (core, pure) — derives the
  payload from a refs-carrying rendered report; throws if any string
  lacks a ref (a detector that forgot is a build error surfaced in
  tests, never a half-structured row).
- `renderStructuredReport(structured, locale): Report` (core, pure,
  total): renders insights + focus; narrative = the frozen `llmNarrative`
  when `locale === generatedLocale` (source `llm`), else
  `buildNarrative(...)` in the viewer locale (source `template` — D2);
  then the SPEC-0018 acknowledgment is re-applied in the VIEWER locale.

### Persistence + serving (api)

- The `reports.report` jsonb column now stores either the legacy rendered
  `Report` (old rows) or `{ v: 2, ... }`. `ReportStore` returns a
  discriminated union; `getLatestWithFocus`'s SQL stays valid (`focus`
  key exists in both shapes).
- Serving a stored v2 row renders it in the REQUESTED locale — the
  wrong-language edge is gone for new reports, 0 LLM calls. Legacy rows
  are served exactly as today (regenerate remains their path).
- Fresh generation: compose (render + gate + LLM as today) → store the
  structured payload → serve the rendered report (stripped of refs).
- `progressService`/`trackLatestFocus`: reads of a stored focus go
  through a small accessor that renders `text` for v2 rows.

## Acceptance criteria (testable)

- [ ] **The byte-equality gate:** for every eval golden case AND across
      the corpus (probe extension), `stripRenderRefs(composed) ===`
      today's report byte-for-byte, and
      `renderStructuredReport(structureReport(composed), generatedLocale)
    === stripRenderRefs(composed)` byte-for-byte.
- [ ] Cross-locale render: same structured row rendered uk and en —
      structure identical (the probe's skeleton check as a unit test),
      narrative source flips to `template` off-locale, acknowledgment
      renders in the viewer locale.
- [ ] Unknown catalog key / missing ref → throw (tested).
- [ ] API: stored v2 row served in the other locale returns swapped
      strings with `stored: true` and no LLM call; legacy row served
      as-is (fixture with a hand-written legacy payload).
- [ ] `pnpm eval` — hard checks green, judge input byte-identical shape
      (refs stripped); judge signal within noise.
- [ ] `pnpm report:candidates` twice — coaching-rate unchanged at 23.4%.
- [ ] `pnpm lint && pnpm test` green.

## Fair-play check

Post-match only; a persistence/rendering refactor grants no in-match
information. No live paths touched.

## Data & dependencies

No vendor calls, no schema migration (same jsonb column, versioned
payload). Core: render module + emission sweep across detectors/lessons/
analyze. API: reportStore union, reportService serving, progressService
accessor. Eval: strip before judge; equality assertions.

## Non-goals / future

- Backfill of legacy rows (regenerate covers them).
- `focusProgress` cross-locale render (frozen, revisit on UX signal).
- Period reports; freeze-frame captions (already key-based client-side).
- A third locale (ADR-0011 records the trigger).
