import { PLAYER_STORY_MAX_CHARS } from "@dotacoach/core";
import { Button, Card, SectionHeading } from "@dotacoach/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import {
  ApiError,
  currentSession,
  exchangeSteamCode,
  type Session,
  fetchProgress,
  fetchRecentMatches,
  requestPeriodReport,
  requestReport,
} from "./api";
import { AccountPanel } from "./components/AccountPanel";
import { AdminConsole } from "./components/AdminConsole";
import { CurriculumView } from "./components/CurriculumView";
import { FocusCatalog } from "./components/FocusCatalogView";
import { FeedbackBox } from "./components/FeedbackBox";
import { DamageSection } from "./components/DamageSection";
import { FreezeFramesSection } from "./components/FreezeFramesSection";
import { MatchList } from "./components/MatchList";
import { PeriodReportView } from "./components/PeriodReportView";
import { PrivacyNote } from "./components/PrivacyNote";
import { ProgressView } from "./components/ProgressView";
import { ReportView } from "./components/ReportView";
import { LocaleProvider, useLocale, useUiStrings } from "./i18n";
import { DESIGN_PREVIEW_ENABLED, useHashRoute } from "./routing";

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

function ErrorNote({ error }: { error: unknown }) {
  const t = useUiStrings();
  const message = error instanceof ApiError ? error.message : t.errorFallback;
  // The surface is a Card rather than a hand-rolled copy of one: this note used
  // to re-declare the negative tone inline, which is exactly how two warnings
  // end up different colours (.claude/rules/frontend.md). The wrapper carries
  // the role, per the documented pattern for elements packages/ui must not know
  // about.
  return (
    <div role="alert">
      <Card tone="negative" className="text-copy-sm text-negative">
        {message}
      </Card>
    </div>
  );
}

/**
 * A wait the app is doing, announced rather than only drawn. A polite live
 * region is what makes a screen reader say "Analyzing the match…" instead of
 * going quiet until the report appears.
 */
