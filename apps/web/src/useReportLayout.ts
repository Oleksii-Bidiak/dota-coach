import type { ReportLayout } from "@dotacoach/ui";
import { useSyncExternalStore } from "react";

/**
 * Tailwind's own `sm` breakpoint — 40rem, 640px — the same boundary
 * `AppShell`'s existing `sm:px-8` already draws. Named here as one raw
 * value, rather than duplicated as a magic number, so the app and this hook
 * cannot drift apart (SPEC-0083 § Mobile contract: "the boundary does not
 * move"). `min-width` rather than `max-width` because the predicate is
 * INCLUSIVE-ABOVE: a width of exactly 640px must resolve to `"wide"`.
 */
const WIDE_QUERY = "(min-width: 640px)";

/**
 * `window.matchMedia` is undefined in a first-paint or jsdom environment
 * (jsdom does not implement it at all — verified against this repo's own
 * `node_modules/jsdom`, not assumed). Every read below goes through this
 * guard so the pre-measurement/missing-API case resolves to `"wide"`
 * without ever throwing, per SPEC-0083's own "pre-measurement state" clause.
 */
function getMediaQueryList(): MediaQueryList | undefined {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return undefined;
  }
  return window.matchMedia(WIDE_QUERY);
}

function subscribe(callback: () => void): () => void {
  const mql = getMediaQueryList();
  if (mql === undefined) return () => {};
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getSnapshot(): ReportLayout {
  const mql = getMediaQueryList();
  return mql === undefined || mql.matches ? "wide" : "phone";
}

const getServerSnapshot = (): ReportLayout => "wide";

/**
 * The ONE place in this app — and in the whole workspace — that measures a
 * viewport (SPEC-0083 § Mobile contract). `packages/ui` bans platform APIs
 * (`packages/ui/CLAUDE.md`: no `window`, no `document`), so a media query
 * can only be read here and handed down as the `ReportLayout` prop every
 * report band takes. A SECOND measurement site anywhere in this workspace
 * is the platform boundary leaking back — `01.2-10-PLAN.md`'s own
 * acceptance criteria grep for exactly one call site of `matchMedia`
 * outside test files.
 *
 * Subscribed through `useSyncExternalStore` rather than an effect-plus-state
 * pair, so React owns the subscription lifecycle directly: no risk of a
 * stale closure, and the unsubscribe on unmount is guaranteed by the API
 * rather than by remembering to write a cleanup function correctly.
 *
 * This is a Vite SPA with no SSR, so `getServerSnapshot` is never actually
 * exercised outside `useSyncExternalStore`'s own required signature; it
 * mirrors the client's pre-measurement default (`"wide"`) rather than
 * introducing a second answer.
 */
export function useReportLayout(): ReportLayout {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
