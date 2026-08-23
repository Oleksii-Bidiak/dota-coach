import { Card } from "./Card";
import { Chip, type ChipTone } from "./Chip";

/**
 * The labels a caller must supply — grouped into one prop so a caller cannot
 * hand over half a set (`packages/ui/CLAUDE.md`: no i18n hook may live here,
 * so every string this card speaks arrives already resolved).
 */
export interface InsightCardLabels {
  /** The chip text for this card's severity (e.g. "СИЛА" / "ПРОБЛЕМА"). */
  severity: string;
  /** The "чому це сталось" heading, shown on a coaching card. */
  why: string;
  /** The "що змінити" heading, shown on a coaching card. */
  action: string;
  /** The explicit no-mechanism sentence, shown on an observation card. */
  noMechanism: string;
}

export interface InsightCardProps {
  /** The finding's own conclusion — never a synthetic score. */
  title: string;
  /** The fact the conclusion rests on, already formatted. */
  evidence: string;
  /** Severity, expressed as this package's own tone union. */
  tone: ChipTone;
  /** The phase badge (e.g. "laning" / "macro") — a domain string, already resolved by the caller. */
  phase?: string;
  /** A metric comparison, already formatted as one line (e.g. "9 vs 5 deaths проти середнього по брекету"). */
  metricLine?: string;
  /** Thin-report sizing (SPEC-0061): a smaller, denser title register. */
  compact?: boolean;
  /**
   * Present ⇒ a coaching card, showing both `labels.why`/`labels.action`
   * headings. Absent ⇒ an observation card, showing `labels.noMechanism`
   * instead — «урок або мовчання» expressed in this card's own two shapes,
   * with the CoachInsight → shape mapping done by the caller.
   */
  lesson?: { why: string; action: string };
  labels: InsightCardLabels;
}

/**
 * A single finding row (SPEC-0083) — moved into `packages/ui` from
 * `apps/web/src/components/ReportView.tsx` (Phase 1.2 Plan 07), the repo's
 * first `apps/web` → `packages/ui` component migration
 * (`01.2-PATTERNS.md` § No Analog Found).
 *
 * Renders no list element of its own — `packages/ui/CLAUDE.md` bans HTML tag
 * names in the API, so the caller wraps this in whatever list semantics its
 * platform wants (`apps/web`'s `ReportView.tsx` uses a bare list-item element,
 * the same shape `FindingRow` already uses in `PeriodReportView.tsx`).
 *
 * Expands IN PLACE via a native `<details>`/`<summary>` — no `useState`, so
 * the row is keyboard-reachable by construction and needed no behaviour
 * change to move package (Plan 06 already built it this way for exactly
 * this reason).
 */
export function InsightCard({
  title,
  evidence,
  tone,
  phase,
  metricLine,
  compact = false,
  lesson,
  labels,
}: InsightCardProps) {
  return (
    <Card padding={compact ? "sm" : "md"}>
      <details>
        <summary className="flex cursor-pointer list-none flex-col gap-1">
          <div className="flex items-center gap-2">
            <Chip tone={tone}>{labels.severity}</Chip>
            {phase !== undefined && (
              <span className="font-mono text-label uppercase tracking-label text-dim">
                {phase}
              </span>
            )}
          </div>
          <h3
            className={
              compact
                ? "mt-2 text-lead font-semibold text-hi"
                : "mt-2 font-serif text-verdict-min text-hi"
            }
          >
            {title}
          </h3>
          <p className="mt-1 text-sm text-body">{evidence}</p>
          {metricLine !== undefined && (
            <p className="mt-1 text-sm text-muted">{metricLine}</p>
          )}
        </summary>
        <div className="mt-2 flex flex-col gap-2 text-sm">
          {lesson !== undefined ? (
            <>
              <div>
                <p className="font-mono text-label font-medium uppercase tracking-label text-dim">
                  {labels.why}
                </p>
                <p className="mt-0.5 text-body">{lesson.why}</p>
              </div>
              <div>
                <p className="font-mono text-label font-medium uppercase tracking-label text-dim">
                  {labels.action}
                </p>
                <p className="mt-0.5 text-body">{lesson.action}</p>
              </div>
            </>
          ) : (
            <p className="text-sm text-dim">{labels.noMechanism}</p>
          )}
        </div>
      </details>
    </Card>
  );
}
