# Codebase Structure

**Analysis Date:** 2026-08-20

## Directory Layout

```
dota-coach/
├── apps/
│   ├── api/                     # Fastify server, routes, services, stores
│   │   ├── src/
│   │   │   ├── app.ts          # Fastify app builder (route registration)
│   │   │   ├── server.ts       # Entry point (env, DB, dependencies)
│   │   │   ├── auth/           # Session, Steam OpenID, bearer tokens
│   │   │   ├── budget/         # Vendor call quota enforcement
│   │   │   ├── cache/          # Vendor response caching (abstraction)
│   │   │   ├── corpus/         # Match corpus (dev ingest, playback)
│   │   │   ├── db/             # Drizzle schema, migrations
│   │   │   ├── entitlements/   # Who has playback capture (SPEC-0036)
│   │   │   ├── events/         # Event log (closed-beta instrumentation)
│   │   │   ├── focuses/        # User-chosen goals (SPEC-0017)
│   │   │   ├── llm/            # LLM coach (local model integration)
│   │   │   ├── locale.ts       # Product default locale (uk)
│   │   │   ├── reports/        # Stored reports (user data)
│   │   │   ├── rooms/          # Match rooms + guest tokens (SPEC-0073)
│   │   │   ├── routes/         # HTTP endpoints (auth, reports, period, etc.)
│   │   │   ├── scripts/        # Operator CLIs (corpus, playback, replay)
│   │   │   ├── services/       # Business logic (report, period, progress, etc.)
│   │   │   └── testing/        # Test fixtures, mocks
│   │   └── package.json
│   │
│   └── web/                     # React + Vite SPA
│       ├── src/
│       │   ├── App.tsx         # Root component (routing, providers)
│       │   ├── main.tsx        # Entry point
│       │   ├── Shell.tsx       # Layout wrapper (header, nav, footer)
│       │   ├── api.ts          # HTTP client (TanStack Query helpers)
│       │   ├── account.tsx     # Session context + Steam sign-in
│       │   ├── routing.ts      # Hash-based routing (surfaces, pages)
│       │   ├── theme.tsx       # Theme provider (light/dark)
│       │   ├── i18n.tsx        # Locale provider (en/uk)
│       │   ├── components/     # Feature-specific UI components
│       │   ├── surfaces/       # Top-level surfaces (Matches, Progress, Subscription)
│       │   ├── match/          # Match page + views (report, reconstruction, etc.)
│       │   ├── room/           # Match room page (guest view)
│       │   ├── design/         # Design preview (dev-only, rolled out in prod)
│       │   └── test/           # Test utilities, render helpers
│       └── package.json
│
├── packages/
│   ├── config/                  # Shared eslint, tsconfig, tailwind presets
│   │
│   ├── core/                    # Pure TS domain logic (framework-agnostic)
│   │   ├── src/
│   │   │   ├── analysis/       # Detectors, benchmarks, report generation
│   │   │   │   ├── analyze.ts  # Main pipeline (match → insights)
│   │   │   │   ├── detectors.ts # All firing conditions
│   │   │   │   ├── lessons/    # Insight types (laning, macro, items, etc.)
│   │   │   │   ├── period.ts   # Cross-match statistics
│   │   │   │   ├── progress.ts # Win/loss tracking vs focus
│   │   │   │   └── render.ts   # Narrative + player story rendering
│   │   │   ├── domain/         # Data types
│   │   │   │   ├── match.ts    # Match (players, heroes, items, timeline)
│   │   │   │   ├── report.ts   # Report (insights, lessons, narrative)
│   │   │   │   ├── player.ts   # Player (stats, role, bracket)
│   │   │   │   ├── roomTeamLayer.ts # Team view (fights, deaths, swing)
│   │   │   │   ├── playback.ts # Positions (frames, creeps, heroes)
│   │   │   │   ├── plays.ts    # Replay parse (creeps, damage, modifiers)
│   │   │   │   ├── progress.ts # Win patterns, focus follow-through
│   │   │   │   └── period.ts   # Cross-window aggregates
│   │   │   ├── i18n/           # Locale catalogs (en/, uk/)
│   │   │   ├── curriculum/     # Learning content (topics, cards)
│   │   │   ├── llm/            # LLM coach interface
│   │   │   ├── mechanics/      # Dota constants (items, heroes, abilities)
│   │   │   └── index.ts        # Public API (exports)
│   │   └── package.json
│   │
│   ├── dota-client/             # STRATZ + OpenDota mapping
│   │   ├── src/
│   │   │   ├── stratz/         # GraphQL client, fetch/map functions
│   │   │   ├── opendota/       # REST client, fetch/map functions
│   │   │   └── index.ts        # Typed exports
│   │   └── package.json
│   │
│   └── ui/                      # Shared UI components (Tailwind)
│       ├── src/
│       │   ├── Button.tsx       # Reusable components
│       │   ├── Card.tsx
│       │   ├── DataTable.tsx
│       │   ├── ReconstructionMap.tsx
│       │   ├── theme.css        # Design tokens (Terminal Editorial)
│       │   ├── tones.ts         # Semantic colour mapping (positive, attention, etc.)
│       │   └── index.ts         # Component exports
│       └── package.json
│
├── services/                    # Phase 2+ (non-workspace)
│   └── replay-parser/           # Go + dotabuff/manta (SPEC-0037)
│       ├── main.go
│       ├── Makefile
│       └── go.mod
│
├── eval/                        # Analysis evaluation harness
│   ├── src/
│   │   ├── eval.ts             # Compute report:candidates, coaching-rate
│   │   └── queries.ts          # Golden-set case definitions
│   └── package.json
│
├── docs/                        # Documentation
│   ├── ARCHITECTURE.md          # System design (reference)
│   ├── ROADMAP.md              # Phased plan
│   ├── PRODUCT.md              # Personas, user stories
│   ├── WORKFLOW.md             # Git, commits, CI/CD
│   ├── RUNBOOK.md              # Operator procedures (Ukrainian)
│   ├── AUDIT-2026-08.md        # System inventory snapshot
│   ├── DATA-VERDICTS.md        # Verified field properties
│   ├── EVENT-SOURCES.md        # Banked events + detectors
│   ├── adr/                    # Architecture Decision Records
│   └── specs/                  # Feature specifications
│
├── .claude/                     # Project configuration
│   ├── rules/                  # Path-scoped conventions
│   │   ├── fair-play.md        # Coaching integrity checklist
│   │   ├── code-quality.md     # Clean + reusable
│   │   ├── documentation.md    # Spec-driven development
│   │   └── ...
│   └── skills/                 # Project-specific skills
│
├── .planning/
│   └── codebase/               # This analysis output
│       ├── ARCHITECTURE.md     # Pattern, layers, entry points
│       └── STRUCTURE.md        # This file
│
├── node_modules/               # Workspace dependencies
├── .turbo/                     # Turborepo cache
├── package.json               # Monorepo root (pnpm + turbo)
├── pnpm-lock.yaml             # Dependency lock
└── CLAUDE.md                  # Project instructions
```

