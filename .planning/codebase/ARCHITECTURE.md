<!-- refreshed: 2026-08-20 -->

# Architecture

**Analysis Date:** 2026-08-20

## System Overview

```text
┌──────────────────────────────────────────────────────────────────┐
│                        Web Client (React)                         │
│            apps/web — React + Vite SPA + Tailwind CSS             │
│  Surfaces: Matches, Progress, Subscription | Pages: Match, Room   │
└────────────────────────┬─────────────────────────────────────────┘
                         │ HTTP (JSON/REST)
                         ▼
┌──────────────────────────────────────────────────────────────────┐
│                    Fastify API Server                             │
│            apps/api — Business logic, auth, vendor access         │
│  Routes: Reports, Period Reports, Player, Match Room, Admin       │
│  Stores: Sessions, Rooms, Reports, Playback, Events, Focuses      │
└────────────────────────┬─────────────────────────────────────────┘
                         │
        ┌────────────────┼────────────────┐
        ▼                ▼                ▼
   ┌─────────┐    ┌──────────┐    ┌──────────────┐
   │   Core  │    │ Dota-    │    │ PostgreSQL   │
   │ Domain  │    │ Client   │    │ Database     │
   │ Logic   │    │ (STRATZ, │    │ (Cache, App  │
   │         │    │ OpenDota)│    │ State)       │
   └────┬────┘    └────┬─────┘    └──────┬───────┘
        │              │                  │
        │              ▼                  │
        │         ┌────────────┐         │
        │         │  Vendor    │         │
        └────────▶│   APIs     │         │
                  └────────────┘         │
                  (STRATZ, OpenDota)     │
                                         │
        ┌────────────────────────────────┘
        │
        ▼ (weekly CLI)
┌──────────────────────────────────────────────────────────────────┐
│  Operator Services (CLI-only)                                     │
│  - corpus:ingest — fetch match data                               │
│  - playback:capture — STRATZ playback positions                   │
│  - replay:acquire — download + parse .dem files (Go parser)       │
└──────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

| Component         | Responsibility                                                       | File                                     |
| ----------------- | -------------------------------------------------------------------- | ---------------------------------------- |
| **Web App**       | React SPA, navigation, UI state, session management                  | `apps/web/src/App.tsx`, `Shell.tsx`      |
| **API Server**    | Request routing, authentication, error handling, vendor coordination | `apps/api/src/app.ts`, `server.ts`       |
| **Domain Core**   | Analysis logic, report generation, benchmarks, domain types          | `packages/core/src/analysis/`, `domain/` |
| **Dota Client**   | STRATZ GraphQL + OpenDota REST mapping to domain types               | `packages/dota-client/src/`              |
| **UI Components** | Shared presentational components, design tokens, themes              | `packages/ui/src/`                       |
| **Database**      | Drizzle schema, migrations, Postgres persistence                     | `apps/api/src/db/schema.ts`              |
| **Auth**          | Session tokens, Steam OpenID, bearer tokens                          | `apps/api/src/auth/`                     |
| **Cache**         | Vendor response caching, benchmark freshness                         | `apps/api/src/cache/`                    |
| **Stores**        | Session, Report, Room, Focus, Playback, Entitlement persistence      | `apps/api/src/*Store.ts`                 |

## Pattern Overview

**Overall:** Layered architecture with clear separation between HTTP boundaries, business logic, and domain/analysis. A portability seam keeps core domain logic framework-agnostic (no Node/DOM/React in `packages/core`), enabling future desktop (Tauri) and mobile (React Native) clients to reuse 100% of business logic.

**Key Characteristics:**

- **Monorepo:** pnpm workspaces + Turborepo. Shared types and one toolchain.
- **Language:** TypeScript everywhere (web, API, core, dota-client).
- **Framework-agnostic core:** All analysis, benchmarks, report generation live in pure TS (`packages/core`) — no platform-specific imports.
- **Vendor abstraction:** STRATZ/OpenDota never touched directly by web or consumers; always through `apps/api` and `packages/dota-client`.
- **Append-only reports:** Stored reports (`SPEC-0006`) are read as their generation locale; new generation uses `regenerate` flag.
- **Access control:** Bearer tokens (sessions), operator secret (`OPERATOR_TOKEN`), guest room tokens (256-bit `ADR-0022`).

## Layers

**Web (Request UI):**

- Purpose: React SPA serving surfaces (Matches, Progress, Subscription), pages (Match, Room), and navigation.
- Location: `apps/web/src/`
- Contains: Components, routing, account context, TanStack Query hooks, theme, i18n.
- Depends on: `packages/core` (domain types only, never logic), `packages/ui` (components), `packages/config` (eslint/tsconfig).
- Used by: Browser only.

**API (Request → Response):**

- Purpose: Fastify server that owns vendor keys, coordinates caching, authenticates requests, orchestrates analysis.
- Location: `apps/api/src/`
- Contains: Route handlers (`routes/`), services (`services/`), stores (session/report/room/focus/playback), auth, budget.
- Depends on: `packages/core`, `packages/dota-client`, database, vendor APIs (indirect).
- Used by: Web app, operator CLI scripts, guest room links.

**Core (Domain Logic):**

- Purpose: Pure TS domain types and analysis functions — the business logic layer.
- Location: `packages/core/src/`
- Contains: `domain/` (types like `Match`, `Report`, `Player`), `analysis/` (detectors, benchmarks, insights), `i18n/` (catalogs).
- Depends on: Nothing (no Node, no DOM, no React).
- Used by: `apps/api` (for analysis), `apps/web` (for types), future desktop/mobile clients.

**Dota Client (Vendor Mapping):**

- Purpose: Typed STRATZ GraphQL + OpenDota REST clients that map vendor JSON to core domain types.
- Location: `packages/dota-client/src/`
- Contains: Fetch functions returning raw vendor JSON, `mapStratz*` mappers returning domain types.
- Depends on: `packages/core` (domain types).
- Used by: `apps/api` only (server-side; web never imports this).

**UI Components (Shared Presentational):**

- Purpose: Design-system-owning components reusable by web now and React Native later.
- Location: `packages/ui/src/`
- Contains: Button, Input, Card, DataTable, Map, etc.; theme tokens; Tailwind palette.
- Depends on: Tailwind, React.
- Used by: `apps/web`, future mobile apps.

**Database (Persistence):**

- Purpose: Postgres schema, Drizzle ORM, migrations.
- Location: `apps/api/src/db/schema.ts`
- Contains: Tables for `matches`, `reports`, `rooms`, `sessions`, `playback`, `replay_derived`, `events`, `focuses`, corpus metadata.
- Depends on: Drizzle, postgres driver.
- Used by: API stores (read/write).

## Data Flow

### Primary Request Path (Report Generation)

1. **Web request** (`apps/web/src/api.ts`) → `POST /api/reports` with `steamAccountId`, `matchId`, `regenerate`.
2. **Route validation** (`apps/api/src/routes/reports.ts`) → parse request body with zod, check session, call `generateReport()`.
3. **Service** (`apps/api/src/services/reportService.ts`) → orchestrate the pipeline:
   - Fetch match data from vendor OR load from cache (`VendorCache`).
   - Load playback (tier-3 positions) if available (`PlaybackStore`).
   - Load replay parse if available (`DerivedReplayReader`).
   - Call `analyzeMatch()` from core with all gathered data.
4. **Core analysis** (`packages/core/src/analysis/analyze.ts`) → pure TS:
   - Run detectors (farm, deaths, items, rotations, etc.).
   - Build lessons (coaching insights with evidence).
   - Apply gates (grounding, no generic filler).
   - Structure report (insights + narrative + player story).
5. **LLM narrative** (if `LLM_PROVIDER=local`) → `packages/core/src/llm/` calls local model for prose; else template.
6. **Store report** (`ReportStore`) → save to `reports` table (append-only).
7. **Record event** (`EventStore`) → append to `events` table for analytics.
8. **Return** → JSON response with `Report` object + metadata.

**State Management:**

- Vendor data is hard-cached in Postgres after first fetch (immutable, ADR-0006).
- Playback captured weekly by operator CLI → stored in `match_playback` table.
- Replay parses stored in `match_replay_derived` by `replay:acquire` CLI.
- Served reports persist in `reports` table; locale rendered at serve time (`ADR-0011`).
- Session tokens live in `sessions` table; guest room tokens in `room_tokens` table.

### Secondary Flow: Period Analysis

1. **Web request** → `POST /api/period-reports` with `steamAccountId`, window (games).
2. **Service** (`apps/api/src/services/periodService.ts`) → load multiple cached match payloads.
3. **Core** (`packages/core/src/analysis/period.ts`) → cross-match statistics (win patterns, death trends, benchmarks).
4. **Return** → JSON with period insights (no storage).

### Reconstruction (Playback Positions)

1. **Web request** → `GET /api/players/:steamAccountId/matches/:matchId/reconstruction`.
2. **Route** (`apps/api/src/routes/reconstruction.ts`) → check if playback exists.
3. **Core** (`packages/core/src/analysis/positions.ts`) → position visualization (lane state, creep equilibrium).
4. **Return** → JSON with playback frame sequence OR `coverage: "no-positions"`.

### Match Room (SPEC-0073, ADR-0022)

1. **Owner** → `POST /api/rooms` with `matchId` → generates 256-bit token, stores in `rooms` table.
2. **Guest** → `GET /api/rooms/:token` with no session → loads room (team layer, reports, damage).
3. **Guest doors** read same seams as owner (damage-service, team-layer) → byte-identical views.

### Operator CLI Flows

1. **corpus:ingest** → Fetch matches from STRATZ/OpenDota, cache in `matches` table, label in `corpus_labels`.
2. **playback:capture** → Fetch STRATZ playback (positions), store in `match_playback` weekly.
3. **replay:acquire** → Download `.dem` files, call Go parser (out-of-process), write `match_replay_derived` rows.

## Key Abstractions

**Report:**

- Purpose: Structured output of analysis — insights, lessons, narrative, benchmarks, player story.
- Examples: `packages/core/src/domain/report.ts`
- Pattern: Typed union of `StructuredReport` (v2+, time-agnostic) and legacy `LegacyReport` (LLM prose frozen).

**CoachInsight:**

- Purpose: One finding in a report — evidence, lesson, strength grade, source attribution.
- Examples: `packages/core/src/domain/report.ts`
- Pattern: Discriminated union keyed by `kind: "coaching" | "observation"` (SPEC-0003, Урок або мовчання).

**Match:**

- Purpose: Complete match state — players, heroes, items, timeline, gold/XP curves.
- Examples: `packages/core/src/domain/match.ts`
- Pattern: Immutable data class, derived from STRATZ + OpenDota, used by all analysis functions.

**RoomTeamLayer:**

- Purpose: One team's view of a match room — fights, chronology, deaths, swing.
- Examples: `packages/core/src/domain/roomTeamLayer.ts`
- Pattern: Built from match data + playback; viewer-signed tone (`viewerIsRadiant`).

**PlaybackFrame:**

- Purpose: One moment (second) of positions for all 10 players + all units.
- Examples: `packages/core/src/domain/playback.ts`
- Pattern: Captured weekly from STRATZ, parsed weekly from `.dem` files; read-only for reports.

**Detector:**

- Purpose: Pure function that fires when a condition is met, returning an insight or silence.
- Examples: `packages/core/src/analysis/detectors.ts` (laning deaths, farm parity, item discipline).
- Pattern: Falsifiable trigger condition stated in code; fixture tests for fire/no-fire/missing-data.

**Locale Catalog:**

- Purpose: `Record<Locale, string>` formatter for user-facing text.
- Examples: `packages/core/src/i18n/` (en/, uk/ directories)
- Pattern: All text goes through `formatCatalog()` or `formatCatalogPlural()`; bilingual quality gates.

## Entry Points

**Web App:**

- Location: `apps/web/src/main.tsx` → `App.tsx`
- Triggers: Browser load, hash routing (`#/matches`, `#/match/:id`, `#/subscribe`, `#/learn`)
- Responsibilities: Mount React, provide session/theme/locale context, render routes

**API Server:**

- Location: `apps/api/src/server.ts` → `app.ts`
- Triggers: `node dist/apps/api/server.js` OR `pnpm dev` (watches)
- Responsibilities: Load env, create database, build dependencies, register routes, listen on port

**Operator CLIs:**

- Location: `apps/api/src/scripts/` (entry points for `pnpm corpus:ingest`, `pnpm playback:capture`, etc.)
- Triggers: Manual operator invocation
- Responsibilities: Sequential, budgeted vendor access; corpus/playback/replay acquisition

## Architectural Constraints

- **Threading:** Single-threaded event loop in Node (web + API). Go parser runs out-of-process, one at a time.
- **Global state:** Module-level singletons: `Fastify` instance, database connection pool, vendor cache, session store. All lazily created in `server.ts` conditionally on env vars.
- **Circular imports:** None detected; core is acyclic by design. Routes → services → core is one direction.
- **No vendor data in browser:** Web never imports `packages/dota-client`; all vendor calls are server-side. Blocks in-match advantage risk (fair play).
- **Framework lock:** `packages/core` has zero Node/DOM/React dependencies; portability guaranteed. New runtimes use the same core.
- **Database optional for dev:** API boots without `DATABASE_URL` (memory stores), but reports/sessions don't persist. Production requires Postgres.
- **Vendor keys server-side only:** `STRATZ_API_TOKEN`, `STEAM_OPENID_SECRET` etc. never sent to browser.
- **Operator token required for admin routes:** `OPERATOR_TOKEN` in env; missing routes don't register (fail-safe, not fail-open).

## Anti-Patterns

### Pattern: Loading vendor data on request path that bypasses cache

**What happens:** A route fetches from STRATZ/OpenDota, consuming quota and latency, instead of reading the cache.
**Why it's wrong:** Quota is shared (daily cap); a spike in requests drains all allowance; cache is immutable for finished matches (should never miss).
**Do this instead:** Use `VendorCache.getOrFetch()` (read cache first, fetch only on miss). Operator CLI fills the cache via `corpus:ingest`.

### Pattern: Vendor data flowing directly to web without mapping

**What happens:** A response returns raw STRATZ JSON instead of core domain types.
**Why it's wrong:** Vendor shape changes; browser couples to vendor schema; future parser swap ripples through UI code.
**Do this instead:** Map in `packages/dota-client` (fetch raw, map to domain types). Only domain types cross the API boundary.

### Pattern: Analysis logic in a route handler

**What happens:** `routes/x.ts` contains business logic (benchmarks, detectors, insights).
**Why it's wrong:** Logic can't be tested in isolation; can't be reused by mobile/desktop clients later; route bloats.
**Do this instead:** Put analysis in `packages/core/src/analysis/` (pure functions). Routes orchestrate via `services/` layer.

### Pattern: Platform-specific code in `packages/core`

**What happens:** Core imports Node (`fs`, `path`), DOM (`window`), or React.
**Why it's wrong:** Core can't be used by React Native or Tauri (which don't have DOM); portability seam is broken.
**Do this instead:** Define a port (interface) in core; implement the adapter in the app layer (`apps/web`, `apps/api`, future desktop/mobile).

### Pattern: Storing vendor data with no timestamp

**What happens:** A cached match is loaded, but there's no `fetched_at` to know staleness or to refresh.
**Why it's wrong:** Benchmarks rot after patches; immutable data (matches) stay, but benchmarks need staleness check (ADR-0006).
**Do this instead:** Store `fetched_at` on benchmark rows. Refresh if `Date.now() - fetched_at > MAX_AGE_MS`.

## Error Handling

**Strategy:** Errors are typed, caught at the boundary, and never leak vendor responses verbatim. The uniform error envelope protects the API contract.

**Patterns:**

- **Vendor errors** (`DotaClientError`) → mapped to HTTP status (`NOT_FOUND` → 404, `RATE_LIMITED` → 429, `VENDOR_ERROR` → 502) + generic message (vendor detail logged).
- **Analysis errors** (`AnalysisError`, `PeriodAnalysisError`) → 422 Unprocessable Entity (client's fault, not server).
- **Budget exhausted** (`BudgetExhaustedError`) → 429 (same client experience as vendor rate limit, but message names the real cause).
- **Validation errors** → 400 Bad Request (zod parse failure, parsed via `parseOr400()`).
- **Auth errors** → 401 Unauthorized (missing/invalid session) or 403 Forbidden (not owner, not operator).
- **Not found** → 404 (room token invalid, match not in database, player not in match).
- **Unhandled** → 500 Internal Server Error (logged, details never sent to client).

## Cross-Cutting Concerns

**Logging:** Fastify's built-in logger (pino). Routes log vendorcache hits/misses, auth decisions, slow operations. Query strings (with signed Steam assertions) are stripped by a serializer in `server.ts`.

**Validation:** Zod schemas at every route boundary (`routes/validation.ts` has `parseOr400()`). Request body shape is validated before business logic runs.

**Authentication:** Bearer tokens (sessions). Steam OpenID is the ONLY token issuer (`SPEC-0012`, `ADR-0009`). Operator endpoints check `OPERATOR_TOKEN`. Guest room links check token in `rooms` table.

**Instrumentation:** Every successful request records an event (`EventStore`) — no PII, just steam32 + timestamp + event type. Feeds `beta:stats` funnel, never blocks a user request on insert failure.

---

_Architecture analysis: 2026-08-20_
