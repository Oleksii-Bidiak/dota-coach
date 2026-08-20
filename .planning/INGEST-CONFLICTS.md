## Conflict Detection Report

Ingest: 49 docs (24 ADR, 15 SPEC, 10 DOC, 0 PRD), all manifest-declared (`manifest_override: true`, `confidence: high`) — no heuristic classification uncertainty in this set. Mode: `new`. Precedence: `ADR(0) > SPEC(1) > PRD(2, absent) > DOC(3)`, no per-doc overrides present.

### BLOCKERS (0)

None found.

- No two `locked: true` ADRs contradict on the same scope. All 24 ADRs in this ingest are `locked: true`/Accepted; several explicitly extend or supersede earlier ADRs (see INFO below), and every such relationship is self-declared in the superseding ADR's own text — none are silent or contested.
- No `UNKNOWN`/low-confidence classifications exist in this set (all 49 are manifest-declared, `confidence: high`).
- Cross-reference cycle detection (DFS, three-color marking) was run over the full 49-doc `cross_refs` graph and found 19 cycles, all 2–4 node mutual "Related:" citations (e.g. `ADR-0006 ↔ ADR-0005`, `ROADMAP.md ↔ STRATEGY-2026H2.md ↔ GO-TO-MARKET.md`, `SPEC-0068 ↔ ADR-0020 ↔ SPEC-0069 ↔ DATA-VERDICTS.md`). These are judged NOT to be synthesis-hazard cycles: extraction in this run reads each source document's own text independently — no doc's decision/constraint/context entry is derived FROM another doc's extracted entry — so a citation cycle cannot propagate a synthesis loop the way a derivation cycle would. This is a judgment call, made transparent here rather than silently skipping cycle detection per the anti-pattern rule; full synthesis proceeded on all 49 docs. If a future ingest wants "Related:" links to be treated as strict derivation edges, that must be a explicit convention change to the classifier, not a default.

### WARNINGS (0)

None found.

- No PRD-classified documents exist in this ingest (see `requirements.md`), so the "competing acceptance criteria across PRDs" check has nothing to compare.
- No two SPECs stake out live, currently-contradictory acceptance criteria for the same scope. Where SPECs supersede or amend each other's contracts (e.g. SPEC-0073 records "a deliberate contract change" to SPEC-0046's damage view; SPEC-0078 reuses SPEC-0076's rule-set verbatim), the later SPEC names the change explicitly in its own text rather than silently contradicting — this is sequential feature evolution within a single-author decision log, not an unresolved ambiguity requiring a user pick.

### INFO (8)

[INFO] ADR-0024 (locked) names docs/WORKFLOW.md (DOC) as superseded/retired
Note: ADR-0024 ("`.planning/` is the entry point; `docs/` keeps the record", 2026-08-20, locked) states explicitly: "Documents genuinely superseded are retired on purpose, one at a time... `docs/WORKFLOW.md` is the first: GSD is now the workflow." `docs/WORKFLOW.md` (classified DOC, precedence 3) carries no acknowledgment of this in its own text — no mention of GSD, `.planning/`, or supersession anywhere in the source. Precedence rules resolve this automatically (ADR precedence 0 > DOC precedence 3): `context.md`'s WORKFLOW.md entry is flagged accordingly. Downstream (`gsd-roadmapper`) should not treat `docs/WORKFLOW.md` as the current workflow authority.

[INFO] ADR-0020 supersedes one Phase-C gate clause carried in STRATEGY-2026H2.md
Note: ADR-0020 §9 states "Phase C gate clause 2 is rewritten (supersedes that clause of ADR-0019's gate framing as carried in `STRATEGY-2026H2.md`)": `~~"≥1 feeding source is NEW and item-based"~~` → `"≥1 NEW teaching source of the EPISODE class..."`. This is a self-declared, explicit rewrite by a later locked ADR of a clause's framing as it appeared in a lower-precedence DOC (`STRATEGY-2026H2.md`, precedence 3) — clauses 1 and 3 of the same gate are unchanged. Auto-resolved: ADR-0020's wording wins; `STRATEGY-2026H2.md`'s carried text is stale on this one clause.

