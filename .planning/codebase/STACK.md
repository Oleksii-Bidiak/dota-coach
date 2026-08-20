# Technology Stack

**Analysis Date:** 2026-08-20

## Languages

**Primary:**

- TypeScript 5.9.0 - Frontend, backend, CLI tools, test suites
- JavaScript (ES modules) - Transpiled via TypeScript, Vite, tsup

**Secondary:**

- Go 1.20+ - Replay parser service (`services/replay-parser`), local .dem parsing

## Runtime

**Environment:**

- Node.js 22+ (pinned in root `package.json` engines field)
- pnpm 11.9.0 - Monorepo workspace manager

**Package Manager:**

- pnpm 11.9.0
- Lockfile: `pnpm-lock.yaml` (present and committed)

## Frameworks

**Frontend:**

- React 19.1.0 - UI library, functional components + hooks
- Vite 7.0.0 - Build tool and dev server with HMR
- TanStack React Query 5.80.0 - Server state (fetch, cache, dedupe, retries)
- Tailwind CSS 4.1.0 - Utility-first styling (scanned at build time via `@source`)
- @tailwindcss/vite 4.1.0 - Vite plugin for CSS-based Tailwind v4

**Backend:**

- Fastify 5.4.0 - HTTP server framework (TypeScript-native)
- Drizzle ORM 0.44.0 - TypeScript-native database abstraction layer

**Testing:**

- Vitest 3.2.0 - Unit test runner (config: `vitest.config.ts` per package)
- @testing-library/react 16.3.0 - Component testing (accessible queries)
- @testing-library/jest-dom 7.0.0 - Custom matchers for accessibility assertions
- jsdom 26.1.0 - DOM simulation for Node.js tests

**Build & Bundling:**

- Turbo 2.5.0 - Monorepo task orchestrator (cached builds/tests)
- tsup 8.5.0 - TypeScript bundler (`apps/api` production build)
- tsx 4.20.0 - TypeScript + Node.js (CLI scripts, watch mode)
- @vitejs/plugin-react 5.0.0 - React refresh for Vite

**Code Quality:**

- ESLint 9.30.0 - Linting across TypeScript/JavaScript
- typescript-eslint 8.35.0 - TypeScript-aware rules
- @eslint/js 9.30.0 - Base ESLint configurations
- Prettier 3.6.0 - Code formatting (workspace root)

## Key Dependencies

**Data & Validation:**

- zod 4.0.0 - Schema validation (request bodies, env vars, API responses)
- postgres 3.4.0 - PostgreSQL client library (native, not a connection pool)

**Database:**

- drizzle-orm 0.44.0 - ORM (production)
- drizzle-kit 0.31.0 - Migrations and schema generation (dev)

**Monitoring & Instrumentation:**

- None detected for error tracking (Sentry, Rollbar, etc.)
- Event store is local PostgreSQL only

**Utilities:**

- node:crypto - Built-in cryptography (Steam OpenID verification)

## Configuration

**Environment:**

- `.env` files loaded by `apps/api/src/env.ts`
- Required vars: `STRATZ_API_TOKEN`, `DATABASE_URL` (PostgreSQL connection)
- Optional vars: `LLM_PROVIDER`, `LLM_MODEL`, `LLM_BASE_URL`, `OPERATOR_TOKEN`
- All secrets sourced from environment (never hardcoded)

**Build Configuration:**

- `turbo.json` - Monorepo task graph (dev, build, lint, test, typecheck)
- `tsconfig.json` - Root TypeScript config (module: ESNext, target: ES2022)
- `packages/config/` - Shared ESLint and TypeScript configs
- `apps/api/tsup.config.ts` - Production bundle config
- `apps/web/vite.config.ts` - Frontend dev server + proxy to API (`/api → http://127.0.0.1:3001`)

**Workspace:**

- `pnpm-workspace.yaml` - Workspace packages: `apps/*`, `packages/*`, `eval/`
- Monorepo structure:
  - `packages/core` - Pure domain logic (no Node/DOM/React)
  - `packages/dota-client` - STRATZ/OpenDota/Valve clients (server-side only)
  - `packages/ui` - Shared React components (platform-neutral, React 19 peer dep)
  - `packages/config` - ESLint/TypeScript configs
  - `apps/api` - Fastify server, database, business logic
  - `apps/web` - Vite + React SPA
  - `eval/` - Evaluation harness (operator CLI)

**Database:**

- `apps/api/drizzle.config.ts` - Drizzle Kit config (PostgreSQL dialect)
- Schema: `apps/api/src/db/schema.ts` (Drizzle schema definitions)
- Migrations: `apps/api/drizzle/` directory (SQL migrations)

## Platform Requirements

**Development:**

- Node.js 22+ (enforced by engines)
- Docker (for local PostgreSQL via `docker-compose.yml`)
- Go 1.20+ (to build/test `services/replay-parser`)
- Windows Smart App Control may block Go test runner (documented in `RUNBOOK.md`)

**Production:**

- Deployment target: Node.js 22+ (Fastify app runs on server)
- PostgreSQL 17+ (pinned to alpine image in docker-compose)
- OpenAI-compatible LLM endpoint (local, e.g., LM Studio or Ollama on `http://127.0.0.1:1234/v1`)
- Go runtime: Not required in production (replay parser runs standalone, pre-parsed matches stored in DB)

---

_Stack analysis: 2026-08-20_
