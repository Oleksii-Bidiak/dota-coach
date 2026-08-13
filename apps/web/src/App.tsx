import { lazy, Suspense, useState } from "react";

import { AccountProvider, useAccount } from "./account";
import { currentSession } from "./api";
import { AccountPanel } from "./components/AccountPanel";
import { AdminConsole } from "./components/AdminConsole";
import { CurriculumView } from "./components/CurriculumView";
import { FeedbackBox } from "./components/FeedbackBox";
import { FocusCatalog } from "./components/FocusCatalogView";
import { Loading } from "./components/Notices";
import { PrivacyNote } from "./components/PrivacyNote";
import { LocaleProvider, useLocale, useUiStrings } from "./i18n";
import { MatchReportView } from "./match/MatchReportView";
import { DESIGN_PREVIEW_ENABLED, useHashRoute } from "./routing";
import { MatchPicker } from "./surfaces/MatchPicker";
import { PeriodSection } from "./surfaces/PeriodSection";
import { ProgressSection } from "./surfaces/ProgressSection";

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

/** УКР/ENG switch — chrome flips instantly, report text keeps its language. */
function LocaleToggle() {
  const t = useUiStrings();
  const { locale, setLocale } = useLocale();
  return (
    <div
      role="group"
      aria-label={t.localeSwitch}
      className="flex gap-1 border border-hairline-hi p-0.5 text-xs font-semibold"
    >
      {(["uk", "en"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          onClick={() => setLocale(option)}
          className={`px-2 py-1 uppercase transition ${
            locale === option ? "bg-raised text-hi" : "text-muted hover:text-hi"
          }`}
        >
          {option === "uk" ? "укр" : "eng"}
        </button>
      ))}
    </div>
  );
}

function AppContent() {
  const t = useUiStrings();
  const {
    session,
    steamAccountId,
    storyForReport,
    setStoryForReport,
    signOut,
  } = useAccount();
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-4 py-10 text-hi">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-verdict-min text-hi">DotaCoach</h1>
          <p className="mt-1 text-muted">{t.tagline}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* The only way into the curriculum, and the only thing on this
              screen a signed-out visitor can use (SPEC-0016). */}
          <a
            href="#/learn"
            className="text-sm text-accent hover:text-accent-hover"
          >
            {t.learnNav}
          </a>
          {steamAccountId !== null && (
            <a
              href="#/focus"
              className="text-sm text-accent hover:text-accent-hover"
            >
              {t.focusNav}
            </a>
          )}
          <LocaleToggle />
        </div>
      </header>

      <MatchPicker
        steamAccountId={steamAccountId}
        selectedMatchId={selectedMatchId}
        onPick={(matchId, story) => {
          setStoryForReport(story);
          setSelectedMatchId(matchId);
        }}
      />

      <ProgressSection steamAccountId={steamAccountId} />

      <MatchReportView
        steamAccountId={steamAccountId}
        matchId={selectedMatchId}
        storyForReport={storyForReport}
      />

      <PeriodSection steamAccountId={steamAccountId} />

      {/* Feedback needs a session, and a session appears with the account
          (SPEC-0008 — shown once a Steam account is set). */}
      {steamAccountId !== null && (
        <FeedbackBox steamAccountId={steamAccountId} />
      )}

      <AccountPanel
        session={session}
        steamAccountId={steamAccountId}
        onSignedOut={signOut}
      />

      {/* Always visible: a privacy note a tester has to hunt for is not a
          privacy note (SPEC-0010). */}
      <PrivacyNote />
    </main>
  );
}

/**
 * The curriculum screen (SPEC-0016). Its own shell rather than a section of
 * `AppContent`: it is reachable while signed out, and every query in
 * `AppContent` is gated on an account.
 */
function CurriculumShell({ topicId }: { topicId?: string }) {
  const t = useUiStrings();
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-10 text-hi">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-verdict-min text-hi">
            {t.learnHeading}
          </h1>
          <a
            href="#/"
            className="mt-1 inline-block text-sm text-accent hover:text-accent-hover"
          >
            {t.learnBackToApp}
          </a>
        </div>
        <LocaleToggle />
      </header>
      <CurriculumView topicId={topicId} />
    </main>
  );
}

/**
 * The focus catalog screen (SPEC-0017 §G). Behind sign-in, unlike the
 * curriculum: a goal is a measured target, and there is nothing to measure it
 * against without the player's own games.
 */
function FocusShell() {
  const t = useUiStrings();
  const session = currentSession();
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 px-4 py-10 text-hi">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-verdict-min text-hi">
            {t.focusTitle}
          </h1>
          <a
            href="#/"
            className="mt-1 inline-block text-sm text-accent hover:text-accent-hover"
          >
            {t.focusBackToApp}
          </a>
        </div>
        <LocaleToggle />
      </header>
      {session === null ? (
        <p className="text-sm text-muted">{t.focusSignedOut}</p>
      ) : (
        <FocusCatalog steamAccountId={session.steamAccountId} />
      )}
    </main>
  );
}

function RoutedApp() {
  const route = useHashRoute();
  if (route.name === "admin") {
    return (
      <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-4 py-10 text-hi">
        <h1 className="font-serif text-verdict-min text-hi">
          DotaCoach · оператор
        </h1>
        <AdminConsole />
      </main>
    );
  }
  if (route.name === "design" && DesignPreview !== null) {
    return (
      <Suspense fallback={<Loading>design preview…</Loading>}>
        <DesignPreview />
      </Suspense>
    );
  }
  if (route.name === "focus") return <FocusShell />;
  if (route.name === "learn") return <CurriculumShell />;
  if (route.name === "topic")
    return <CurriculumShell topicId={route.topicId} />;
  return <AppContent />;
}

export function App() {
  return (
    <LocaleProvider>
      <AccountProvider>
        <RoutedApp />
      </AccountProvider>
    </LocaleProvider>
  );
}
