import { Chip, type ChipTone } from "@dotacoach/ui";
import type { ReactNode } from "react";

export interface ShellChip {
  label: string;
  tone: ChipTone;
}

export interface ShellLens {
  id: string;
  label: string;
}

export interface DesignShellProps {
  /** Mono screen name in the rail, e.g. "ЗВІТ МАТЧУ". */
  screenName: string;
  /** Right-aligned context line — match id, clock, role, bracket. */
  context: string;
  chips?: ShellChip[];
  /** The lenses on this subject. One page, several ways to look at it. */
  lenses: ShellLens[];
  currentLensId: string;
  onLensChange: (id: string) => void;
  children: ReactNode;
}

/**
 * The shell every screen in the design shares: a mono header rail, a lens row,
 * and a 1080 container whose panels are separated by a 2px hairline rather than
 * a gap.
 *
 * Drawn here rather than in `packages/ui` on purpose — this is the subject of
 * the next spec, and the preview route is where it gets looked at before it
 * becomes real. When it moves, the RN constraints apply: no HTML tag names in
 * the API, no platform calls.
 *
 * **The lens row is the structural proposal.** The design's nav mixes two
 * different things: app surfaces (matches, progress, subscription) and views of
 * ONE match (report, timeline, freeze frames, damage). The second group are not
 * sibling pages — they are lenses on the same subject, and treating them as
 * pages is what makes the nav grow every time a data layer is added.
 */
export function DesignShell({
  screenName,
  context,
  chips = [],
  lenses,
  currentLensId,
  onLensChange,
  children,
}: DesignShellProps) {
  return (
    <div className="dc-grain min-h-screen text-body">
      <header className="border-b border-hairline bg-panel">
        <div className="mx-auto flex max-w-[1080px] flex-wrap items-center gap-5 px-8 py-3.5">
          <span className="font-mono text-label font-bold tracking-label text-hi">
            DOTACOACH
          </span>
          <span className="font-mono text-label tracking-label-sm text-body">
            {screenName}
          </span>
          <span className="flex-1 text-right font-mono text-label tracking-label-sm text-dim">
            {context}
          </span>
          {chips.map((chip) => (
            <Chip key={chip.label} tone={chip.tone}>
              {chip.label}
            </Chip>
          ))}
        </div>
        <div className="mx-auto max-w-[1080px] border-t border-hairline px-8 py-2.5">
          <nav aria-label="Ракурси матчу" className="flex flex-wrap gap-4">
            {lenses.map((lens) => {
              const isCurrent = lens.id === currentLensId;
              return (
                <button
                  key={lens.id}
                  type="button"
                  aria-current={isCurrent ? "page" : undefined}
                  onClick={() => onLensChange(lens.id)}
                  className={`font-mono text-label-sm uppercase tracking-label-sm transition-colors ${
                    isCurrent ? "text-accent" : "text-dim hover:text-hi"
                  }`}
                >
                  {lens.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>
      <div className="mx-auto flex max-w-[1080px] flex-col gap-0.5 px-8 pt-11 pb-30">
        {children}
      </div>
    </div>
  );
}
