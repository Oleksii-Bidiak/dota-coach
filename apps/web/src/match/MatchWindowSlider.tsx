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

  return (
    <fieldset className="mt-3 flex flex-wrap items-center gap-3">
      <legend className="text-copy-sm text-body">
        {t.matchWindowGroupLabel}
      </legend>
      <span
        role="status"
        className="font-mono text-copy-xs tabular-nums text-dim"
      >
        {formatMatchClock(liveWindow.fromSeconds)}
      </span>
      <input
        type="range"
        aria-label={t.matchWindowFromLabel}
        min={matchBounds.fromSeconds}
        max={matchBounds.toSeconds}
        step={1}
        value={liveWindow.fromSeconds}
        onChange={handleFromChange}
        className="min-w-32 flex-1"
      />
      <input
        type="range"
        aria-label={t.matchWindowToLabel}
        min={matchBounds.fromSeconds}
        max={matchBounds.toSeconds}
        step={1}
        value={liveWindow.toSeconds}
        onChange={handleToChange}
        className="min-w-32 flex-1"
      />
      <span
        role="status"
        className="font-mono text-copy-xs tabular-nums text-dim"
      >
        {formatMatchClock(liveWindow.toSeconds)}
      </span>
    </fieldset>
  );
}
