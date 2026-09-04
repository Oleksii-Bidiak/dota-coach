import type { DerivedModifierEvent } from "../domain/replayDerived";
import {
  disableKind,
  emptyPairingAudit,
  type PairingAudit,
} from "./disableIntervals";

/**
 * How long one hero's disable applied to another — declared versus actual,
 * hero→hero (SPEC-0086, `1.5 D-06`…`D-18`, relocated verbatim from the
 * dissolved Phase 1.9).
 *
 * **Why `unverified` is a field, not a comment.** ROADMAP criterion 5 and
 * `1.5 D-07` both require the state to be STRUCTURAL: ADR-0004's grounding
 * layers separate what is COMPUTED from what an LLM narrates, and a comment
 * is advisory text an LLM can (and, measured 2026-07-27, half the time DID)
 * ignore. Withholding beats instructing. `unverifiedFence.test.ts` is the
 * gate that proves the withholding actually holds.
 *
 * **Why this is not yet fully verified.** No `stun_duration` referee exists:
 * `messages` (the game-events layer Valve's own scoreboard would need to
 * cross-check against) is not a banked stream, per `01.9-CONTEXT.md`'s
 * 2026-09-03 stamp. Until one lands, `CONTROL_DURATION_UNVERIFIED` stays
 * `true` and every entry this module produces carries it. The day a referee
 * exists, this ONE constant flips — that is the whole promise criterion 5
 * makes, and the single-assignment-site test is what keeps the promise
 * checkable rather than merely asserted.
 */

/** One hero's disable of another, as a declared/actual/purged triple. */
export interface ControlDurationEntry {
  /** The hero who APPLIED the control — what `sumControlDurationByHero` keys on. */
  sourceHeroId: number;
  /** The hero the control landed ON. */
  bearerHeroId: number;
  /** From {@link disableKind} — `stun` / `root` / `silence` / `motion`. */
  kind: string;
  /**
   * The length Valve's own field states for this control, read off the ADD
   * entry. Only `stun` carries one (`stunDuration`) — root/silence/motion have
   * no numeric declared-length field on the wire at all. `-1` is a sentinel
   * the type's own comment says may never be treated as a length, so it (and
   * any non-positive reading) surfaces as `undefined`, never as `-1` or `0`.
   */
  declaredSeconds?: number;
  /**
   * The length the wire actually measured — `modifierElapsedDuration`, set on
   * every `remove` entry. Absent when the add→remove join never found a
   * remove for this add (open-ended: the hero died, or the disable outlived
   * the match window this pass was given).
   */
  actualSeconds?: number;
  /** Set from `modifierPurgedDuration` when the remove carries `modifierPurged: true` — dispelled rather than expired. Absent on a normal expiry. */
  purgedSeconds?: number;
  /**
   * `true` while {@link CONTROL_DURATION_UNVERIFIED} is `true` — see the
   * module comment. Set from that constant at exactly one place, so a future
   * referee clears it everywhere in one edit.
   */
  unverified: boolean;
}

/** Every control-duration entry read off one match's `modifiers` stream. */
export interface ControlDurationSummary {
  entries: readonly ControlDurationEntry[];
  pairing: PairingAudit;
}

/**
 * **The single place criterion 5 promises.** No `stun_duration` referee
 * exists yet (see the module comment); every entry this module produces has
 * its `unverified` field set from this constant. The day a referee lands,
 * this line is the only edit criterion 5 requires — `unverifiedFence.test.ts`
 * asserts the assignment appears nowhere else.
 */
export const CONTROL_DURATION_UNVERIFIED = true;

/** `add` before `remove` at an equal timestamp — the same convention `disableIntervals.ts` uses, so an instant expiry pairs with its own `add`. */
const eventRank = (event: DerivedModifierEvent["event"]): number =>
  event === "add" ? 0 : event === "stack" ? 1 : 2;

interface Pending {
  entry: ControlDurationEntry;
  /** The add's own `timeSeconds` — kept off the public entry, needed only for the pairing audit's residual. */
  start: number;
}

/**
 * @param modifiers every entry of the match's `modifiers` stream, unfiltered.
 * @param heroIds the match roster — hero→hero only is checked against THIS
 * list, not merely against "some numeric id came off the wire": a bearer or
 * source id outside it is a roster mismatch this pass refuses to guess
 * through, the same discipline {@link sumControlDurationByHero} applies when
 * it builds its per-hero rows.
 */
