# Requirements (from PRDs)

**No documents in this ingest were classified as PRD.** All 49 classification files in `CLASSIFICATIONS_DIR` are typed `ADR` (24), `SPEC` (15), or `DOC` (10) — zero `PRD` entries.

Per the synthesizer's type taxonomy, requirements with acceptance criteria are extracted only from PRD-classified sources. This project expresses product-facing behaviour instead through:

- `docs/PRODUCT.md` — personas, user stories, success criteria (classified `DOC`; see `INTEL_DIR/context.md`, topic "Product — personas, user stories, success criteria").
- `docs/specs/*` — per-feature behaviour + acceptance criteria (classified `SPEC`; see `INTEL_DIR/constraints.md`).

This is marked absent rather than fabricated, per the extraction discipline. If PRD-style requirement documents exist elsewhere in the repo and were not included in the manifest for this ingest, re-run `/gsd:ingest-docs` with them added to produce populated requirements here.
