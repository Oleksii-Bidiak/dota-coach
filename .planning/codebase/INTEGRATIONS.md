# External Integrations

**Analysis Date:** 2026-08-20

## APIs & External Services

**Dota 2 Community Data:**

- STRATZ (GraphQL) - Match stats, hero benchmarks, playback data, leaderboard rankings
  - SDK/Client: `@dotacoach/dota-client` wraps all calls
  - Auth: `STRATZ_API_TOKEN` env var (required, hard-fail if missing)
  - Rate limit: Configured daily caps per `apps/api/src/budget/callBudget.ts`
  - Cached in PostgreSQL as raw JSONB (immutable after match ends, ADR-0006)

- OpenDota (REST) - Public ranked matches, player stats, replay metadata
  - SDK/Client: `@dotacoach/dota-client` wraps OpenDota REST client
  - Auth: No token required (free tier)
  - Rate limit: Respects 429 backoff; sequential (never parallel burst)
  - Queries: `api.opendota.com/api/matches`, `/heroes`, etc.

- Valve Datafeed - Patch notes, item/ability data, game constants
  - SDK/Client: `createValveDatafeedClient` in `@dotacoach/dota-client`
  - Auth: None (public Valve-hosted data feed)
  - Frequency: Probed as needed; results cached

**Authentication & Identity:**

- Steam OpenID 2.0 - Sign-in (SPEC-0012)
  - Implementation: `apps/api/src/auth/steamOpenId.ts` (pure crypto verification)
  - Endpoint: `https://steamcommunity.com/openid/login` (POST verification only)
  - Flow: Browser → `/auth/steam/login` → Steam → `/auth/steam/return` → `/auth/steam/exchange` (POST for token)
  - Session tokens: Stored in PostgreSQL (`sessions` table)
  - State cookie: `dc_openid_state` (600s TTL, HttpOnly, Secure, SameSite)

**AI/LLM (Optional, Local-First):**

- Local LLM (OpenAI-compatible) - Narrative generation for reports
  - Provider: LM Studio (`http://127.0.0.1:1234/v1`), Ollama, or compatible
  - Implementation: `apps/api/src/llm/localLlm.ts`
  - Config env vars: `LLM_PROVIDER=local`, `LLM_BASE_URL`, `LLM_MODEL`
  - Fallback: If unavailable or timeout, reports degrade to template narratives (never surfaces errors to client)
  - No cloud LLM integration (no OpenAI, Anthropic, or external tokens)

## Data Storage

**Databases:**

- PostgreSQL 17 (Alpine Docker image)
  - Connection: `DATABASE_URL` env var (format: `postgres://user:password@host:port/dbname`)
  - Dev default: `postgres://dotacoach:dotacoach@localhost:5433/dotacoach` (docker-compose)
  - Client: `postgres` npm package (native driver, not pg/pgx wrapper)
  - ORM: Drizzle ORM (code-first schema in TypeScript)

**Schema:**

- `sessions` - User login tokens and Steam identities
- `match_data` - Raw STRATZ match payloads (JSONB, immutable)
- `match_playback` - Playback data from weekly capture (SPEC-0026, tier-3 data)
- `player_benchmarks` - Hero/bracket benchmarks (refreshed on staleness)
- `corpus_ingest_runs` - Tracking of bulk ingest operations
- `match_*_facts` - Parsed/derived facts (damage, fights, episodes, etc.)
- `events` - Event stream (user sessions, actions, for analytics)
- `subscriptions` - Paid user entitlements (currently empty, SPEC-0036)
- `replays` - Local replay metadata and bytea storage (not implemented MVP, Phase 2+)

**Caching Strategy:**

- Vendor responses cached in PostgreSQL immediately after fetch (ADR-0006)
  - Raw JSON stored as JSONB column
  - Immutable once game ends (no re-fetch on subsequent requests)
  - Benchmarks cached with `fetched_at` timestamp (refreshed on staleness threshold)
- Memory cache option available for vendorless deployments (dev-only)
- No Redis or external cache layer (Postgres handles MVP load)

**File Storage:**

- Local filesystem only for operator-side files:
  - `.dem` replay files downloaded to disk (weekly acquisition, Phase 2 parser)
  - Parsed game state stored in PostgreSQL bytea columns (not yet implemented)
  - Backups: `pnpm db:backup` gzips pg_dump to `backups/` directory

## Authentication & Authorization

