# Context (from DOCs)

10 DOC-classified sources in this ingest. Running notes, keyed by topic, with source attribution. All `locked: false`, default precedence 3 (lowest — yields to ADR/SPEC/PRD on any contradiction).

---

## Topic: Go-to-market & monetization

- source: docs/business/GO-TO-MARKET.md
- Business strategy: market context, ICP, pricing (freemium SaaS, PPP pricing, BYOK tier), channels, unit economics, success metrics.
- The doc self-flags its own staleness inline (as of 2026-08-02 and again 2026-08-11): §7's closed-beta trigger is superseded by the tier-3 pivot (deploy stays parked, report quality before external testers, per ADR-0013/STRATEGY-2026H2); the first recorded external contact is the ADR-0013 "friends-checkpoint" (2–3 rendered reports to Dota-playing friends, no deploy), not the deploy §7 originally assumed. The differentiator that actually shipped is tier-3 positional insight from captured playback (dead-map deaths, measured rotation deaths, space-creation runs, animated episode reconstruction) — things a stats site cannot compute.
- The competitive field moved by 2026-08-11: category filled (LaneMind, GankAI, WebAtlas), Valve's Dota Plus ships post-game damage/healing breakdowns in-client, and «DotaCoach» is taken by a live-assist Overwolf app — driving ADR-0018 (rebrand before beta).
- The maintained quality metric the product steers by (as of the doc's latest note) is the coaching-rate.

## Topic: Strategy — H2 2026 (competitive landscape → direction)

- source: docs/business/STRATEGY-2026H2.md
- Written 2026-08-11 from a full repo/docs audit + `pnpm report:candidates` run + competitor web research. Records three founder decisions in one place: (1) beta does not ship as «DotaCoach» (ADR-0018); (2) deploy stays parked — report quality before external contact; (3) external contact (Phase C) is trigger-gated, not date-gated.
- Two later-added founder principles, verbatim, that outrank any date: (4, 2026-08-15) — "якщо показувати продукт людям, то нехай там буде дуже мало функціоналу/корисності, ніж варіант, коли продукт не буде працювати, а гірше — вводити в оману. Після останнього користувач ніколи не повернеться" (never mislead a user — that costs them permanently, an empty-but-honest product does not). (5, 2026-08-16) — "для утримання користувача потрібно давати користь відразу... але на першому місці якість продукту" (immediate what-to-do value drives retention, but product quality earns the right to it — never reversed).
- Structured as Phases A–D (quality-first, external-contact trigger-gated) — a separate phase vocabulary from the numbered build Phases 0–5 in `docs/ROADMAP.md`; ROADMAP explicitly bridges the two rather than either renaming the other.
- Companion-doc convention stated explicitly: this doc owns the competitive picture and H2 direction; `GO-TO-MARKET.md` owns pricing/ICP/channels; `docs/BACKLOG.md` owns the task queue. One fact, one home.
- ADR-0020 §9 explicitly supersedes this doc's carried framing of the ADR-0019 Phase C gate clause 2 (see decisions.md ADR-0020 note).

## Topic: What the vendors actually return — and what we read (vendor field census)

- source: docs/VENDOR-INVENTORY.md
- Technical census (2026-08-11) of every vendor feed called: Valve datafeed REST (itemdata, herodata, patchnotes, herolist, itemlist), OpenDota REST (`/publicMatches`, `/matches/{id}`, `/parsedMatches`, `POST /request/{matchId}` — the last two explicitly "not called by our code"), and STRATZ GraphQL (schema field counts vs selected fields per type: `MatchPlayerStatsType` 37 fields/12 selected, `MatchPlayerStatsDeathEventType` 19/5, `MatchPlayerStatsKillEventType` 14/14, `MatchType` 56 fields, `MatchPlayerType` 55 fields, `MatchPlayerPlaybackDataType` 25 fields/5 selected).
- Exists because zod schemas at the boundary strip every key they don't name — a discarded field is invisible, so "we do not have X" was indistinguishable from "we never asked for X" until this census. Concrete proof cited: `name_loc` sat unread in the same JSON object parsed for months, one field away from `desc_loc` which IS read, while a spec had declared no verified display-name source existed (corrected same day).
- Sibling of `docs/REPLAY-INVENTORY.md` (censuses the `.dem`) and `docs/EVENT-SOURCES.md` (censuses what is BANKED, i.e. actually stored) — neither of those two was in this ingest's manifest.

## Topic: Architecture

- source: docs/ARCHITECTURE.md
- Web-first, structured so desktop (Tauri) and mobile (React Native) can be added later without rewriting business logic — the portability seam is domain logic living in a framework-agnostic core (`packages/core`), with every client talking to one backend (`apps/api`).
- Stack table (shipped, in production use on `develop`): pnpm workspaces + Turborepo monorepo; TypeScript everywhere; React + Vite web; Fastify + TypeScript API (owns vendor keys/caching/auth); `packages/core` pure TS domain; `packages/dota-client` (STRATZ GraphQL + OpenDota REST, server-side only); Go + `dotabuff/manta` replay parser (`services/replay-parser`, operator-CLI only, outside the workspace — ADR-0019 names it the intended single source behind measured gates); PostgreSQL + Drizzle; Postgres cache (jsonb + benchmark tables), Redis deferred (ADR-0006); recharts + Tailwind v4 (CSS-first config); bearer-token auth, sole issuer Steam OpenID sign-in.
- Documents the fair-play boundary "in architecture terms" and the SEO strategy refinement, plus the monorepo orchestrator choice (Turborepo now, Nx considered later) and its caveats for future mobile/desktop apps.

## Topic: Audit 2026-08 — data, analytics, process (Ukrainian)

- source: docs/AUDIT-2026-08.md
- One-off audit ordered by the founder (2026-08-16), numbers fixed as of that date with `file:line` citations — explicitly states it does not self-update and a reader must re-check the source before quoting a delta. Four questions answered: what the parser can do; how banked replay data is/is not operated on; STRATZ's role; what blocks development; plus a "roadmap without illusions" (§6, phases H0–H3).
- §0 TL;DR: the own Go parser (`services/replay-parser`, manta) extracts 9 streams per `.dem` pass in one read (positions, hero/creep deaths, item purchases/use, full damage log with source ownership, etc.).
- §7 "blocker audit with evidence": names 4 of 5 conditions between "today" and "a user" as founder-time-gated rather than technically blocked, and calls out `pnpm test:e2e` as a fiction (measured 2026-08-16 — no package defines the script, so turbo runs nothing and exits green; CLAUDE.md's own command table now carries this warning verbatim).
- One fact, one home cross-references named explicitly: `REPLAY-INVENTORY.md`, `EVENT-SOURCES.md`, `DATA-VERDICTS.md`, `ANALYSIS-ROUTES.md` hold the details this doc synthesizes — none of those four were part of this ingest's manifest.

## Topic: Backlog (task queue)

- source: docs/BACKLOG.md
- The task queue that survives AI sessions — one home for "what's next"; sessions pick from the top, ROADMAP holds phase-level plan, specs hold contracts. Closed work moved to `docs/BACKLOG-ARCHIVE.md` on 2026-08-11 when this file hit 3,636 lines with 133 of 173 entries already closed.
- "The head" (updated 2026-08-15, largest ingested doc at 2,837 lines) lists the numbered queue a session picks from, one screen. As of the head table read for this ingest: (1) Episode queue (ADR-0020) — SPEC-0068 → SPEC-0069 → composition v2 → progress surface v2 → 2D reconstruction; (2) weekly ops (`playback:capture` + `replay:acquire` ×2, calendar duty); (3) founder quiz queue — EMPTY as of 2026-08-20; (4) deadline probes on-disk `.dem`; (5) SPEC-0067 §C unblock; (6) Room v0 (gates the friends-checkpoint → Phase C clause 3); (7) timing-heroes matchup-card batch; (8) UI/UX track with founder-dictated defect list (2026-08-18); (9) fillers (per-package testTimeout, a vacuous test to retire); (10) deploy — parked 3× knowingly; (11) mechanics lab + ledger (ADR-0021/SPEC-0074); (12) vendor exit (ADR-0023) — both community vendors measured down simultaneously 2026-08-18 (STRATZ 503 at the balancer, OpenDota /health 500), founder directive to exit both, rollback if it doesn't work.
- Explicit formatting hazard recorded in the doc's own conventions: a checkbox entry containing a blank line + a table gets re-indented by +4 spaces on EVERY save by the prettier version in use (measured 2026-08-09) — tables must live at column 0 between entries, never inside a `- [ ]` item.

## Topic: Data verdicts — the measured index

- source: docs/DATA-VERDICTS.md
- Created 2026-08-15 at the founder's explicit request to "operate on data so as to maximally discard illusions about processing this data." One line per MEASURED verdict about a field or stream, with a pointer to the full record — this file indexes, it never carries the only copy of a fact. Four sections: Verified (field measures what its name says), Corpses (the name promised, the measurement refused), Controls that transfer (reusable test controls, not to be rediscovered), Open questions with a clock.
- Maintenance rule stated explicitly: a probe or spec that measures a data claim adds/updates its row in the SAME commit. Distinguished from `docs/ANALYSIS-ROUTES.md` (route-level verdicts — whole directions killed or shipped) — this file is field-level; neither `ANALYSIS-ROUTES.md` nor the underlying supply inventories (`REPLAY-INVENTORY`, `VENDOR-INVENTORY`, `EVENT-SOURCES`) beyond `VENDOR-INVENTORY.md` were part of this ingest's manifest.
- Governs a project-wide rule cited elsewhere (CLAUDE.md, analysis-quality.md): check this index BEFORE proposing anything on a field it already lists.

## Topic: Product — personas, user stories, success criteria

- source: docs/PRODUCT.md
- Created 2026-08-12 at a founder sitting; stories change only by the founder's word, a horizon moves only with a named trigger (same discipline as ROADMAP gates). Reference frame for design/prioritization; does not replace specs — "a story becomes work only through a spec."
- Founder's vision, verbatim (2026-08-11): "Мрію про продукт для комплексної аналітики, а не черговий сервіс із статистикою. Оверлеї — це взагалі табу. Мрію, що після нашого сервісу люди будуть обігрувати чітерів." (a comprehensive-analytics product, not another stats service; overlays are taboo; the aspiration is that users out-play cheaters after using the service).
- Three standing constraints framing every story: fair play (post-match only, no live edge ever, sole exception the own custom-game lobby/M3); decisions over stats (a stat Dotabuff already shows is not a product — every insight carries its mechanism or stays silent, «урок або мовчання»); advice never exceeds its data tier (the insight ladder).
- Three personas: P1 the wedge (frustrated ranked improver, Archon–Divine — matches ADR-0003's grinder-first wedge), P2 the party (2–5 friends, changing composition — matches SPEC-0073 Room v0's team layer), P3 the beginner (three sub-scenarios, explicitly deferred per ADR-0003).
- Horizons used throughout: **зараз** (current work already serves it), **бета**, **післябета**.

## Topic: Roadmap

- source: docs/ROADMAP.md
- Phase-gated plan shipping vertical slices (DB+API+UI end-to-end) rather than horizontal layers, so something is usable at every gate; every gate has unit + integration + e2e tests for user-facing flows. MVP scope: post-match analytics + AI coach report + statistics dashboard + progress tracking + draft trainer, plus extras. Custom games explicitly out of MVP.
- Phases 0 (foundation) through 5 (custom game, purpose rewritten 2026-07-30) plus cross-cutting quality gates. "Where we are" status section (updated 2026-08-15) is the one-screen state answer, explicitly meant to be updated in place rather than accreting new update blocks.
- States two phase vocabularies exist on purpose and names the bridge: the numbered Phases 0–5 here are the BUILD plan (what exists in code); `docs/business/STRATEGY-2026H2.md` §4 runs Phases A–D as the H2 DIRECTION (mechanisms → patch resilience → external contact → retention) that sequences work ACROSS the build phases — neither renames the other.
- Phases 0–1 are built except two named leftovers: the deploy (parked three times, knowingly — principle recorded in STRATEGY-2026H2 header) and the Phase 1 e2e test over the real UI. The tier-3 pivot (2026-07-30, ADR-0013) ran ahead of Phase 1.5, and its wave table (waves 0–13) is fully closed.

## Topic: Workflow (MVP — solo, pre-beta)

- source: docs/WORKFLOW.md
- Deliberately minimal, solo-optimised: single branch `develop` for all MVP work (no PRs/feature branches); `main` reserved for the first tagged beta release. Conventional Commits, commit per logical step. Covers quality gates, spec-first development, cross-session context survival, model-capacity notes (Fable→Sonnet/Opus handoff, added 2026-08-03), and the Claude Design → `packages/ui` pipeline (added 2026-08-04).
- **Status flag from this ingest's ADR read:** `docs/ADR-0024` (2026-08-20, locked, precedence 0) explicitly names this document as the first doc retired under its supersession rule — "docs/WORKFLOW.md is the first: GSD is now the workflow." This file's own text carries no acknowledgment of that (no mention of GSD or `.planning/` anywhere in the source). Downstream consumers should treat this file's branching/commit/session-management content as the operational record as of its own writing, but defer to `.planning/` + ADR-0024 for current planning-entry-point authority. See `INGEST-CONFLICTS.md` (INFO) for the precedence resolution.
