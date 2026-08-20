# Testing Patterns

**Analysis Date:** 2026-08-20

## Test Framework

**Runner:**

- vitest ([vitest.config.ts](vitest.config.ts) in each package)
- Version: Latest (specified in root `package.json`)
- Config locations: `apps/api/vitest.config.ts`, `apps/web/vitest.config.ts`, `packages/dota-client/vitest.config.ts`, `packages/ui/vitest.config.ts`

**Assertion Library:**

- Built-in `expect()` from vitest

**Run Commands:**

```bash
pnpm test                  # Run all tests across workspace
pnpm lint                  # Includes typecheck (pnpm lint && pnpm typecheck)
pnpm test:e2e              # Declared but not implemented (AUDIT note 2026-08-16)
```

**Per-package test:**

```bash
cd packages/core && pnpm test
cd apps/api && pnpm test
cd apps/web && pnpm test
```

## Test Configuration

**Shared Configuration (`apps/api/vitest.config.ts`):**

```typescript
export default defineConfig({
  test: {
    fileParallelism: false, // Share database; sequential file execution
    testTimeout: 30_000, // Measured runtime 3–12s; 5s default tips under turbo
  },
});
```

**Web-Specific Configuration (`apps/web/vitest.config.ts`):**

```typescript
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom", // DOM testing
    globals: true, // Enables Testing Library's afterEach(cleanup)
    setupFiles: ["./src/test/setup.ts"], // Global setup for Testing Library
    testTimeout: 30_000, // Same reasoning as API
  },
});
```

**Why These Settings:**

- `fileParallelism: false` — Multiple suites share the dev database; parallel files truncate fixtures mid-assertion
- `testTimeout: 30_000` — vitest's 5s default governs tests with actual runtimes of 3–12s; turbo running 6 packages in parallel can cause timeouts on legitimate tests, not hangs
- `globals: true` — Registers vitest's `describe`, `it`, `expect` globally; more importantly, Testing Library registers its own `afterEach(cleanup)` automatically

## Test File Organization

**Location (Co-location Pattern):**

- Test files live next to source: `src/file.ts` + `src/file.test.ts`
- Fixtures and test utilities in `src/test/` directory
- Test database assumed to be dev database (shared and reset per test)

**Directory Structure Example:**

```
apps/web/
├── src/
│   ├── components/
│   │   ├── AccountPanel.tsx
│   │   ├── AccountPanel.test.tsx
│   │   └── ...
│   ├── test/
│   │   ├── setup.ts              # Global setup
│   │   ├── renderWithProviders.tsx  # Test utility
│   │   └── ...
│   ├── App.tsx
│   └── App.test.tsx
├── vitest.config.ts
└── package.json
```

**Naming:**

- Test files: `.test.ts` or `.test.tsx` suffix
- Describe blocks: component name or feature name
- Test cases: plain English, starting with lowercase

## Test Structure

**Suite Organization (observed pattern from `apps/api/src/budget/callBudget.test.ts`):**

```typescript
import { describe, expect, it } from "vitest";
import { createMemoryCallBudget } from "./callBudget";

/**
 * TSDoc explaining what the suite tests and why.
 */
describe("createMemoryCallBudget", () => {
  it("reports 0 used before anything is spent — an empty counter is not a miss", async () => {
    const budget = createMemoryCallBudget(
      { stratz: 100, opendota: 100 },
      () => NOON,
    );
    expect(await budget.used("stratz")).toBe(0);
  });

  it("counts only the calls of the current UTC day", async () => {
    // Inline comments explain non-obvious logic
    let now = NOON;
    const budget = createMemoryCallBudget(
      { stratz: 100, opendota: 100 },
      () => now,
    );

    await budget.consume("stratz");
    expect(await budget.used("stratz")).toBe(1);

    // Quotas reset at midnight UTC
    now = NOON + DAY_MS;
    expect(await budget.used("stratz")).toBe(0);
  });
});
```

**Patterns:**