**Session Management:**

- Bearer token authentication (not cookie-only, supports native clients)
- Tokens issued by `/auth/steam/exchange` endpoint after OpenID verification
- Token format: Opaque session ID stored in PostgreSQL
- Routes protected by: `FastifyInstance.authenticate()` middleware (server-side only)
- OPERATOR_TOKEN: Separate token for admin routes (`/api/admin/*`)

**Scopes:**

- Authenticated users: Access their own match data, reports, focuses, progress
- Public endpoints: `/api/matches/:id` (match data, playback if available, guest door), `/api/players/...` (stats)
- Operator (OPERATOR_TOKEN): `/api/admin/*` (console, corpus ingest, stats, GDPR export/delete)

## Monitoring & Observability

**Error Tracking:**

- Not detected (no Sentry, Rollbar, or external error logging)
- Errors logged locally via `console.error()` and app stderr
- Client errors shaped into uniform envelope: `{ error: { code, message, details? } }`

**Logs:**

- No external log aggregation (ELK, Datadog, etc.)
- Operator console (`#admin`) exposes local event/metric summaries
- Scripts: `pnpm report:candidates`, `pnpm corpus:stats`, `pnpm beta:stats` provide ad-hoc reporting

**Performance:**

- No APM (Application Performance Monitoring)
- Database queries logged at dev-time via Drizzle debug mode (if enabled)
- Request profiling: Manual via script runs (e.g., `pnpm probe:fights --sweep`)

## CI/CD & Deployment

**Hosting:**

- Deployment target: Node.js 22+ with PostgreSQL
- Vendor keys (STRATZ_API_TOKEN) sourced from environment (never baked into container)

**CI Pipeline:**

- GitHub Actions (`.github/workflows/ci.yml`)
- Triggers: Push to `develop` or `main`, pull requests
- Jobs:
  1. **Go build/test** (`services/replay-parser`) - Separate job on `ubuntu-latest` (gofmt, go test)
  2. **Node.js/TypeScript** - On `ubuntu-latest` with Postgres service
     - `pnpm install --frozen-lockfile`
     - `pnpm db:migrate` (run migrations against test DB)
     - `pnpm lint` (ESLint + TypeScript)
     - `pnpm test` (Vitest, fileParallelism: false for shared DB)
     - `pnpm build` (Turbo build all packages)
- Database service: PostgreSQL 17-Alpine (port 5433, health checks)
- Node version: 24 (LTS, cached via pnpm action-setup)

**Build Output:**

- Frontend: `apps/web/dist/` (Vite static bundle)
- Backend: `apps/api/dist/` (tsup bundle, CommonJS entry)
- Packages: Built via Turbo, outputs cached

## Environment Configuration

**Required env vars:**

- `STRATZ_API_TOKEN` - API key for STRATZ GraphQL (hard-fail if missing at startup)
- `DATABASE_URL` - PostgreSQL connection string (defaults to localhost:5433 in dev)

**Optional env vars:**

- `LLM_PROVIDER` - Set to `"local"` to enable local LLM; absent = no LLM
- `LLM_BASE_URL` - OpenAI-compatible base URL (e.g., `http://127.0.0.1:1234/v1`)
- `LLM_MODEL` - Model name to pass to LLM endpoint (e.g., `mistral`)
- `LLM_TIMEOUT_MS` - Timeout for LLM calls (default: 30000)
- `OPERATOR_TOKEN` - Bearer token for admin routes (`/api/admin/*`)
- `STEAM_OPENID_REALM` - Realm for Steam OpenID callback (auto-derived from request if not set)
- `LOG_LEVEL` - Dev/test only (not enforced in production)

**Secrets location:**

- Environment variables only (no .env files in production)
- Development: `.env.local` (gitignored) or docker-compose env
- CI/CD: GitHub Actions secrets (not visible in logs)
- No hardcoded keys anywhere (enforced by rules)

**Dev Configuration:**

- `.env.example` documents required vars (read-only reference)
- `docker-compose.yml` provides local PostgreSQL (dev-only)

## Webhooks & Callbacks

**Incoming:**

- `/auth/steam/return` - Steam OpenID callback (GET, must match registered realm)
- `/auth/steam/exchange` - Session token exchange (POST, form-encoded, CSRF token in state cookie)

**Outgoing:**

- None detected (app is request-response only, no outbound webhooks)

---

_Integration audit: 2026-08-20_
