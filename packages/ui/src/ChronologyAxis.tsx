import type { ReactNode } from "react";

import { TONE_LINE_BG, TONE_MARK_BG, TONE_TEXT, type Tone } from "./tones";

/**
 * The chronology AXIS (SPEC-0075) — the design language of the canonical
 * «Хронологія» ракурс (`Match.dc.html`), extracted as ONE component with two
 * homes: the match timeline and the room's team chronology. Colour here means
 * SEVERITY, never team — a mirrored row carries its side by geometry and a
 * grey side mark only (the design system's rule).
 *
 * Presentational only: selection is controlled by the caller (the Tabs
 * pattern), formatting arrives formatted (the clock string is the caller's —
 * core owns pre-horn signs), and the one piece of math done here is the
 * >`gapAfterSeconds` silence check that draws an unlabelled stub — a drawn
 * pause is a statement that the product has nothing to say there (founder
 * decision 4, 2026-08-18, superseding the one-sentence gap note).
 */

export type AxisLevel = "headline" | "supporting";
export type AxisSide = "ours" | "theirs";

export interface AxisMoment {
  /** Unique — one finding can stand at several seconds. */
  key: string;
  /** Match-clock seconds; ordering and gap math only. */
  seconds: number;
  /** The formatted clock the row prints — core formats, ui renders. */
  clock: string;
  /** An interval moment: the second clock, stacked under the first. */
  endClock?: string;
  tone: Tone;
  /** Headline = serif at the verdict floor + 9px marker; supporting = grotesk + 7px. */
  level: AxisLevel;
  title: ReactNode;
  detail?: ReactNode;
  /** With `mirrored`, `theirs` rows flip to the right edge. */
  side?: AxisSide;
  /** Leading slot — the room rows put a hero portrait here. */
  leading?: ReactNode;
}

export interface ChronologyAxisProps {
  /** The accessible name of the whole axis. */
  label: string;
  moments: readonly AxisMoment[];
  /**
   * Both present = selectable (listbox semantics, the four canonical
   * selection changes); both absent = a static axis (the room chronology).
   */
  selectedKey?: string;
  onSelect?: (key: string) => void;
  /** Team-mirrored geometry: `theirs` rows align right. */
  mirrored?: boolean;
  /** A silence longer than this draws the unlabelled gap stub. */
  gapAfterSeconds?: number;
}

const DEFAULT_GAP_SECONDS = 30;

export function ChronologyAxis({
  label,
  moments,
  selectedKey,
  onSelect,
  mirrored = false,
  gapAfterSeconds = DEFAULT_GAP_SECONDS,
}: ChronologyAxisProps) {
  const selectable = onSelect !== undefined;

  const rows: ReactNode[] = [];
  moments.forEach((moment, index) => {
    const previous = moments[index - 1];
    if (
      previous !== undefined &&
      moment.seconds - previous.seconds > gapAfterSeconds
    ) {
      // The drawn pause: an unlabelled hairline in the rail column. Empty on
      // purpose — a label would turn silence into a claim.
      rows.push(
        <li
          key={`gap-${previous.key}-${moment.key}`}
          aria-hidden="true"
          className="grid grid-cols-[3.5rem_1px_1fr] gap-x-3"
        >
          <span />
          <span className="h-[30px] w-px justify-self-center bg-hairline" />
          <span />
        </li>,
      );
    }
    rows.push(
      <AxisRow
        key={moment.key}
        moment={moment}
        mirrored={mirrored}
        selectable={selectable}
        selected={selectable && moment.key === selectedKey}
        onSelect={onSelect}
      />,
    );
  });

  return (
    <ul
      role={selectable ? "listbox" : "list"}
      aria-label={label}
      className="flex list-none flex-col p-0"
    >
      {rows}
    </ul>
  );
}

function AxisRow({
  moment,
  mirrored,
  selectable,
  selected,
  onSelect,
}: {
  moment: AxisMoment;
  mirrored: boolean;
  selectable: boolean;
  selected: boolean;
  onSelect: ((key: string) => void) | undefined;
}) {
  const flipped = mirrored && moment.side === "theirs";
  const interval = moment.endClock !== undefined;

  // The four canonical selection changes: row bg → raised, clock stays the
  // tone's ink, rail → hairline-hi, title → hi (unselected reads body).
  const railTone = selected ? "bg-hairline-hi" : TONE_LINE_BG[moment.tone];
  const titleTone = selected || !selectable ? "text-hi" : "text-body";

  const clockCell = (
    <span
      className={`flex flex-col font-mono text-copy-3xs tabular-nums ${TONE_TEXT[moment.tone]} ${
        flipped ? "text-left" : "text-right"
      }`}
    >
      <span>{moment.clock}</span>
      {interval && <span>{moment.endClock}</span>}
    </span>
  );

  const railCell = (
    <span className={`relative w-px justify-self-center ${railTone}`}>
      <AxisMarker tone={moment.tone} level={moment.level} top="top-1.5" />
      {interval && (
        <AxisMarker tone={moment.tone} level={moment.level} top="top-[54px]" />
      )}
    </span>
  );

  const contentCell = (
    <span
      className={`flex min-w-0 items-start gap-2 pb-3 ${
        flipped ? "flex-row-reverse text-right" : ""
      }`}
    >
      {moment.leading}
      <span className="flex min-w-0 flex-col gap-0.5">
        <span
          className={
            moment.level === "headline"
              ? `font-serif text-verdict-min ${titleTone}`
              : `text-copy-sm font-medium ${titleTone}`
          }
        >
          {moment.title}
        </span>
        {moment.detail !== undefined && (
          <span className="text-copy-2xs text-muted">{moment.detail}</span>
        )}
      </span>
    </span>
  );

  // The grid keeps one rail line per row; mirroring swaps the CONTENT to the
  // far side while clock and rail hold the spine — the side mark (grey,
  // never a tone) is the only other carrier of team.
  const body = (
    <span
      className={`grid w-full gap-x-3 ${
        flipped
          ? "grid-cols-[1fr_1px_3.5rem] [direction:rtl]"
          : "grid-cols-[3.5rem_1px_1fr]"
      }`}
    >
      {flipped ? (
        <>
          <span className="[direction:ltr]">{contentCell}</span>
          {railCell}
          <span className="[direction:ltr]">{clockCell}</span>
        </>
      ) : (
        <>
          {clockCell}
          {railCell}
          {contentCell}
        </>
      )}
    </span>
  );

  const sideMark =
    mirrored && moment.side !== undefined
      ? moment.side === "ours"
        ? "border-l-2 border-hairline-hi"
        : "border-r-2 border-hairline"
      : "";

  if (!selectable) {
    return <li className={sideMark}>{body}</li>;
  }
  return (
    <li role="none" className={sideMark}>
      <button
        type="button"
        role="option"
        aria-selected={selected}
        onClick={() => onSelect?.(moment.key)}
        className={`w-full text-left transition-colors hover:bg-raised ${
          selected ? "bg-raised" : ""
        }`}
      >
        {body}
      </button>
    </li>
  );
}

function AxisMarker({
  tone,
  level,
  top,
}: {
  tone: Tone;
  level: AxisLevel;
  top: string;
}) {
  // Squares, not circles — 9px headline, 7px supporting, filled with the
  // tone's ink. The size difference is the second severity channel.
  const size = level === "headline" ? "h-[9px] w-[9px]" : "h-[7px] w-[7px]";
  return (
    <span
      aria-hidden="true"
      className={`absolute left-1/2 -translate-x-1/2 ${top} ${size} ${TONE_MARK_BG[tone]}`}
    />
  );
}