## Directory Purposes

**apps/api/src:**

- **Purpose:** Server-side application logic, vendor access, request handling
- **Key subdirs:**
  - `routes/` — HTTP endpoint handlers (one file per surface/domain: reports, period, players, etc.)
  - `services/` — Business logic services (report generation, period analysis, etc.)
  - `auth/` — Session management, Steam OpenID, bearer token validation
  - `budget/` — Vendor quota tracking and enforcement
  - `cache/` — Vendor response caching (abstraction over Postgres/memory)
  - `corpus/` — Match data ingest, playback capture, replay parsing
  - `db/` — Drizzle schema (tables, types, migrations)
  - `stores/` — Data layer (Reports, Sessions, Rooms, Focuses, etc. — factories for Postgres/memory)
  - `scripts/` — Operator CLI entry points (corpus:ingest, playback:capture, replay:acquire)

**apps/web/src:**

- **Purpose:** React SPA user interface
- **Key subdirs:**
  - `surfaces/` — Top-level screens (Matches, Progress, Subscription lists)
  - `match/` — Match page (full-page report view + reconstruction map)
  - `room/` — Match room page (guest view of team layer + reports)
  - `components/` — Feature-specific UI (match list, report cards, forms)
  - `routing.ts` — Hash-based navigation (`#/matches`, `#/match/:id`, `#/subscribe`)
  - `api.ts` — HTTP client (TanStack Query wrappers)
  - `account.tsx` — Session context + Steam sign-in flow

