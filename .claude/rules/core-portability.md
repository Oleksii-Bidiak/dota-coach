---
description: Conventions for the framework-agnostic domain core. Loads when working in packages/core.
globs: packages/core/**/*.{ts,tsx}
---

# packages/core — portability rules

`core` is the seam that lets us add desktop (Tauri) and mobile (React Native)
later without rewriting business logic. Keep it pure.

- **No** imports from `node:*`, `fs`, `path`, `process`, or any Node-only API.
- **No** DOM (`window`, `document`, `localStorage`) and **no** React.
- **No** direct network calls. Define interfaces (ports) here; implement them
  (adapters) in `apps/api` or `packages/dota-client`.
- Pure functions and plain data in, plain data out. Deterministic where possible
  so logic is unit-testable without mocks.
- Domain types (Match, PlayerPerformance, CoachInsight, DraftState, Drill) live
  here and are the shared vocabulary across web/api/mobile/desktop.
- 100% of new logic here ships with vitest unit tests.

If a task needs I/O, the data-fetching, or platform APIs, it does **not** belong
in core — put the interface here and the implementation in the consuming app.
