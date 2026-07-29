import { useEffect, useState } from "react";

/**
 * Where the app is (SPEC-0016 §A). A hash router rather than a dependency:
 * four screens want a route and the alternative was a third ternary in
 * `App.tsx`, which is how a router gets written by accident.
 */
export type Route =
  | { name: "app" }
  | { name: "admin" }
  | { name: "learn" }
  | { name: "topic"; topicId: string }
  | { name: "focus" };

const TOPIC_PATTERN = /^#\/learn\/([a-z0-9-]+)$/;

/**
 * Resolve a fragment to a route. Pure — the hook below owns the subscription.
 *
 * **An unrecognised fragment is the default route, and there is no 404.** The
 * fragment is a credential transport, not only a location: a Steam sign-in
 * comes back as `#code=<…>`, which `AppContent` exchanges and then erases. A
 * router that rendered "unknown route" would put an error page in the middle
 * of a *successful* sign-in.
 *
 * `#admin` keeps its legacy spelling alongside `#/admin`: it is documented in
 * SPEC-0011 and `docs/RUNBOOK.md` and lives in the operator's bookmarks. The
 * hash is still not a security boundary — `OPERATOR_TOKEN` is.
 */
export function parseHashRoute(hash: string): Route {
  if (hash === "#admin" || hash === "#/admin") return { name: "admin" };
  if (hash === "#/learn") return { name: "learn" };
  if (hash === "#/focus") return { name: "focus" };
  const topicId = TOPIC_PATTERN.exec(hash)?.[1];
  if (topicId !== undefined) return { name: "topic", topicId };
  return { name: "app" };
}

/**
 * The current route, kept in step with the address bar.
 *
 * Subscribing to `hashchange` is a deliberate behaviour change to the shipped
 * operator screen (SPEC-0016 §A): `App()` used to read the hash during render,
 * so editing the fragment did nothing until a reload.
 */
export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() =>
    parseHashRoute(typeof window === "undefined" ? "" : window.location.hash),
  );
  useEffect(() => {
    const sync = () => setRoute(parseHashRoute(window.location.hash));
    window.addEventListener("hashchange", sync);
    // The fragment can change between first render and this effect running —
    // the sign-in exchange erases `#code=` with replaceState, which fires no
    // hashchange event.
    sync();
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return route;
}
