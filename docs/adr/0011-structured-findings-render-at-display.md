# 0011. Structured findings, rendered at display time

- **Status:** accepted 2026-08-02 (in-chat; probe `renderAuditProbe.ts`,
  commit `231df42`)
- **Date:** reserved 2026-07-28, written 2026-08-02
- **Deciders:** Oleksii

## Context

Every user-visible string in a `Report` is rendered at generation time and
frozen into the stored JSONB row. SPEC-0007 therefore left one edge open:
a report generated in one language, viewed in the other, either shows the
wrong language or costs a paid regeneration (a fresh LLM call) — the
founder UX question of 2026-07-20. `DeathPatternShare` is the tidiest
example of the disease: a `text` field holding rendered prose next to the
`count`/`total`/`games` it was rendered from.

**Measured before deciding (2026-08-02, 1381 corpus reports, both
locales, 0 vendor calls):** a stored row is ~2 KB median, 60.9% rendered
text; the report structure is **locale-invariant on all 1381 matches**
(ids, kinds, severities, timestamps, metrics identical across uk/en); the
template pipeline is byte-deterministic on a double compose. Storing the
second locale's strings would cost ~0.7 KB/row.

## Decision

**We will store STRUCTURED findings and render every template string at
display time (option A)** — the founder chose the durable shape over the
cheap patch, knowing the cost (the session recommended option C; the
founder declined it: the string-next-to-its-numbers disease is the thing
to cure, not to feed).

Concretely:

1. Every rendered string a report ships gets a **render ref** — the
   catalog key plus locale-neutral args (composites allowed: joins,
   literals) — produced by the SAME code path that renders it today.
2. Persistence stores the **structured report** (numbers, ids, refs, the
   frozen LLM narrative, the player story); rendered strings are NOT
   persisted for new rows. Old rows are untouched and served as-is —
   versioned payload, no backfill.
3. Serving renders the structured row through the CURRENT catalogs in the
   requested locale. The LLM narrative is the deliberate exception: it is
   prose, not a template — same-locale views serve it frozen; cross-locale
   views serve the viewer-locale TEMPLATE narrative, honestly labeled
   `narrativeSource: "template"` (founder decision D2, same sitting).
4. **The safety invariant that makes the refactor honest:**
   `render(structure, generationLocale)` must be BYTE-IDENTICAL to
   today's rendered report — asserted over the full corpus and the golden
   set before the persistence switch, and kept as a unit-level gate after.

## Alternatives considered

- **Option C — render both locales at generation, store both** (the
  session's recommendation): ~0.7 KB/row, no migration, no catalog-drift
  semantics, kills the UX edge for the two shipped locales. Declined by
  the founder: it stores MORE rendered text to work around the disease
  the reservation named, and a third locale would never render
  retroactively.
- **Option E — params dual-write** (refs stored NEXT to rendered strings,
  re-render only cross-locale): half of A's benefit for most of A's call-
  site work, plus two sources of truth per string. Declined: if the refs
  must exist and be correct anyway, the strings next to them are dead
  weight.
- **Option B — re-run the analyzer at display time** from stored inputs:
  rejected outright — detector code changes between generation and
  display would silently change served FINDINGS (numbers, not wording),
  and referenced inputs (playback rows) can lawfully disappear (GDPR).

## Consequences

- Positive: the wrong-language edge disappears for every NEW report with
  zero display-time LLM cost; any future locale renders old structured
  rows retroactively; stored rows shrink (~60% of bytes were rendered
  text); the text-next-to-numbers disease is cured at the root.
- Negative / trade-offs, accepted knowingly:
  - **Catalog drift-on-deploy**: re-rendering an old structured row with
    a NEWER catalog changes the WORDING the user sees. SPEC-0006's «what
    the user saw» narrows to «the numbers, ids and the LLM prose you
    saw» — wording becomes catalog-current. The gate protecting substance
    is the byte-equality invariant at ship time plus the structured row
    itself (numbers can never drift — they are stored, not re-derived).
  - The blast radius is the report pipeline: detectors' string assembly,
    lessons modules, analyze fallbacks, the persistence payload,
    `reportService` serving, and the eval harness's expectations about
    report shape. `groundedness.ts` stays on rendered text — gating
    happens at GENERATION on the same strings the refs reproduce.
  - Old rows keep today's behaviour (regenerate is their path).
- Follow-ups: SPEC-0031 carries the contract; `focusProgress` stays
  frozen in generation locale in v1 (it is cross-match state, not a
  template of this report — revisit if the toggle makes it look broken);
  period reports are out of scope (composed fresh per request already).