function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" aria-live="polite" className="text-muted">
      {children}
    </p>
  );
}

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
  const { locale } = useLocale();
  const [steamAccountId, setSteamAccountId] = useState<number | null>(null);
  // Owned here so the panel re-renders when the sign-in completes: the
  // exchange resolves AFTER first paint, and a component reading storage at
  // mount would show the sign-in button to someone already signed in.
  const [session, setSession] = useState<Session | null>(currentSession);
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  // SPEC-0018: the optional self-assessment. The draft is live in the
  // textarea; the SNAPSHOT is frozen at match-pick time so later typing
  // never mutates an in-flight or cached report request.
  const [storyDraft, setStoryDraft] = useState("");
  const [storyForReport, setStoryForReport] = useState<string | undefined>(
    undefined,
  );
  // null = not requested; refresh increments run and forces a re-ingest.
  const [periodRun, setPeriodRun] = useState<{
    run: number;
    refresh: boolean;
  } | null>(null);

  // A Steam sign-in comes back as a one-time code in the fragment. Exchange
  // it for the token, then replace the history entry so the code does not
  // linger in the URL bar or in a bookmark.
  useEffect(() => {
    const code = /^#code=(.+)$/.exec(window.location.hash)?.[1];
    if (code === undefined) return;
    window.history.replaceState(null, "", window.location.pathname);
    let decoded: string;
    try {
      decoded = decodeURIComponent(code);
    } catch {
      // A malformed fragment must not throw out of the effect — that unmounts
      // the whole tree and the user gets a blank page from a bad link.
      return;
    }
    void exchangeSteamCode(decoded).then(
      (signedIn) => {
        setSession(signedIn);
        setSteamAccountId(signedIn.steamAccountId);
      },
      () => {
        // A spent or expired code is not an error worth a banner: the user
        // simply is not signed in, and the sign-in button is right there.
      },
    );
  }, []);

  // A verified session survives a reload; pick the account back up from it.
  useEffect(() => {
    const stored = currentSession();
    if (stored?.verifiedAt !== undefined) {
      setSession(stored);
      setSteamAccountId(stored.steamAccountId);
    }
  }, []);

  const matches = useQuery({
    queryKey: ["matches", steamAccountId],
    queryFn: () => fetchRecentMatches(steamAccountId!),
    enabled: steamAccountId !== null,
  });

  // A report is deterministic for a given match, so useQuery (cached per
  // match, no refetch churn) fits better than a mutation. 4xx answers are
  // final — retrying them would only spend vendor quota.
  // Locale is part of the key: a stored report is served as-is, but a FRESH
  // match generates in the active language.
  const report = useQuery({
    queryKey: ["report", steamAccountId, selectedMatchId, locale],
    queryFn: () =>
      requestReport(steamAccountId!, selectedMatchId!, locale, storyForReport),
    enabled: steamAccountId !== null && selectedMatchId !== null,
    retry: false,
  });

  // The SPEC-0018 escape hatch is a MUTATION, not a query flag: `regenerate`
  // spends an LLM call and inserts a row, and a flag inside an
  // auto-revalidated useQuery would re-fire on window focus or a locale
  // toggle with no user action (code review, 2026-08-03). A mutation fires
  // exactly once per click; the read query stays regenerate-free forever.
  const queryClient = useQueryClient();
  const regenerateReport = useMutation({
    mutationFn: () =>
      requestReport(
        steamAccountId!,
        selectedMatchId!,
        locale,
        storyForReport,
        true,
      ),
    onSuccess: (served) => {
      queryClient.setQueryData(
        ["report", steamAccountId, selectedMatchId, locale],
        served,
      );
    },
  });

  const progress = useQuery({
    queryKey: ["progress", steamAccountId, locale],
    queryFn: () => fetchProgress(steamAccountId!, locale),
    enabled: steamAccountId !== null,
    retry: false,
  });

  // A fresh report can set a new focus — the tracked one must follow.
  const reportUpdatedAt = report.isSuccess ? report.dataUpdatedAt : null;
  const refetchProgress = progress.refetch;
  useEffect(() => {
    if (reportUpdatedAt !== null) void refetchProgress();
  }, [reportUpdatedAt, refetchProgress]);

  const period = useQuery({
    queryKey: ["period", steamAccountId, periodRun?.run, locale],
    queryFn: () =>
      requestPeriodReport(steamAccountId!, {
        refresh: periodRun!.refresh,
        locale,
      }),
    enabled: steamAccountId !== null && periodRun !== null,
    retry: false,
  });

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

      {matches.isError && <ErrorNote error={matches.error} />}
      {matches.isLoading && <Loading>{t.loadingMatches}</Loading>}
      {matches.isSuccess && (
        <section
          aria-label={t.regionMatchPicker}
          className="flex flex-col gap-3"
        >
          <SectionHeading>{t.pickMatch}</SectionHeading>
          <label className="flex flex-col gap-1 text-sm text-body">
            {t.storyLabel}
            <textarea
              value={storyDraft}
              onChange={(event) => setStoryDraft(event.target.value)}
              maxLength={PLAYER_STORY_MAX_CHARS}
              rows={3}
              placeholder={t.storyPlaceholder}
              className="border border-hairline-hi bg-panel p-2 text-hi placeholder:text-dim"
            />
          </label>
          <MatchList
            matches={matches.data}
            selectedMatchId={selectedMatchId}
            onSelect={(matchId) => {
              const story = storyDraft.trim();
              setStoryForReport(story === "" ? undefined : story);
              setSelectedMatchId(matchId);
            }}
          />
        </section>
      )}

      {steamAccountId !== null && (
        <section
          aria-label={t.regionProgress}
          className="flex flex-col gap-3 border-t border-hairline pt-6"
        >
          <SectionHeading>{t.progressHeading}</SectionHeading>
          {progress.isError && <ErrorNote error={progress.error} />}
          {progress.isLoading && <Loading>{t.progressLoading}</Loading>}
          {progress.isSuccess && <ProgressView progress={progress.data} />}
        </section>
      )}

      {report.isError && <ErrorNote error={report.error} />}
      {report.isLoading && selectedMatchId !== null && (
        <Loading>{t.analyzingMatch}</Loading>
      )}
      {/* The late-story drop, surfaced (SPEC-0018): a typed note that did not
          ride the served report is said out loud, with regenerate as the
          escape hatch — not an error, so role=status, not alert. */}
      {report.isSuccess && report.data.storyAttached === false && (
        <Card>
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-sm text-body">{t.storyNotAttached}</p>
            <Button
              variant="secondary"
              disabled={regenerateReport.isPending}
              onClick={() => regenerateReport.mutate()}
            >
              {t.storyRegenerate}
            </Button>
          </div>
        </Card>
      )}
      {report.isSuccess && <ReportView report={report.data.report} />}
      {/* Rendered only alongside a report — frames are its companion, and the
          query is a cache/playback read that costs zero vendor calls. */}
      {report.isSuccess &&
        steamAccountId !== null &&
        selectedMatchId !== null && (
          <FreezeFramesSection
            steamAccountId={steamAccountId}
            matchId={selectedMatchId}
          />
        )}
      {/* SPEC-0046, and BELOW the frames on purpose: a freeze-frame asks the
          player a question, this one only shows numbers. Ordering it above
          would put the dashboard where the coaching goes. */}
      {report.isSuccess &&
        steamAccountId !== null &&
        selectedMatchId !== null && (
          <DamageSection
            steamAccountId={steamAccountId}
            matchId={selectedMatchId}
          />
        )}

      {steamAccountId !== null && (
        <section
          aria-label={t.regionPeriodControls}
          className="flex flex-col gap-3 border-t border-hairline pt-6"
        >
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() =>
                setPeriodRun((prev) => ({
                  run: (prev?.run ?? 0) + 1,
                  refresh: false,
                }))
              }
              disabled={period.isLoading}
            >
              {t.analyzeStretch}
            </Button>
            {period.isSuccess && (
              <Button
                variant="quiet"
                onClick={() =>
                  setPeriodRun((prev) => ({
                    run: (prev?.run ?? 0) + 1,
                    refresh: true,
                  }))
                }
              >
                {t.refreshHistory}
              </Button>
            )}
          </div>
          {period.isError && <ErrorNote error={period.error} />}
          {period.isLoading && <Loading>{t.periodLoading}</Loading>}
          {period.isSuccess && <PeriodReportView report={period.data} />}
        </section>
      )}

      {/* Feedback needs a session, and a session appears with the account
          (SPEC-0008 — shown once a Steam account is set). */}
      {steamAccountId !== null && (
        <FeedbackBox steamAccountId={steamAccountId} />
      )}

      <AccountPanel
        session={session}
        steamAccountId={steamAccountId}
        onSignedOut={() => {
          setSession(null);
          setSteamAccountId(null);
        }}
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
      <RoutedApp />
    </LocaleProvider>
  );
}
