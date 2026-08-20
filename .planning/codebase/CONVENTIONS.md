# Coding Conventions

**Analysis Date:** 2026-08-20

## Naming Patterns

**Files:**

- Multi-word filenames use kebab-case: `callBudget.ts`, `steamOpenId.test.ts`, `session-store.ts`
- Test files append `.test.ts` or `.test.tsx` directly: `analyze.test.ts`, `AccountPanel.test.tsx`
- Source and test co-located in same directory
- Utility/helper files in `src/test/` or `src/utils/` as needed

**Functions & Methods:**

- camelCase for all functions: `createMemoryCallBudget()`, `buildAuthUrl()`, `summariseMatchDamage()`
- Verb-first for actions: `buildApp()`, `registerPlayerRoutes()`, `parseOr400()`
- Descriptive names preferred over abbreviations (`HeroBenchmark` not `HB`)
- Private functions prefix with underscore if convention needed: `_mapToEnvelope()`

**Variables:**

- camelCase throughout: `steamAccountId`, `isRadiant`, `goldPerMinute`
- Constants in SCREAMING_SNAKE_CASE: `DAY_MS`, `MAX_BENCHMARK_MINUTE`, `NONCE_WINDOW_MS`
- Boolean variables start with `is`/`has`/`can`: `isRadiant`, `hasDeathEvents`, `canDelete`

**Types & Interfaces:**

- PascalCase: `PlayerPerformance`, `CoachInsight`, `ButtonProps`, `HeroBenchmark`, `CreepStreamCoverage`
- Error classes: `*Error` suffix: `AnalysisError`, `PeriodAnalysisError`, `SteamAssertionError`
- Generic names descriptive, not single letters: `PlayerPerformance` not `P`

**Discriminated Unions:**

- Use `kind` field when distinguishing: `kind: "coaching" | "observation"`
- Use `code` for error codes: `code: "NOT_FOUND"`, `code: "RATE_LIMITED"`

## Code Style

**Formatting:**

- ESLint config: `@eslint/js` + `typescript-eslint/configs/recommended`
- No Prettier config at root—standard TS/JS formatting assumed
- Indentation: 2 spaces (standard for Node.js packages)
- Line length: no explicit limit enforced by linter

**Linting:**

- Ignores: `dist/`, `coverage/`, `drizzle/`, `node_modules/`
- No `any` types allowed—use `unknown` with type guards or explicit typing
- All types at module boundaries must be typed (imports, exports, function signatures)
- Unused imports/variables removed automatically by tooling

## Import Organization

**Order (observed pattern):**

1. External packages (`vitest`, `@testing-library/react`, `@dotacoach/*` workspace packages)
2. Internal types and interfaces
3. Utilities and helpers
4. Relative local imports (`./*`)
5. Types from local modules (grouped with relative imports)

**Example from codebase (`packages/core/src/analysis/detectors.ts`):**

```typescript
import { heroName } from "../domain/heroNames";
import type { PlayerPerformance } from "../domain/match";
import {
  bracketPairLabel,
  isCoreRole,
  type Bracket,
  type Role,
} from "../domain/player";
import type { CoachInsight } from "../domain/report";
import { benchmarkAtMinute, compareToBenchmark } from "./benchmark";
import { bracketComparisonLesson } from "./lessons/bracketComparison";
```

**Path Aliases:**

- None configured—all imports use relative paths or full package names
- Workspace packages referenced by full name: `@dotacoach/core`, `@dotacoach/dota-client`, `@dotacoach/ui`

## Type Definitions

**Approach:**

- Types live in `domain/` directories for shared concepts
- Local types defined in the file that uses them when not shared
- Interfaces for object shapes; types for unions and primitives
- Generic constraints explicit and named: `function foo<T extends Base>(t: T)`

**Export Pattern:**

```typescript
// Exported interface with JSDoc
export interface CreepStreamCoverage {
  heroId: number;
  reported: number;
  observed: number;
  missing: number;
}

// Exported function with TSDoc explaining why, not what
export function csEventClass(npcId: number): string | undefined {
  return CS_EVENT_CLASS_TABLE.get(npcId);
}
```

## Error Handling

**Pattern:**

- Errors are typed and extend `Error`: `class AnalysisError extends Error`
- Constructor stores the reason and optionally details: `constructor(reason: string)`
- Errors thrown at boundaries (API routes, service entry points)
- Never swallow errors silently; always propagate or log

**API Error Envelope (observed in `apps/api/src/app.ts`):**