export function summariseControlDurations(
  modifiers: readonly DerivedModifierEvent[],
  heroIds: readonly number[],
): ControlDurationSummary {
  const roster = new Set(heroIds);
  const entries: ControlDurationEntry[] = [];
  const pairing = emptyPairingAudit();
  const pending = new Map<string, Pending[]>();
  const ordered = [...modifiers].sort(
    (a, b) =>
      a.timeSeconds - b.timeSeconds || eventRank(a.event) - eventRank(b.event),
  );

  for (const event of ordered) {
    if (event.event === "stack") {
      pairing.stackEntries += 1;
      continue;
    }
    // Hero→hero only (`1.5 D-10`/`D-14`): a bearer the match roster does not
    // list (a creep, a ward) is not a hero being disabled, and this pass
    // produces no entry for it.
    if (event.bearerHeroId === undefined || !roster.has(event.bearerHeroId))
      continue;
    // A hero who controls HIMSELF has applied no control to anybody else
    // (C-7/D-09, measured on match `8978267656`, 2026-09-04): 80 of 173
    // `motionControllerModifier` entries are self-applied (Eul's, Force
    // Staff on oneself). An item that moves its own holder is a positional
    // tool, not control APPLIED — counting the seconds it held its OWNER is
    // the same category error D-08 deletes a whole view over. Excluded here
    // for the add AND its own remove alike, so a skipped add's own remove
    // cannot surface as an orphan in the pairing audit below — the instance
    // is skipped as a whole, as if it were never on the wire.
    if (event.sourceHeroId === event.bearerHeroId) continue;
    const key = `${event.bearerHeroId}|${event.modifier}`;

    if (event.event === "add") {
      const kind = disableKind(event);
      if (kind === undefined) continue;
      // Hero→hero only, the other half: a source the roster does not list
      // (a creep, a tower) is not a hero APPLYING control, and crediting the
      // total to nobody is the honest answer — never to the bearer, never
      // invented.
      if (event.sourceHeroId === undefined || !roster.has(event.sourceHeroId))
        continue;
      // Only `stun` has a numeric declared length on the wire at all,
      // and only a POSITIVE one counts — `-1` is the sentinel the type's own
      // comment forbids treating as a length, so it (like `0`, which
      // `disableKind` already excludes from ever reaching here as `kind:
      // "stun"`) surfaces as `undefined` rather than as a fabricated number.
      const declaredSeconds =
        kind === "stun" &&
        event.stunDuration !== undefined &&
        event.stunDuration > 0
          ? event.stunDuration
          : undefined;
      const entry: ControlDurationEntry = {
        sourceHeroId: event.sourceHeroId,
        bearerHeroId: event.bearerHeroId,
        kind,
        declaredSeconds,
        actualSeconds: undefined,
        purgedSeconds: undefined,
        unverified: CONTROL_DURATION_UNVERIFIED,
      };
      entries.push(entry);
      const queue = pending.get(key) ?? [];
      queue.push({ entry, start: event.timeSeconds });
      pending.set(key, queue);
      continue;
    }

    // event.event === "remove"
    const matched = pending.get(key)?.shift();
    if (matched === undefined) {
      // The same convention `disableIntervals.ts` uses: most unmatched
      // removes are ordinary buffs whose `add` was never queued at all, and
      // counting those would be the 82,306-against-11 diagnostic SPEC-0049
      // deleted. Only a remove that itself carries a disable flag is
      // evidence of a disable this pass failed to open.
      if (disableKind(event) !== undefined) pairing.orphanRemoves += 1;
      continue;
    }
    const elapsed = event.modifierElapsedDuration;
    if (elapsed === undefined) {
      pairing.missingElapsed += 1;
    } else {
      matched.entry.actualSeconds = elapsed;
      pairing.residuals.push(
        Math.abs(matched.start + elapsed - event.timeSeconds),
      );
    }
    if (event.modifierPurged === true) {
      matched.entry.purgedSeconds = event.modifierPurgedDuration;
    }
    pairing.matched += 1;
  }

  for (const queue of pending.values()) pairing.openEnded += queue.length;
  return { entries, pairing };
}

/** D-20's «Табло» column: one hero's total control APPLIED, never invented for a hero the entries never named. */
export interface ControlDurationByHero {
  heroId: number;
  /**
   * Σ `actualSeconds` over every entry this hero applied. An entry whose
   * `actualSeconds` is `undefined` (no remove found) contributes nothing —
   * this total claims to be duration APPLIED, not duration declared.
   */
  totalActualSeconds: number;
  entryCount: number;
  /**
   * `true` if ANY summed entry carried it — never re-read from
   * {@link CONTROL_DURATION_UNVERIFIED} a second time. The flag qualifies a
   * claim, and the weakest contributor governs a sum of claims.
   */
  unverified: boolean;
}

/**
 * @param summary the output of {@link summariseControlDurations}.
 * @param heroIds the match roster — every id gets a row, including one that
 * applied no control at all, so D-20's column never meets a missing cell.
 */
export function sumControlDurationByHero(
  summary: ControlDurationSummary,
  heroIds: readonly number[],
): readonly ControlDurationByHero[] {
  const totals = new Map<
    number,
    { total: number; count: number; unverified: boolean }
  >();

  for (const entry of summary.entries) {
    // Keyed by `sourceHeroId` — the control the hero APPLIED — never by
    // `bearerHeroId`. A hero the roster does not list still accrues a total
    // here; it simply has no row below, because the column is «one per
    // rostered hero», not «one per hero this pass happened to see».
    const row = totals.get(entry.sourceHeroId) ?? {
      total: 0,
      count: 0,
      unverified: false,
    };
    row.count += 1;
    if (entry.unverified) row.unverified = true;
    if (entry.actualSeconds !== undefined) row.total += entry.actualSeconds;
    totals.set(entry.sourceHeroId, row);
  }

  return heroIds.map((heroId) => {
    const row = totals.get(heroId);
    return {
      heroId,
      totalActualSeconds: row?.total ?? 0,
      entryCount: row?.count ?? 0,
      unverified: row?.unverified ?? false,
    };
  });
}
