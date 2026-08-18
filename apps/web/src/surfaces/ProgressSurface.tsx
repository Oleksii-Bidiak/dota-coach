import type { ChosenFocus } from "@dotacoach/core";
import { useQuery } from "@tanstack/react-query";

import { useAccount } from "../account";
import { fetchFocusCatalog, STEAM_LOGIN_URL } from "../api";
import { FeedbackBox } from "../components/FeedbackBox";
import { FocusCatalog } from "../components/FocusCatalogView";
import { useLocale, useUiStrings } from "../i18n";
import { Shell } from "../Shell";
import { MetricsTableSection } from "./MetricsTableSection";
import { PeriodSection } from "./PeriodSection";
import { ProgressSection } from "./ProgressSection";

/**
 * «Прогрес і фокус» — how the last games went against the goal you chose.
 *
 * The focus catalogue used to be its own screen at `#/focus`; that fragment now
 * resolves here, because a goal and the follow-through on it are one subject.
 *
 * Since SPEC-0075 (Phase 1c, founder decision 3) the canonical FOCUS HERO
 * leads the surface — the chosen goal at the verdict size on the
 * attention-tinted band, with its provenance in mono — and every shipped
 * section keeps its place below it. The query is the same one the catalog
 * runs (same key), so the hero costs no second fetch.
 */
export function ProgressSurface() {
  const t = useUiStrings();
  const { locale } = useLocale();
  const { session, steamAccountId } = useAccount();

  const catalog = useQuery({
    queryKey: ["focuses", session?.steamAccountId, locale],
    queryFn: () => fetchFocusCatalog(session!.steamAccountId, locale),
    retry: false,
    enabled: session !== null,
  });
  const active = catalog.isSuccess ? catalog.data.active[0] : undefined;

  return (
    <Shell
      screenName={t.surfaceProgress}
      currentSurfaceId="progress"
      context={
        active === undefined
          ? undefined
          : t.progressContextLine(
              active.metricId,
              active.comparator,
              active.target,
            )
      }
    >
      {session === null ? (
        // The canonical compact signed-out state (SPEC-0075, decision 1): the
        // sentence keeps its diagnosis, the CONTROL is the Steam sign-in —
        // never the mockup's Steam-ID input, which shipped auth removed.
        <div className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted">{t.focusSignedOut}</p>
          <a
            href={STEAM_LOGIN_URL}
            className="inline-block bg-raised px-4 py-2 font-medium text-hi transition hover:bg-raised"
          >
            {t.signInWithSteam}
          </a>
        </div>
      ) : (
        <>
          {active !== undefined && <FocusHero active={active} />}
          <ProgressSection steamAccountId={steamAccountId} />
          {/* Reads the SESSION rather than the resolved account id, exactly as
              the old focus screen did: a goal is offered as soon as there is
              someone to offer it to. */}
          <FocusCatalog steamAccountId={session.steamAccountId} />
          {/* SPEC-0071 §D: after the catalog, before the period block. */}
          <MetricsTableSection steamAccountId={steamAccountId} />
          <PeriodSection steamAccountId={steamAccountId} />
          {steamAccountId !== null && (
            <FeedbackBox steamAccountId={steamAccountId} />
          )}
        </>
      )}
    </Shell>
  );
}

/**
 * The canonical focus hero: kicker, the goal at verdict size, the provenance
 * mono line. Attention-tinted — a goal is a thing being watched, not a
 * verdict already reached (the accent is not a tone, and `positive` would
 * claim success nothing measured yet).
 */
function FocusHero({ active }: { active: ChosenFocus }) {
  const t = useUiStrings();
  return (
    <section
      aria-label={t.focusHeroLabel}
      className="flex flex-col gap-2 border border-attention-line bg-attention-fill px-5 py-4"
    >
      <p className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
        {t.focusHeroKicker}
      </p>
      <p className="font-serif text-verdict-xl text-hi">{active.text}</p>
      <p className="font-mono text-copy-3xs text-dim">
        {/* Provenance with the SAMPLE printed — a target without its window
            is a number the player cannot check (SPEC-0017's own rule). A
            chosen goal has no source insight by construction, so the window
            IS its provenance. */}
        {`${active.metricId} · ${active.comparator} ${active.target} · n=${active.basis.games}`}
      </p>
    </section>
  );
}