- `describe()` groups related tests
- `it()` states one assertion (though multiple related assertions OK)
- Comments explain why a test matters, not what it does
- Descriptive test names; avoid "test X" or "should work"

**Setup & Teardown:**

```typescript
import { beforeEach, afterAll, describe, expect, it } from "vitest";

describe("DELETE /api/account", () => {
  const db = createDb(databaseUrl!);

  beforeEach(async () => {
    await wipe();  // Clean state before each test
  });

  afterAll(async () => {
    await wipe();
    await db.$client.end();  // Close connections
  });

  it("erases the session's own account", async () => { ... });
});
```

## Mocking

**Framework:** `vi.*` from vitest

**Module Mocking Pattern (observed in `apps/web/src/App.routes.test.tsx`):**

```typescript
import * as api from "../api";

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchRecentMatches: vi.fn(),
  requestReport: vi.fn(),
  fetchProgress: vi.fn(),
  // ... mock only what the test overrides
}));

beforeEach(() => {
  vi.clearAllMocks(); // Clear call history
  vi.mocked(api.fetchRecentMatches).mockResolvedValue({/* ... */});
});

it("does something with the mocked API", async () => {
  // Test code
  expect(api.fetchRecentMatches).not.toHaveBeenCalled();
  expect(api.fetchRecentMatches).toHaveBeenCalledWith(/* args */);
});
```

**Key Patterns:**

- Mock at the module boundary, not at transport level
- Spread the original module and override only what's needed
- Call `vi.clearAllMocks()` in `beforeEach()` to reset call history
- Use `vi.mocked(fn)` to get the mock's type for assertions

**What to Mock:**

- External APIs and vendor calls (STRATZ, OpenDota)
- File I/O, database operations (unless testing the real thing)
- Time-dependent code: `vi.useFakeTimers()`, `vi.useRealTimers()`

**What NOT to Mock:**

- Core business logic (test it directly)
- React components in component tests (unless a child component)
- Pure utility functions

**Example from `apps/web/src/components/AccountPanel.test.tsx`:**

```typescript
vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  deleteMyAccount: vi.fn(),
  forgetSession: vi.fn(),
}));

it("offers Steam sign-in when nobody has signed in", () => {
  renderWithProviders(
    <AccountPanel
      session={null}
      steamAccountId={null}
      onSignedOut={vi.fn()}
    />,
  );
  const link = screen.getByRole("link", { name: "Увійти через Steam" });
  expect(link).toHaveAttribute("href", "/api/auth/steam/login");
});
```

## Fixtures and Factories

**Test Data (observed in `packages/core/src/analysis/fixtures.ts`):**

```typescript
export function makePlayer(
  overrides: Partial<PlayerPerformance> = {},
): PlayerPerformance {
  return {
    steamAccountId: TARGET_STEAM_ID,
    heroId: 1,
    isRadiant: true,
    won: false,
    role: "pos1",
    kills: 8,
    deaths: 9,
    // ... defaults
    ...overrides,
  };
}

export function makePlayerWithDeaths(
  count: number,
  overrides: Partial<PlayerPerformance> = {},
): PlayerPerformance {
  const laning = [250, 380, 545].slice(0, count);
  const later = Array.from(
    { length: Math.max(0, count - laning.length) },
    (_, i) => 700 + i * 140,
  );
  return makePlayer({
    deaths: count,
    deathTimes: [...laning, ...later],
    ...overrides,
  });
}
```

**Location:**

- `packages/core/src/analysis/fixtures.ts` — Domain fixtures (Match, Player, etc.)
- `apps/web/src/test/setup.ts` — Testing Library setup
- `apps/web/src/test/renderWithProviders.tsx` — React rendering utility

**Pattern:**

- Factory functions with defaults and override argument
- Overrides are `Partial<T>` merged with defaults
- Factories document their semantic meaning in JSDoc

## Rendering React Components

**Utility (`apps/web/src/test/renderWithProviders.tsx`):**

