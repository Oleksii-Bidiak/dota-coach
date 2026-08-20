# Decisions (from ADRs)

All 24 ADRs in this ingest are `Status: accepted` and `locked: true` (per classification and confirmed against each source's own Status line). ADRs are append-only in this repo (`docs/adr/`); a later ADR changes an earlier one only by an explicit superseding ADR, never by silent edit. Explicit supersession/extension relationships found among this set are called out per entry below and summarized in `INGEST-CONFLICTS.md` (INFO bucket) — none of them are unresolved contradictions between two live locked decisions.

---

## ADR-0001: Record architecture decisions

- source: docs/adr/0001-record-architecture-decisions.md
- status: locked (Accepted, 2026-06-27)
- decision: Keep Architecture Decision Records as numbered Markdown files in `docs/adr/`, using `docs/adr/TEMPLATE.md`. ADRs are the decision layer of "documentation is the single source of truth." ADRs are append-only — to change a decision, add a superseding ADR.
- scope: ADRs, architecture decisions, documentation, docs/adr/, decision records

## ADR-0002: LLM provider abstraction (dev: local/free, prod: API + BYOK)

- source: docs/adr/0002-llm-provider-abstraction.md
- status: locked (Accepted, 2026-06-27)
- decision: Define an `LlmCoach` port in `packages/core` (interface only, no provider imports). Adapters: `LocalAdapter` (Ollama/LM Studio — default for dev & testing, free/offline/unlimited); `AnthropicAdapter` (production, via API key under Commercial Terms; the Max plan's Agent SDK credit may back sanctioned dev/test against real models); `ByokAdapter` (user brings their own key — their usage, their cost).
- scope: LlmCoach port, LocalAdapter, AnthropicAdapter, ByokAdapter, packages/core, Ollama, LM Studio, Qwen3.5-9B, Agent SDK credit, Claude API

## ADR-0003: Launch wedge: grinder-first

- source: docs/adr/0003-launch-wedge-grinder-first.md
- status: locked (Accepted, 2026-06-27)
- decision: Launch grinder-first — the paying wedge is the frustrated ranked improver (~Archon–Divine). New-player/onboarding UX is deferred to a later free, SEO-driven top-of-funnel module, not built for MVP. The content/data model is curriculum-aware from day one (domain concepts tagged with a skill level) so a future beginner persona reuses the same engine rather than requiring a second product.
- scope: product launch strategy, grinder persona, ranked improvers, curriculum modeling, go-to-market, content reusability

## ADR-0004: What counts as valid coaching advice (grounding) + how we measure quality

- source: docs/adr/0004-valid-advice-grounding-and-eval.md
- status: locked (Accepted, 2026-06-27)
- decision: Validity is layered, strongest → weakest source of truth: L0 factual consistency (hard floor, no contradiction of match data); L1 empirical bracket-relative grounding (primary truth — advice targets a measurable deviation from the win-correlated/higher-bracket distribution); L2 domain heuristics (the "why," patch-versioned, guidance not law); L3 prioritisation/causal relevance (address the biggest lever, not a random true fact); L4 actionability (specific, measurable, one focus). The LLM writes narrative; it does not author findings — findings are computed, not opined (structural guarantee, unchanged by ADR-0020).
- scope: coaching advice, grounding, validity layers, LLM, deterministic analysis, heuristics knowledge base, evaluation, golden set, benchmark

## ADR-0005: Benchmark sourcing + analysis-method stack

- source: docs/adr/0005-benchmark-sourcing-and-analysis-stack.md
- status: locked (Accepted, 2026-06-27)
- decision: Three distinct data needs, three strategies. (A) User's own match data — fetch on demand, zero cold-start. (B) Benchmarks (L1 truth) — reuse STRATZ/OpenDota bracket-specific aggregates first; build an own aggregation pipeline only where vendor aggregates fall short, sampled representatively by bracket (thousands of matches across roles/heroes, never a handful of top players — a few Immortals measures "what Immortals do," the wrong yardstick for an Archon). (C) Golden set (eval, ADR-0004) — top players/coaches as expert annotators, not as a statistical population.
- scope: benchmarks, STRATZ, OpenDota, bracket-relative, gradient boosting, XGBoost, LLM, golden set, draft optimization, role filtering

## ADR-0006: MVP caching in Postgres; defer Redis

- source: docs/adr/0006-mvp-cache-postgres-defer-redis.md
- status: locked (Accepted, 2026-07-04)
- decision: Cache in PostgreSQL for the MVP — no Redis. Raw vendor responses stored as `jsonb` alongside normalized match rows (finished-match data is immutable, fetched once, kept forever). Benchmark aggregates stored in a `benchmarks` table keyed by `(patch, bracket, role, hero, metric)` with a `fetched_at` timestamp; staleness checked in SQL. Cache access goes through repository modules in `apps/api` so swapping the backing store later is local, not a ripple. Trigger to introduce Redis: measured latency/throughput pressure on hot paths, short-TTL "live-ish" data, or a multi-instance API where an in-DB cache becomes a bottleneck.
- scope: PostgreSQL, MVP caching, vendor responses, benchmarks, caching strategy

## ADR-0007: Hard daily vendor-call budget; sequential bulk fetch

- source: docs/adr/0007-vendor-call-budget.md
- status: locked (Accepted, 2026-07-04)
- decision: Every outgoing vendor call from `apps/api` first consumes from a hard daily budget (`apps/api/src/budget/callBudget.ts`): counter per `(vendor, UTC day)` in Postgres (`vendor_call_counters`, atomic upsert-increment, in-memory fallback for DB-less dev); cap via env (`STRATZ_DAILY_CALL_BUDGET`, default 8000 of the 10000/day plan); a call past the cap is refused (`BudgetExhaustedError` → HTTP 429 `QUOTA_BUDGET`), never silently made; retries count too. Bulk fetch loops are strictly sequential — no burst parallelism against a shared free API. Future vendors must wire through the same budget with their own vendor key.
- scope: vendor call budgeting, STRATZ, OpenDota, daily quota, sequential fetch

## ADR-0008: Launch-first: show gate narrowed to per-insight quality

- source: docs/adr/0008-launch-first-narrowed-show-gate.md
- status: locked (Accepted, 2026-07-12)
- decision: Gate per insight, not per showing. «Урок або мовчання» stays machine-enforced on every report (`validateReportLessonGate` + eval hard-fails), unchanged. The first external showing (closed beta, 5–10 testers) is unblocked when all of: (1) SPEC-0003 validation active on every generated report; (2) `pnpm eval` green on the current frozen set (target ≥10 cases before beta); (3) SPEC-0003 + SPEC-0005 (§1 death attribution, §3 higher-bracket comparison) + SPEC-0006 (progress tracking) shipped; (4) app deployed with minimal instrumentation (activation, return-within-48h, focus set/held) and a feedback channel. Implementation order: 0003 → deathEvents verify → 0005 (§1, §3) → 0006 → deploy → closed beta.
- scope: closed beta, quality gate, per-insight validation, golden set, tester recruiting, deployment, SPEC-0003, SPEC-0005, SPEC-0006

## ADR-0009: Identity and privilege model

- source: docs/adr/0009-identity-and-privilege-model.md
- status: locked (Accepted, 2026-07-28)
- decision: (1) A session proves a claim, not an identity — until Steam OpenID lands, a bearer token means "someone asserted this steam32," nothing more. (2) Irreversible actions require a verified identity actually checked; until that exists such actions are operator-only, run from the CLI, never from an endpoint. (3) Operator privilege comes from a server-held secret, never a session — a `sessionAccountId === FOUNDER_STEAM32` gate is defeated by one curl; the operator secret lives in env and is compared server-side. (4) Read paths keep today's model — the fix is Steam OpenID, not an interim read gate bolted alongside it.
- scope: sessions, identity verification, privilege model, operator authentication, bearer tokens, account deletion, Steam OpenID

## ADR-0010: Verification belongs to the token, not the account

- source: docs/adr/0010-verification-belongs-to-the-token.md
- status: locked (Accepted, 2026-07-28)
- decision: Verification is a property of the token. `sessions.verified_at` records when Steam asserted ownership for that token; null means nobody did. (1) A token is never upgraded in place — the Steam return handler always INSERTs a new row (an upgrade path would be account takeover). (2) Verification is not a property of the account — an `accounts.verified` flag would retroactively bless every token an attacker minted by typing that id. (3) It carries a time, not a boolean — a timestamp answers "recently enough to authorise destruction" (destructive routes require verification no older than 15 minutes).
- scope: verification, bearer tokens, sessions, Steam authentication, account security, token lifecycle, destructive operations

## ADR-0011: Structured findings, rendered at display time

- source: docs/adr/0011-structured-findings-render-at-display.md
- status: locked (Accepted, 2026-08-02)
- decision: Store STRUCTURED findings and render every template string at display time (the durable shape, chosen deliberately over the cheaper string-persisting alternative). Every rendered string gets a render ref (catalog key + locale-neutral args). Persistence stores the structured report (numbers, ids, refs, the frozen LLM narrative, the player story); rendered strings are not persisted for new rows — old rows are served as-is (versioned payload, no backfill). Serving renders the structured row through current catalogs in the requested locale. The LLM narrative is the deliberate exception (prose, not a template): same-locale views serve it frozen; cross-locale views serve the viewer-locale template narrative, honestly labeled.
- scope: structured findings, template rendering, locale support, report persistence, JSONB storage

## ADR-0012: OpenDota is not our tier-2 source; the call budget becomes per-vendor

- source: docs/adr/0012-opendota-is-not-our-tier-2-source.md
- status: locked (Accepted, 2026-07-28)
- decision: Will not build OpenDota as a tier-2 data source — SPEC-0015 (the source) and SPEC-0023 (its detectors) are withdrawn, unwritten. OpenDota stays for exactly one job: match-id discovery (`/publicMatches`, the only feed that spreads across rank bands) — a corpus-ingest dependency, deliberately not wired into `ReportDeps`. The call budget becomes per-vendor (OpenDota free tier 3000/day vs the STRATZ cap of 8000 — the shared scalar was a live defect, not a tidy simplification). Tier-2 comes from what is already cached, spec'd separately, and from a deeper STRATZ query.
- scope: OpenDota, STRATZ, tier-2 data, call budget, vendor budget, parsed-match

## ADR-0013: Tier-3 data without a replay parser

- source: docs/adr/0013-replay-acquisition-reconnaissance.md
- status: locked (Accepted, 2026-07-30)
- decision: Dual track to tier-3 data, both taken in order. (1) STRATZ `playbackData`, captured while fresh, is the tier-3 bridge, feeding detectors now with zero new runtime; the Go/manta parser (`services/replay-parser`) is the durable path, activated by a written trigger, not by date ("do not build the parser now" holds; only its trigger is now written down). (2) Capture is a standing operator CLI run weekly (`pnpm playback:capture`, SPEC-0026): sequential, budgeted, resumable, never an endpoint; report-time auto-capture is explicitly deferred (revisit at deploy/first external users) — a missed fortnight is recoverable, a missed quarter is not. (3) Specific streams captured per the `eval/capturePlayback.ts` selection: positions, csEvents, buyBackEvents, runeEvents, purchaseEvents.
- scope: STRATZ playback, replay acquisition, tier-3 data, manta parser, playback capture, replay retention, operator CLI, corpus measurement

## ADR-0014: Benchmarks cannot be patch-scoped, so we date them instead

- source: docs/adr/0014-benchmarks-cannot-be-patch-scoped.md
- status: locked (Accepted, 2026-07-29)
- decision: Will not build a patch dimension on benchmarks — they stay what STRATZ makes them: a rolling recent-games aggregate with no patch boundary, refreshed on the existing 7-day staleness window (ADR-0006). Will date every benchmark instead: a benchmark row's `fetched_at`, read against `GameVersionType.asOfDateTime`, is enough to say "this comparison was measured N days after the patch landed." The surviving half of SPEC-0020 (patch-aware content) costs zero vendor calls and is respecified separately.
- scope: benchmarks, patch versioning, temporal comparison, STRATZ API, game versioning

## ADR-0015: Mechanic knowledge has three tiers, and content records a predicate rather than a date

- source: docs/adr/0015-mechanic-knowledge-tiers-and-predicates.md
- status: locked (Accepted, 2026-07-30)
- decision: (1) Mechanic knowledge is classified into three tiers, and every authored claim names its tier: M1 declared (stated in the feed — verifiable with no human); M2 derived (not stated, but implied by feed data under a written rule); M3 emergent (engine/unit-AI behaviour with no data representation — aggro, re-acquisition timing, animation cancels; demo lobby only; highest coaching value, decay is invisible). (2) Content records a predicate, not a date — `{abilityId, field}` — because a date cannot detect a deletion (you cannot notice the absence of a rule by watching the rule). (3) Presence in the feed is not evidence a mechanic is live — a snapshot diff never shows a deletion, since dead data stops changing.
- scope: mechanic knowledge, M1/M2/M3 tiers, content verification, patch tracking, custom game, demo lobbies
- note: Extended (not superseded) by ADR-0021 — see INGEST-CONFLICTS.md INFO bucket.

## ADR-0016: The Go/manta parser is viable — and replays are the perishable half, not playback

- source: docs/adr/0016-go-manta-parser-is-viable.md
- status: locked (Accepted, 2026-08-04)
- decision: The Go/manta parser is viable; adopted as the durable tier-3 path (the production service is a later spec's subject, not built here). Four measured facts carry the decision: (1) acquisition works only actively — `POST /api/request/{id}` → `GET /api/matches/{id}` is the one working route, salts minted on demand; (2) the retention window is the binding constraint — measured HTTP 200 at 1 and 14 days, 502 at 57 days, so `.dem` files live >14 and <57 days, while STRATZ playback lives ~60; (3) fidelity is a match once two constants are measured — pooled P50 0.81 / P95 1.20 grid units (a 15× margin under the 18-unit rule), Pearson r 0.9998; (4) region agreement measured 95.567% against a ≥99% rule, explained by interior agreement 99.904% vs border-second flips. Explicitly: "Supersedes nothing. Answers the trigger opened in ADR-0013 §8."
- scope: Go/manta parser, replay acquisition, tier-3 parsing, retention window, region agreement, parser fidelity, OpenDota, STRATZ playback
- note: Fulfills a pre-written trigger in ADR-0013, does not contradict it — see INGEST-CONFLICTS.md INFO bucket.

## ADR-0017: Our own corpus becomes a second benchmark source, alongside STRATZ

- source: docs/adr/0017-our-own-corpus-is-a-benchmark-source.md
- status: locked (Accepted, 2026-08-06)
- decision: Treat the own parsed corpus as a benchmark source for metrics no vendor produces, keyed by bracket pair, held to the same standards as a vendor aggregate. (1) Applies only where no vendor aggregate exists — anywhere STRATZ has the number, STRATZ stays the source. (2) Every derived benchmark ships its sample size and is refused below a stated minimum. (3) Generated, never hand-written — a script recomputes it from the corpus, marked as generated. (4) Absolute thresholds stay in code as a named fallback ("category 3 in disguise" per the patch-resilience rule), not a neutral default. (5) Carries the same dating problem as the vendor's (ADR-0014) — a regenerated table states when it was built.
- scope: corpus, benchmark source, STRATZ, duel, bracket pairs, parser, laning metrics, lane-cs-diff

## ADR-0018: The beta does not ship under the name «DotaCoach»

- source: docs/adr/0018-rebrand-before-beta.md
- status: locked (Accepted, 2026-08-11)
- decision: Will not take the product to external users under the name «DotaCoach». Choosing the new name is a founder-queue step (candidates + domain check) that must complete before Phase C external contact — the ADR-0013 friends-checkpoint may run under the working name (2–3 reports handed to friends, no public trace), the deploy and closed beta may not. The repo, package names, and internal docs keep the working name for now — renaming them later is mechanical and carries none of the public-trace cost.
- scope: brand naming, beta release, rebranding, fair-play invariant

## ADR-0019: Our own parser becomes the single source of truth — behind measured gates

- source: docs/adr/0019-our-parser-as-the-single-source.md
- status: locked (Accepted, 2026-08-11)
- decision: Treat the own parser as the intended single source of truth; retire each vendor dependency only when the gate below it has been measured, never when the field merely exists. Nothing is switched off by this ADR itself — it records the direction, the gate list, and the measurements that open each gate; each opened gate is a separate, smaller citable decision. A replacement must be measured against the thing it replaces, on matches where both are held, before the older source stops being collected. Where a vendor is free, zero-risk and non-overlapping, keeping it is redundancy, not a crutch. Gate 1 (reach) blocks everything else.
- scope: parser, replay data, vendor dependencies, STRATZ, OpenDota, reach, rank, playback capture, gate system, m_iRankTier
- note: Sets a gate-based retirement framework over the data-sourcing decisions in ADR-0012/ADR-0013 — see INGEST-CONFLICTS.md INFO bucket; not a contradiction of either.

## ADR-0020: Episodes are the report's center; the match verdict is their synthesis

- source: docs/adr/0020-episodes-are-the-reports-center.md
- status: locked (Accepted, 2026-08-15)
- decision: (1) The episode is the report's atom — v1 episodes are deaths; 2–4 analysed episodes with timestamps per report; existing detectors become fact suppliers for episodes, not standalone cards. (2) The match verdict is synthesized FROM the episodes plus match context, not computed by a separate detector. (3) Bracket comparison is demoted to one metric among several, never primary evidence — the match's own context and the player's own numbers are primary; phase boundaries are computed from THIS match, never a global minute constant (preserves ADR-0014 patch resilience). (4) A knowledge base of hero/phase rules is a teaching source (its own `LessonSource` member) — mechanics facts come from the Valve datafeed and M3 demo lobby, behavioral rules are validated against the Immortal etalon corpus. (5) The honesty boundary is unchanged — a counterfactual renders only when factors are measured AND a validated rule matched, otherwise facts + a question (ADR-0004 unchanged). (9) Phase C gate clause 2 is rewritten, superseding that clause's framing as carried in `STRATEGY-2026H2.md` (attributed to ADR-0019); clauses 1 and 3 unchanged.
- scope: episodes, match verdict, report structure, knowledge base, teaching sources, 2D reconstruction, Phase C gate
- note: Explicitly supersedes one gate-framing clause carried in STRATEGY-2026H2.md — see INGEST-CONFLICTS.md INFO bucket.

## ADR-0021: Mechanics verification industrialised: the scripted lab, replay measurement, and the verification ledger

- source: docs/adr/0021-mechanics-verification-industrialised.md
- status: locked (Accepted, 2026-08-16)
- decision: (1) The M3 verifier is the scripted custom-game lab — each `docs/protocols/` protocol becomes a scripted, re-runnable scenario in a custom game (Workshop Tools, Lua); `ContentProvenance` gains class `scripted-lab`. (2) Replay measurement is a source class for M3 NUANCES — distributions, never rules; class `replay-measured`, observational epistemics, re-measures itself every patch (patch-resilient by construction), can bound/refute/quantify but never establish a rule; passes the house verification protocol (pre-registered bar, kill rule, control) like any data-derived claim. (3) Verification state is a LEDGER, not folklore — every M2/M3 claim gets a registry row (tier, provenance class, status, the observable it depends on, last verified patch); status `unverifiable-by-lab` is a first-class terminal state; visible in the operator console with coverage counts and the awaiting queue.
- scope: M3 mechanics verification, scripted custom game, replay measurement, verification ledger, demo-lobby protocols, Workshop scripting, patch validation
- note: Extends ADR-0015 explicitly — "Nothing in 0015 is superseded." See INGEST-CONFLICTS.md INFO bucket.

## ADR-0022: Unguessable-token capability access as a third privilege class

- source: docs/adr/0022-token-capability-access-class.md
- status: locked (Accepted, 2026-08-18)
- decision: Admit a third privilege class — possession of an unguessable capability token (256 bits of `randomBytes` as base64url, the same mint as session tokens), granted only by a room's creator handing the link over. Deliberately weaker than authentication (anyone holding the link is in) and deliberately stronger than public (the token cannot be found or enumerated, only given). What it opens is read-only and post-match by construction: the room's team layer, the personal reports their owners attached (T2 opt-in), and the match-wide damage view (SPEC-0046's recorded supersession). A token is a live credential, treated like one everywhere a session token already is: never logged, never exported (GDPR export lists the rooms without their tokens), revocable (the stamp 404s the link), validated by shape at every boundary.
- scope: capability tokens, privilege classes, API authentication, guest access, read-only rooms, GDPR compliance, fair-play boundary

## ADR-0023: Exit from community vendors (STRATZ, OpenDota) — staged, Valve-first, rollback per stage

- source: docs/adr/0023-community-vendor-exit.md
- status: locked (Accepted, 2026-08-18)
- decision: Exit STRATZ and OpenDota in stages, behind the existing ports, so rollback is a wiring change per stage, never archaeology. The STRATZ adapter is not deleted until the last consumer of its role is replaced or its loss is explicitly accepted. Stage A: request path survives vendor-down (matches list falls back to `player_match_summaries`), shipped with this ADR, no named loss. Stage B: discovery moves primary to the official Valve Web API, STRATZ list query retired; named loss = T2 depth for new matches beyond parser reach. Stage C: replay-acquisition salts move from OpenDota `POST /request` to the GC route; named loss = `publicMatches` rank-band sampling has no replacement. Stage D: benchmarks recomputed from the own corpus (ADR-0017 pattern); named loss = bracket-comparison specificity where the corpus is thin. Stage E: weekly playback capture stops; named loss = permanent tier-3 coverage of the refused CDN clusters — "must never happen as a side effect... it is a conscious acceptance of a permanent loss, or it does not happen." Order: A unconditional; B and C parallel once credentials exist; D and E are decisions with numbers in front of them, not defaults.
- scope: STRATZ, OpenDota, Valve Web API, vendor risk, match history, replay acquisition, benchmarks, staged migration
- note: Stages a conditional, prerequisite-gated future partial reversal of ADR-0006/0012/0013/0016/0017 data-sourcing decisions; none of stages B–E have been enacted as of this ADR. See INGEST-CONFLICTS.md INFO bucket.

## ADR-0024: `.planning/` is the entry point; `docs/` keeps the record

- source: docs/adr/0024-planning-is-the-entry-point.md
- status: locked (Accepted, 2026-08-20)
- decision: Make `.planning/` the source of truth by AUTHORITY, not by location. (1) `.planning/` is the entry point — a session starts at `.planning/PROJECT.md`, `ROADMAP.md`, `STATE.md`, `.planning/codebase/`; what is not reachable from there is not part of the current plan. (2) `docs/` remains the record — `docs/adr/` stays the append-only decision log, `docs/specs/` stays the per-feature contract archive, ledgers stay history. (3) Knowledge that must influence planning is cited FROM `.planning/`, never merely stored near it — an uncited knowledge document is not authoritative regardless of which directory holds it. (4) Documents genuinely superseded are retired on purpose, one at a time, each with a line saying what replaced it; `docs/WORKFLOW.md` is named as the first ("GSD is now the workflow"). (5) Nothing in `docs/specs/` or `docs/adr/` is rewritten to accommodate this.
- scope: .planning/ directory, docs/ directory, GSD planning system, documentation structure, entry point authority, citation-driven knowledge, append-only decision log
- note: Explicitly names `docs/WORKFLOW.md` (DOC, precedence 3, ingested in this set) as superseded/retired. `docs/WORKFLOW.md`'s own text carries no acknowledgment of this. See INGEST-CONFLICTS.md INFO bucket.
