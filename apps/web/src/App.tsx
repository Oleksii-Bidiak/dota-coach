import { lazy, Suspense } from "react";

import { AccountProvider } from "./account";
import { AdminConsole } from "./components/AdminConsole";
import { CurriculumView } from "./components/CurriculumView";
import { Loading } from "./components/Notices";
import { LocaleProvider, useUiStrings } from "./i18n";
import { MatchPage } from "./match/MatchPage";
import { RoomPage } from "./room/RoomPage";
import {
  DESIGN_PREVIEW_ENABLED,
  useHashRoute,
  useScrollResetOnRoute,
} from "./routing";
import { Shell } from "./Shell";
import { MatchesSurface } from "./surfaces/MatchesSurface";
import { ProgressSurface } from "./surfaces/ProgressSurface";
import { SubscriptionSurface } from "./surfaces/SubscriptionSurface";
import { ThemeProvider } from "./theme";

/**
 * The ternary is load-bearing and was measured, not assumed. A bare
 * `lazy(() => import(…))` still emits a chunk in a production build — the first
 * attempt shipped `DesignPreview-*.js`, mock numbers and all, unreachable but
 * present and greppable. Guarding the call site on `import.meta.env.DEV` lets
 * Rollup fold the branch away, so the module is not in `dist` at all.
 * `design/route.test.ts` re-checks this against the real bundle.
 */
const DesignPreview = DESIGN_PREVIEW_ENABLED
  ? lazy(() =>
      import("./design/DesignPreview").then((m) => ({
        default: m.DesignPreview,
      })),
    )
  : null;

/**
 * The curriculum (SPEC-0016). It rides the shell like everything else but is
 * NOT a surface — it is the one thing a signed-out visitor uses, so it is a
 * link in the rail and nothing in the surface row is marked current.
 */
function CurriculumScreen({ topicId }: { topicId?: string }) {
  const t = useUiStrings();
  return (
    <Shell screenName={t.learnHeading}>
      <CurriculumView topicId={topicId} />
    </Shell>
  );
}

/**
 * The operator console (SPEC-0011). Deliberately outside the shell as well as
 * outside the dictionary: its audience is one person, and product navigation on
 * an operator screen is an invitation to click into the product mid-ingest.
 */
function AdminScreen() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1080px] flex-col gap-8 px-4 py-10 text-hi sm:px-8">
      <h1 className="font-serif text-verdict-min text-hi">
        DotaCoach · оператор
      </h1>
      <AdminConsole />
    </main>
  );
}

function RoutedApp() {
  const route = useHashRoute();
  // Installed once, here, next to the route it reads (SPEC-0083, REPORT-04):
  // a view switch on the match page must not leave the reader mid-page.
  useScrollResetOnRoute(route);
  if (route.name === "admin") return <AdminScreen />;
  if (route.name === "design" && DesignPreview !== null) {
    return (
      <Suspense fallback={<Loading>design preview…</Loading>}>
        <DesignPreview />
      </Suspense>
    );
  }
  if (route.name === "learn") return <CurriculumScreen />;
  if (route.name === "topic")
    return <CurriculumScreen topicId={route.topicId} />;
  if (route.name === "match")
    return <MatchPage matchId={route.matchId} viewId={route.viewId} />;
  // An addressed page, not a surface (SPEC-0073) — a guest's room link works
  // with no session and nothing in the surface row is marked current.
  if (route.name === "room") return <RoomPage token={route.token} />;
  if (route.name === "surface" && route.surface === "progress")
    return <ProgressSurface />;
  if (route.name === "surface" && route.surface === "subscription")
    return <SubscriptionSurface />;
  // Including `#/design` in a production build, where the preview is folded
  // out: the default surface is the answer to every unrecognised fragment.
  return <MatchesSurface />;
}

export function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <AccountProvider>
          <RoutedApp />
        </AccountProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}