```typescript
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";

export function renderWithProviders(ui: ReactElement): RenderResult {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,        // No retries in tests
        gcTime: 0,           // No cache carry-over between tests
      }
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      {ui}
    </QueryClientProvider>,
  );
}
```

**Pattern:**

- Wrap component in the same providers as the app
- Disable retries so tests see error states immediately
- Disable cache so tests don't inherit data from previous tests

**Usage:**

```typescript
it("shows an error state", async () => {
  vi.mocked(api.fetchRecentMatches).mockRejectedValue(new Error("Network error"));
  renderWithProviders(<RecentMatches />);

  // Component is loading — wait for error
  await waitFor(() => {
    expect(screen.getByText(/Network error/)).toBeInTheDocument();
  });
});
```

## Query Testing with React Query

**Pattern (observed in component tests):**

```typescript
import { useQuery } from "@tanstack/react-query";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.fetchMyCoverage).mockResolvedValue({
    windowDays: 60,
    entitled: false,
  });
});

it("asks before erasing", async () => {
  const user = userEvent.setup();
  renderWithProviders(<AccountPanel {...props} />);

  // Component's query loads here; `renderWithProviders` has retry: false
  await waitFor(() => {
    expect(screen.getByRole("button", { name: "Видалити" })).toBeInTheDocument();
  });

  await user.click(screen.getByRole("button", { name: "Видалити" }));
  expect(screen.getByText(/Скасувати неможливо/)).toBeInTheDocument();
});
```

## Assertions (Testing Library)

**Use Accessible Queries Only:**

- `getByRole(role, { name: "..." })` — Most important
- `getByLabelText("...")` — For form inputs
- `getByText("...", { exact: false })` — For visible text
- **Never** `getByTestId()`, `querySelector()`, or CSS class selectors

**Example from `apps/web/src/components/AccountPanel.test.tsx`:**

```typescript
it("offers Steam sign-in when nobody has signed in", () => {
  renderWithProviders(<AccountPanel {...props} />);

  const link = screen.getByRole("link", { name: "Увійти через Steam" });
  expect(link).toHaveAttribute("href", "/api/auth/steam/login");
});

it("asks before erasing, and says what survives", async () => {
  const user = userEvent.setup();
  renderWithProviders(<AccountPanel {...props} />);

  await user.click(screen.getByRole("button", { name: "Видалити" }));

  expect(screen.getByText(/Скасувати неможливо/)).toBeInTheDocument();
  expect(screen.getByText(/Кешовані матчі лишаться/)).toBeInTheDocument();
});
```

**Why Accessible Queries:**

- Guarantee the component is keyboard-reachable and labeled
- Tests survive markup changes
- Coincidentally makes the component accessible by construction

## API Route Testing

**Pattern (observed in `apps/api/src/routes/accountRoutes.test.ts`):**

```typescript
import { describe, expect, it, beforeEach, afterAll } from "vitest";
import { buildApp } from "../app";

describe("DELETE /api/account", () => {
  const app = buildApp({ sessions: store, db });

  beforeEach(async () => {
    await wipe(); // Clean database
  });

  afterAll(async () => {
    await wipe();
    await db.$client.end();
  });

  it("refuses without a session at all", async () => {
    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
    });
    expect(response.statusCode).toBe(401);
  });

  it("refuses a session nobody verified", async () => {
    await seed(ACCOUNT);
    const session = await store.create(ACCOUNT); // Unverified

    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe("VERIFICATION_REQUIRED");
    expect(await rowsFor(ACCOUNT)).toBe(1); // Data not deleted
  });

  it("erases the session's own account", async () => {
    await seed(ACCOUNT);
    const session = await store.create(ACCOUNT, { verifiedAt: new Date() });

    const response = await app.inject({
      method: "DELETE",
      url: "/api/account",
      headers: { authorization: `Bearer ${session.token}` },
    });

    expect(response.statusCode).toBe(200);
    expect(await rowsFor(ACCOUNT)).toBe(0);
  });
});
```

**Pattern Breakdown:**