**packages/core/src:**

- **Purpose:** Framework-agnostic domain logic
- **Key subdirs:**
  - `analysis/` — Detectors, benchmarks, insights, report pipeline
  - `domain/` — Data types (Match, Report, Player, Playback, RoomTeamLayer)
  - `i18n/` — Bilingual text catalogs (en/, uk/ directories)
  - `curriculum/` — Learning content (topics, hero cards, etc.)
  - `mechanics/` — Dota constants (items, heroes, roles, phases)

**packages/dota-client/src:**

- **Purpose:** Vendor API integration (read-only, server-side mapping)
- **Key subdirs:**
  - `stratz/` — GraphQL client and mappers
  - `opendota/` — REST client and mappers

**packages/ui/src:**

- **Purpose:** Shared presentational components
- **Contains:** Button, Input, Card, DataTable, Tabs, Checkbox, ReconstructionMap, etc. (all platform-neutral, no DOM access).

## Key File Locations

**Entry Points:**

- `apps/web/src/main.tsx` — Browser entry (React mount)
- `apps/api/src/server.ts` — Server entry (Fastify, env, DB)
- `apps/api/src/scripts/*` — Operator CLI scripts

**Configuration:**

- `apps/api/src/env.ts` — Environment variable schema (loaded, validated, defaults)
- `apps/web/src/index.css` — Tailwind import + design tokens
- `apps/api/src/db/schema.ts` — All database tables (Drizzle)
- `packages/ui/src/theme.css` — Design token definitions (Terminal Editorial)

**Core Logic:**

- `packages/core/src/analysis/analyze.ts` — Main report pipeline
- `packages/core/src/analysis/detectors.ts` — All insight generators
- `packages/core/src/analysis/lessons/` — Insight type implementations
- `packages/core/src/domain/report.ts` — Report + CoachInsight types

**Data Layer:**

- `apps/api/src/services/reportService.ts` — Report generation orchestration
- `apps/api/src/services/periodService.ts` — Cross-match analysis
- `apps/api/src/services/progressService.ts` — Win patterns + focus tracking
- `apps/api/src/routes/reports.ts` — Report endpoint
- `apps/api/src/routes/players.ts` — Match list endpoint
- `apps/api/src/routes/rooms.ts` — Room creation + guest access

**Testing:**

- `apps/api/src/routes/*.test.ts` — Integration tests (route + service)
- `packages/core/src/analysis/*.test.ts` — Unit tests (detector firing)
- `apps/web/src/test/renderWithProviders.tsx` — React testing helper

## Naming Conventions

**Files:**

- `*.ts` — TypeScript source
- `*.tsx` — React components
- `*.test.ts` / `*.test.tsx` — Test files (vitest)
- `*Store.ts` — Data layer abstraction (e.g., `postgresReportStore.ts`, `memoryReportStore.ts`)
- `*Service.ts` — Business logic service (e.g., `reportService.ts`)
- `*Routes.ts` — Route handler exports (e.g., `reportRoutes.ts` exports `registerReportRoutes()`)

**Directories:**

- `routes/` — HTTP endpoint handlers
- `services/` — Business logic services
- `analysis/` — Analysis/detection logic
- `domain/` — Data type definitions
- `i18n/` — Localization files (one dir per locale)
- `components/` — UI component files
- `surfaces/` — Full-page surfaces
- `tests/` or `test/` — Test utilities

