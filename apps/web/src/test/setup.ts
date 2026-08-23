import "@testing-library/jest-dom/vitest";

/**
 * Global test setup. Testing Library registers its own `afterEach(cleanup)`
 * when vitest runs with `globals: true` (see vitest.config.ts) — which is why
 * no component test declares one any more.
 */

/**
 * jsdom does not implement layout, so `window.scrollTo` throws "Not
 * implemented" and logs to stderr on every call (SPEC-0083's
 * `useScrollResetOnRoute` calls it on a route change, which any test that
 * navigates now exercises). A no-op default keeps that noise out of every
 * test that does not care about scrolling; a test that DOES care
 * (`routing.test.ts`) overrides it with its own `vi.fn()` to assert on.
 */
window.scrollTo = () => {};