```typescript
interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
```

- Vendor errors (STRATZ, OpenDota) never leak verbatim
- Error codes: `NOT_FOUND`, `RATE_LIMITED`, `VENDOR_ERROR`, `QUOTA_BUDGET`, `VERIFICATION_REQUIRED`
- HTTP status mapped from error code: 404, 429, 502, 503, 403

**Error Classes in Core (`packages/core/src/analysis/analyze.ts`):**

```typescript
export class AnalysisError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "AnalysisError";
  }
}
```

**Validation:**

- Zod schemas at boundaries: `parseOr400(schema, data, reply)` in route handlers
- Invalid request body → 400 response with error envelope
- Type narrowing after validation, not before

## Logging

**Framework:** `console` or Fastify's built-in logger (server-side only)

**Patterns:**

- `request.log.warn()` for informational warnings in routes
- No logging in `packages/core` (pure logic)
- Structured logging when available (Fastify's logger)

## Comments

**When to Comment:**

- Explain **why** a decision was made, not what the code does
- Non-obvious invariants or constraints
- Workarounds for known issues (include issue/decision reference)
- Complex algorithms or domain-specific logic

**JSDoc/TSDoc (observed in codebase):**

- Public functions have `/** ... */` blocks explaining parameters and return
- Do NOT document parameters that are self-explanatory
- Comments explain consequences and edge cases

**Example from `apps/api/src/routes/players.ts`:**

```typescript
const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(10),
});
```

No comment needed—the schema is self-documenting.

**Example where comments help (`packages/core/src/analysis/fixtures.ts`):**

```typescript
/**
 * A "rough game": pos1 with a lost lane (3 laning deaths, low cs@10) and farm
 * below the legend average.
 */
export function makePlayer(...): PlayerPerformance { ... }
```

This explains the fixture's semantic meaning, not its implementation.

## Function Design

**Size:**

- Single responsibility; most functions fit on one screen
- If a function needs a comment explaining "what it does" (not why), split it
- Aim for 10–40 lines; exceptions documented

**Parameters:**

- Positional for required params; destructured objects for optional
- Interface props destructured in function signature

**Example from `packages/ui/src/Button.tsx`:**

```typescript
export function Button({
  children,
  onClick,
  type = "button",
  disabled = false,
  variant = "secondary",
  className = "",
}: ButtonProps) { ... }
```

**Return Values:**

- Typed explicitly (not inferred)
- `undefined` for "not found" or "no result"
- Custom error classes for failures
- Discriminated unions for multiple outcomes (e.g., `{ type: "success"; value: T } | { type: "error"; reason: string }`)

## Module Design

**Exports:**

- Explicit `export` statements, never `export *`
- Organize exports: types first, functions second, constants third
- Barrel files (`index.ts`) re-export a module's public API only

**No Circular Imports:**

- Verify before committing: `find . -name "*.ts" | xargs -I {} sh -c 'grep -H "import.*from.*index" {}' | grep "index.ts" | sort -u`
- Break cycles with interfaces in a separate `types.ts`

**Pure vs. Side-Effecting Modules:**

- `packages/core` is pure (no I/O, no imports from Node/DOM)
- `packages/dota-client` handles all vendor I/O (server-side only)
- `apps/api` composes core + dota-client for business logic
- `apps/web` calls `apps/api` only (never vendors directly)

## React Component Conventions (apps/web, packages/ui)

**Component Files:**

- One component per file (rare exceptions documented)
- Co-locate styles and test: `Button.tsx`, `Button.test.tsx` in same directory
- Import components from `packages/ui` not from sibling directories

**Props Typing:**

- Interface `*Props`: `ButtonProps`, `AccountPanelProps`, etc.
- Destructure in function signature
- Document complex props

**Example from `apps/web/src/components/AccountPanel.tsx`:**

```typescript
export function AccountPanel({
  session,
  steamAccountId,
  onSignedOut,
}: {
  session: Session | null;
  steamAccountId: number | null;
  onSignedOut: () => void;
}) { ... }
```

**State Management:**

- React state for local UI state only: `const [confirming, setConfirming] = useState(false)`
- TanStack Query for server state (cache, deduplication, retries)
- No global store (Redux, Zustand, etc.) unless a concrete need is shown

**Hooks:**

- Hooks from `packages/ui` provide i18n and other shared utilities
- Custom hooks in `src/hooks/` if needed
- Hook names start with `use`: `useUiStrings()`, `useQuery()`

---

_Convention analysis: 2026-08-20_
