import "@testing-library/jest-dom/vitest";

/**
 * Global test setup. Testing Library registers its own `afterEach(cleanup)`
 * when vitest runs with `globals: true` (see vitest.config.ts) — which is why
 * no component test declares one any more.
 */