1. Build app once (shared for all tests)
2. Wipe database in `beforeEach()` and `afterAll()`
3. Seed minimal test data with helper functions
4. Use `app.inject()` to simulate HTTP requests
5. Assert HTTP status, response envelope, and side effects (database state)

## Async Testing

**Pattern:**

```typescript
it("handles async operations", async () => {
  const budget = createMemoryCallBudget({ stratz: 100 }, () => NOW);

  await budget.consume("stratz");
  expect(await budget.used("stratz")).toBe(1);
});

it("waits for query to load", async () => {
  renderWithProviders(<MyComponent />);

  await waitFor(() => {
    expect(screen.getByText("Loaded")).toBeInTheDocument();
  });
});
```

## Error Testing

**Pattern:**

```typescript
it("throws AnalysisError when bracket is unknown", () => {
  expect(() => {
    analyzeMatch({
      match: makeMatch(),
      steamAccountId: TARGET_STEAM_ID,
      bracket: "unknown" as any, // Force invalid type
      role: "pos1",
      benchmark: makeBenchmark(),
    });
  }).toThrow(AnalysisError);
});

it("returns error response for invalid input", async () => {
  const response = await app.inject({
    method: "GET",
    url: "/api/players/invalid/matches",
  });
  expect(response.statusCode).toBe(400);
  expect(response.json().error.code).toBe("INVALID_REQUEST");
});
```

## Coverage

**Requirements:** None explicitly enforced

**View Coverage:**

```bash
vitest run --coverage
```

**Current State:** Coverage tooling configured but not enforced by CI; tests are extensive but a formal floor is not set.

## Test Types

**Unit Tests:**

- Scope: Single function or small module
- Location: `packages/core/src/**/*.test.ts`
- Approach: Test pure functions with fixtures, no mocks
- Example: `benchmark.test.ts`, `damageSummary.test.ts`, `analyze.test.ts`

**Integration Tests:**

- Scope: Multiple modules working together, often with database
- Location: `apps/api/src/routes/**/*.test.ts`
- Approach: Real database, mocked vendors, full request/response cycle
- Example: `accountRoutes.test.ts`, `callBudget.test.ts`

**Component Tests:**

- Scope: React component rendering and interaction
- Location: `apps/web/src/**/*.test.tsx`
- Approach: `renderWithProviders()`, real React Query state, mocked API module
- Example: `AccountPanel.test.tsx`, `App.routes.test.tsx`

**E2E Tests:**

- Status: Not implemented (Playwright not configured, measured 2026-08-16)
- Command `pnpm test:e2e` exists but runs no tests and exits green
- Tracked in BACKLOG as Phase-1 gate

## Common Testing Patterns

**Testing TanStack Query states:**

```typescript
it("shows loading, then success", async () => {
  vi.mocked(api.fetchMetrics).mockImplementation(() =>
    new Promise(resolve => setTimeout(() => resolve({ ... }), 100))
  );

  renderWithProviders(<MetricsComponent />);

  // Loading state
  expect(screen.getByText("Loading...")).toBeInTheDocument();

  // Success state
  await waitFor(() => {
    expect(screen.getByText("Metrics loaded")).toBeInTheDocument();
  });
});
```

**Testing Database Operations:**

```typescript
it("deletes and confirms deletion", async () => {
  await seed(ACCOUNT);
  expect(await rowsFor(ACCOUNT)).toBe(1);

  const response = await app.inject({
    method: "DELETE",
    url: "/api/account",
    headers: { authorization: `Bearer ${verifiedToken}` },
  });

  expect(response.statusCode).toBe(200);
  expect(await rowsFor(ACCOUNT)).toBe(0); // Verify deletion
});
```

**Testing Error Boundaries:**

```typescript
it("shows error when query fails", async () => {
  vi.mocked(api.fetchData).mockRejectedValue(new Error("API failed"));

  renderWithProviders(<DataComponent />);

  await waitFor(() => {
    expect(screen.getByText(/API failed/)).toBeInTheDocument();
  });
});
```

---

_Testing analysis: 2026-08-20_
