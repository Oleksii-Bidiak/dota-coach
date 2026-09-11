import { formatMatchClock } from "@dotacoach/core";

import { useUiStrings } from "../i18n";
import { useMatchWindow } from "./MatchWindowContext";

/**
 * D-07's two-handle time window (07.1-04, criterion 8) — Valve's own
 * «ПОДРОБИЦІ» slider, doubled from the one existing accessible range input
 * in this codebase (`EpisodeReconstructionView.tsx`'s scrubber): two native
 * `<input type="range">` elements, no new runtime dependency, each with its
 * own accessible name so a screen reader or a test can address either
 * without guessing which is which. Native, not a library — a dual-handle
 * slider component would be the first new UI dependency this phase adds for
 * a control two `<input>`s already cover.
 *
 * Every `onChange` fires `setLiveWindow` — the LIVE half of the context,
 * which drives only the printed label; the COMMITTED half (the only one a
 * query key may read) is debounced inside `MatchWindowContext.tsx`. Each
 * handle is clamped here so the start can never pass the end and the end
 * can never precede the start.
 */
export function MatchWindowSlider() {
  const t = useUiStrings();
  const { liveWindow, matchBounds, setLiveWindow } = useMatchWindow();

  const handleFromChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const requested = Number(event.target.value);
    setLiveWindow({
      fromSeconds: Math.min(requested, liveWindow.toSeconds),
      toSeconds: liveWindow.toSeconds,
    });
  };

  const handleToChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const requested = Number(event.target.value);
    setLiveWindow({
      fromSeconds: liveWindow.fromSeconds,
      toSeconds: Math.max(requested, liveWindow.fromSeconds),
    });
  };

  // Where each handle sits on its own rail, 0..100. The span is degenerate
  // until the stream answers with real bounds (`MatchPage` mounts the
  // provider with 0..0 first), and a zero span would divide by zero — so an
  // unmeasured match draws an empty rail rather than NaN in a style
  // attribute, which browsers drop silently.
  const span = matchBounds.toSeconds - matchBounds.fromSeconds;
  const percent = (seconds: number) =>
    span <= 0 ? 0 : ((seconds - matchBounds.fromSeconds) / span) * 100;
  const fromPercent = percent(liveWindow.fromSeconds);
  const toPercent = percent(liveWindow.toSeconds);

  return (
    <fieldset className="flex flex-wrap items-center gap-3">
      <legend className="sr-only">{t.matchWindowGroupLabel}</legend>
      <span
        role="status"
        className="font-mono text-copy-xs tabular-nums text-dim"
      >
        {formatMatchClock(liveWindow.fromSeconds)}
      </span>
      {/* ONE rail, two handles — the canvas's own shape. Both inputs are
          real and stacked on the rail; `dc-range` in `theme.css` makes each
          transparent to the pointer except at its own handle, so neither
          swallows the other's. */}
      <span className="dc-range-rail min-w-32 flex-1">
        <span
          aria-hidden="true"
          className="dc-range-fill"
          style={{ left: `${fromPercent}%`, right: `${100 - toPercent}%` }}
        />
        <input
          type="range"
          aria-label={t.matchWindowFromLabel}
          min={matchBounds.fromSeconds}
          max={matchBounds.toSeconds}
          step={1}
          value={liveWindow.fromSeconds}
          onChange={handleFromChange}
          className="dc-range"
        />
        <input
          type="range"
          aria-label={t.matchWindowToLabel}
          min={matchBounds.fromSeconds}
          max={matchBounds.toSeconds}
          step={1}
          value={liveWindow.toSeconds}
          onChange={handleToChange}
          className="dc-range"
        />
      </span>
      <span
        role="status"
        className="font-mono text-copy-xs tabular-nums text-dim"
      >
        {formatMatchClock(liveWindow.toSeconds)}
      </span>
    </fieldset>
  );
}
