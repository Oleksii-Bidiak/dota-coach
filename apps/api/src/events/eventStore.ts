import type { FunnelEventRow } from "./funnel";

/**
 * Closed-beta event log port (SPEC-0008). Events are written by the API on
 * successful requests — the SPA's user actions map 1:1 onto API calls, so no
 * client-side analytics code exists. The vocabulary is closed on purpose:
 * every entry answers a named question, and growing it is a spec change
 * (`freeze_frames_viewed` arrived with SPEC-0021 — the tier-3 pivot's
 * "does the new format actually reach a player" question).
 */
export type AppEventType =
  | "session_created"
  | "report_generated"
  | "period_report_generated"
  | "progress_viewed"
  | "feedback_submitted"
  // Superseded by `reconstruction_viewed` (SPEC-0072); the union keeps the
  // old name because the append-only events table still holds its rows.
  | "freeze_frames_viewed"
  | "reconstruction_viewed"
  // SPEC-0073. Guest views are deliberately NOT events: a guest has no
  // account and the table requires one — the funnel counts owners' acts.
  | "room_created"
  | "room_report_attached";

export interface AppEvent {
  steamAccountId: number;
  type: AppEventType;
  payload: Record<string, unknown>;
}

export interface EventStore {
  record(event: AppEvent): Promise<void>;
  /**
   * Every event row, for the funnel. Only the operator console and
   * `beta:stats` read this — the table is a few thousand rows for ten
   * testers, so the aggregation lives in `computeFunnel` rather than in SQL,
   * and there is one implementation of the arithmetic instead of two.
   */
  all(): Promise<FunnelEventRow[]>;
}

/**
 * The one way routes write events: an insert failure must never break the
 * user's request (SPEC-0008) — it costs a warning, nothing else.
 */
export async function recordEvent(
  events: EventStore,
  event: AppEvent,
  warn?: (message: string) => void,
): Promise<void> {
  try {
    await events.record(event);
  } catch (error) {
    warn?.(
      `event "${event.type}" not recorded (${(error as Error).message}) — request unaffected`,
    );
  }
}

/** Without DATABASE_URL there is nowhere to write — events are skipped. */
export function createNoopEventStore(): EventStore {
  return { record: () => Promise.resolve(), all: () => Promise.resolve([]) };
}

export interface RecordedEvent extends AppEvent {
  createdAt: Date;
}

/** In-memory adapter for tests: exposes what was recorded. */
export function createMemoryEventStore(
  now: () => Date = () => new Date(),
): EventStore & { rows: RecordedEvent[] } {
  const rows: RecordedEvent[] = [];
  return {
    rows,
    all: () => Promise.resolve([...rows]),
    record: (event) => {
      rows.push({ ...event, createdAt: now() });
      return Promise.resolve();
    },
  };
}
