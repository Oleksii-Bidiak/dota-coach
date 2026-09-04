import type { DerivedModifierEvent } from "../domain/replayDerived";

/**
 * Protection WINDOWS from the banked `modifiers` stream (SPEC-0086,
 * `1.5 D-15`, relocated verbatim from the dissolved Phase 1.9) — with no
 * amount field, on purpose.
 *
 * **This is a measured fact, not a judgement call.** `1.5 D-15`
 * pre-authorised a fallback: "If it does not reproduce: only the WHY ships —
 * protection windows via `modifier_ability` and the target's items — and the
 * amount stays a named hole." That branch is the LIVE one, because the event
 * a mitigation AMOUNT would be computed from —
 * `DOTA_COMBATLOG_PHYSICAL_DAMAGE_PREVENTED` — is `declared: true,
 * observed: null, read: false` in
 * `docs/generated/replay-inventory-combatlog.json`: it appears in NO replay
 * at all. Re-check with:
 *
 * ```
 * node -e "const t=require('./docs/generated/replay-inventory-combatlog.json').types; const e=Object.entries(t).map(([k,v])=>({name:k,...v})).find(x=>x.name.includes('PHYSICAL_DAMAGE_PREVENTED')); if(e===undefined) throw new Error('type not in inventory'); if(e.observed!==null) throw new Error('now OBSERVED - re-open the mitigation amount'); console.log('declared-only confirmed, windows-only stands');"
 * ```
 *
 * If that command ever exits non-zero because the field became observed,
 * that is the signal to re-open the amount — this comment says so out loud
 * rather than silently going stale.
 *
 * **Classification comes from `modifier_ability`, not the disable booleans**
 * (`1.5 D-11`): `modifier_ability` is the datafeed route, verified against
 * Valve's own name table; a window opens whenever an `add` carries it,
 * independent of whether `disableKind` (the `controlDurations.ts` route)
 * would call the SAME modifier a stun/root/silence/motion. The two finders
 * read the same stream through two different, non-overlapping questions.
 */

/** One protection window — a hero shielded from something, for a span of the match clock. No amount: see the module comment. */
export interface ProtectionWindow {
  /** The hero the protection was ON. */
  heroId: number;
  /** From `modifierAbility`, read off the ADD entry. */
  ability: string;
  fromSeconds: number;
  toSeconds: number;
}

export interface MitigationSummary {
  entries: readonly ProtectionWindow[];
}

/** D-20's «Табло» column: how many protection windows a hero had — a COUNT, never an amount. */
export interface ProtectionWindowCount {
  heroId: number;
  windows: number;
}

/** `add` before `remove` at an equal timestamp — the same convention `disableIntervals.ts` and `controlDurations.ts` use. */
const eventRank = (event: DerivedModifierEvent["event"]): number =>
  event === "add" ? 0 : event === "stack" ? 1 : 2;

interface PendingWindow {
  heroId: number;
  ability: string;
  fromSeconds: number;
}

/**
 * @param modifiers every entry of the match's `modifiers` stream, unfiltered.
 * @param heroIds the match roster — a bearer this list does not name is not a
 * hero being protected, the same discipline `controlDurations.ts` applies.
 */
export function summariseMitigation(
  modifiers: readonly DerivedModifierEvent[],
  heroIds: readonly number[],
): MitigationSummary {
  const roster = new Set(heroIds);
  const entries: ProtectionWindow[] = [];
  const pending = new Map<string, PendingWindow[]>();
  const ordered = [...modifiers].sort(
    (a, b) =>
      a.timeSeconds - b.timeSeconds || eventRank(a.event) - eventRank(b.event),
  );

  for (const event of ordered) {
    if (event.event === "stack") continue;
    if (event.bearerHeroId === undefined || !roster.has(event.bearerHeroId))
      continue;
    const key = `${event.bearerHeroId}|${event.modifier}`;

    if (event.event === "add") {
      // Conservative trigger: no `modifierAbility` means the wire named no
      // ability for this modifier, and this pass stays silent rather than
      // guessing one — the same discipline that keeps `MitigationSummary`
      // free of a fabricated amount.
      if (event.modifierAbility === undefined) continue;
      const queue = pending.get(key) ?? [];
      queue.push({
        heroId: event.bearerHeroId,
        ability: event.modifierAbility,
        fromSeconds: event.timeSeconds,
      });
      pending.set(key, queue);
      continue;
    }

    // event.event === "remove" — a window with no `add` ever queued for it
    // (an ordinary modifier this pass never opened) closes nothing here.
    const opened = pending.get(key)?.shift();
    if (opened === undefined) continue;
    const toSeconds =
      event.modifierElapsedDuration !== undefined
        ? opened.fromSeconds + event.modifierElapsedDuration
        : event.timeSeconds;
    entries.push({
      heroId: opened.heroId,
      ability: opened.ability,
      fromSeconds: opened.fromSeconds,
      toSeconds,
    });
  }

  return { entries };
}

/**
 * @param summary the output of {@link summariseMitigation}.
 * @param heroIds the match roster — every id gets a row, including one with
 * no window at all, so D-20's column never meets a missing cell.
 */
export function countProtectionWindowsByHero(
  summary: MitigationSummary,
  heroIds: readonly number[],
): readonly ProtectionWindowCount[] {
  const counts = new Map<number, number>();
  for (const entry of summary.entries) {
    counts.set(entry.heroId, (counts.get(entry.heroId) ?? 0) + 1);
  }
  return heroIds.map((heroId) => ({
    heroId,
    windows: counts.get(heroId) ?? 0,
  }));
}