[INFO] ADR-0021 extends ADR-0015 — explicitly not a supersession
Note: ADR-0021 ("Mechanics verification industrialised") states in its own header: "Extends: ADR-0015... Nothing in 0015 is superseded; this ADR adds the machinery its addendum planned and two source classes it did not have." Logged here only to make explicit that this pair is NOT a LOCKED-vs-LOCKED contradiction and required no resolution — both ADRs' decisions stand together in `decisions.md`.

[INFO] ADR-0016 answers a trigger opened by ADR-0013 — explicitly not a supersession
Note: ADR-0016 ("The Go/manta parser is viable") states: "Supersedes nothing. Answers the trigger opened in ADR-0013 §8." ADR-0013's "do not build the parser now" holds; only the (pre-written) trigger for building it fires. Logged for transparency; no conflict to resolve.

[INFO] ADR-0019 sets a gate-based retirement framework over ADR-0012/ADR-0013's vendor-sourcing decisions
Note: Per this ingest's orchestrator notes, ADR-0019 ("Our own parser becomes the single source of truth — behind measured gates") is understood to supersede parts of ADR-0012 (OpenDota rejected as tier-2 source) and ADR-0013 (STRATZ-playback dual track) on data-sourcing direction. On direct text comparison, ADR-0019 does not contradict either: it states "Nothing is switched off in this ADR" and requires each vendor retirement to be measured gate-by-gate before it happens — consistent with, not contrary to, ADR-0012's already-narrow OpenDota role and ADR-0013's own "trigger, not date" framing. Recorded as INFO/auto-resolved per the orchestrator's instruction; no live contradiction found in the source text itself.

[INFO] ADR-0023 stages a conditional, prerequisite-gated future exit relative to ADR-0006/0012/0013/0016/0017
Note: ADR-0023 ("Exit from community vendors — staged, Valve-first, rollback per stage") lays out five stages (A–E) that, if fully enacted, would partially reverse data-sourcing decisions in ADR-0006 (Postgres cache reads), ADR-0012 (OpenDota's narrow role), ADR-0013 (weekly playback capture cadence — Stage E), ADR-0016 (parser durable path) and ADR-0017 (own-corpus benchmarks, which Stage D explicitly builds on rather than contradicts). Only Stage A is unconditional and shipped with this ADR (SPEC-0076); Stages B–E are each behind a named prerequisite (credentials, a founder decision) and a named rollback. Stage E is explicitly gated: "must never happen as a side effect... it is a conscious acceptance of a permanent loss, or it does not happen" — i.e. it directly contradicts ADR-0013's "capture is a standing operator CLI, run weekly" ONLY if and when enacted, which as of this ingest it has not been. Not a live BLOCKER; flagged so a future ingest re-checks whether Stage E has since fired.

[INFO] Cross-reference cycles judged benign (see BLOCKERS section above for full reasoning)
Note: 19 citation cycles found in the 49-doc `cross_refs` graph, all mutual "Related:"-style citations typical of a mature, cross-linked ADR/SPEC/DOC corpus (e.g. an ADR citing the SPEC it mandated, which cites the ADR back). None represent circular content derivation. Full list available on request; representative examples: `ADR-0005 ↔ ADR-0006`, `ADR-0013 ↔ ADR-0033(SPEC) ↔ ADR-0016`, `ADR-0022 ↔ SPEC-0073`, `ADR-0023 ↔ AUDIT-2026-08.md ↔ SPEC-0076`.

[INFO] Zero requirements extracted — no PRD-classified documents in this ingest
Note: All 49 classifications are ADR/SPEC/DOC; none are PRD. `requirements.md` documents this absence explicitly rather than fabricating requirement entries from SPEC or DOC content, per the extraction discipline (mark absent, never guess). Product-facing behaviour is instead carried by `docs/PRODUCT.md` (→ `context.md`) and `docs/specs/*` (→ `constraints.md`).