**Functions/Exports:**

- `generate*()` — Compute/build something (e.g., `generateReport()`)
- `analyze*()` — Run analysis (e.g., `analyzeMatch()`)
- `compose*()` — Assemble complex data structures
- `create*()` — Factory/constructor functions
- `register*Routes()` — Fastify route registration
- `fetch*()` — Network requests (vendor APIs)
- `map*()` — Transform vendor JSON to domain types
- `format*()` — Render/stringify data

## Where to Add New Code

**New Feature (e.g., a coaching insight detector):**

- **Implementation:** `packages/core/src/analysis/detectors.ts` (pure function)
- **Tests:** `packages/core/src/analysis/detectors.test.ts` (fixture tests)
- **Lessons:** `packages/core/src/analysis/lessons/*` (if a new insight type)
- **Spec:** `docs/specs/SPEC-XXXX.md` (behaviour contract before code)

**New Component/Module:**

- **Shared presentational:** `packages/ui/src/NewComponent.tsx` + `.test.tsx`
- **API service:** `apps/api/src/services/newService.ts` + `.test.ts`
- **Route/endpoint:** `apps/api/src/routes/newFeature.ts` (calls service, validates input)
- **Web surface/page:** `apps/web/src/surfaces/NewSurface.tsx` or `apps/web/src/pages/NewPage.tsx`

**New Data Type:**

- **Core domain:** `packages/core/src/domain/newType.ts`
- **Database table:** `apps/api/src/db/schema.ts` (Drizzle table definition)
- **Store interface:** `apps/api/src/stores/newStore.ts` (abstraction)
- **Postgres impl:** `apps/api/src/stores/postgresNewStore.ts`
- **Memory impl:** `apps/api/src/stores/memoryNewStore.ts` (for dev/tests)

**New Operator CLI:**

- **Entry:** `apps/api/src/scripts/newProbe.ts` (exported from `package.json` scripts)
- **Service:** `apps/api/src/corpus/newProbeService.ts` (logic)
- **Query:** `apps/api/src/db/schema.ts` (Drizzle table + query helpers)

**Web Route/Surface:**

- **Navigation:** Update `apps/web/src/routing.ts` (hash route definition)
- **Component:** Create `apps/web/src/surfaces/NewSurface.tsx` or `apps/web/src/pages/NewPage.tsx`
- **API call:** Use `apps/web/src/api.ts` (TanStack Query wrapper)

## Special Directories

**`.planning/codebase/`:**

- Purpose: Generated analysis documents (ARCHITECTURE.md, STRUCTURE.md, CONVENTIONS.md, TESTING.md, CONCERNS.md)
- Generated: By `/gsd:map-codebase` agent
- Committed: Yes (documents are versioned with the code)

**`docs/specs/`:**

- Purpose: Feature specifications (SPEC-XXXX.md files)
- Generated: By hand (skill `write-spec`)
- Committed: Yes (specs are contracts)

**`docs/adr/`:**

- Purpose: Architecture Decision Records (immutable, append-only)
- Generated: By hand
- Committed: Yes (decisions are permanent record)

**`.claude/rules/`:**

- Purpose: Path-scoped coding conventions
- Generated: By hand
- Committed: Yes (enforce on every read)

**`eval/`:**

- Purpose: Report generation evaluation harness (`pnpm eval`)
- Generated: Exists in repo
- Committed: Yes (test data stays)

**`data/`:**

- Purpose: Local development data (cached matches, etc.)
- Generated: By `corpus:ingest`, `playback:capture` CLIs
- Committed: No (local developer state)

**`backups/`:**

- Purpose: PostgreSQL dumps from `pnpm db:backup`
- Generated: By CLI
- Committed: No (Postgres exports, >= 1GB)

---

_Structure analysis: 2026-08-20_
