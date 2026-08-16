import { useAccount } from "../account";
import { FeedbackBox } from "../components/FeedbackBox";
import { FocusCatalog } from "../components/FocusCatalogView";
import { useUiStrings } from "../i18n";
import { Shell } from "../Shell";
import { MetricsTableSection } from "./MetricsTableSection";
import { PeriodSection } from "./PeriodSection";
import { ProgressSection } from "./ProgressSection";

/**
 * «Прогрес і фокус» — how the last games went against the goal you chose.
 *
 * The focus catalogue used to be its own screen at `#/focus`; that fragment now
 * resolves here, because a goal and the follow-through on it are one subject.
 */
export function ProgressSurface() {
  const t = useUiStrings();
  const { session, steamAccountId } = useAccount();

  return (
    <Shell screenName={t.surfaceProgress} currentSurfaceId="progress">
      {session === null ? (
        <p className="text-sm text-muted">{t.focusSignedOut}</p>
      ) : (
        <>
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
