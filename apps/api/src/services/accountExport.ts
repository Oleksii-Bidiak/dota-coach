import {
  isStructuredReport,
  renderStructuredReport,
  stripRenderRefs,
} from "@dotacoach/core";
import { mapStratzMatch } from "@dotacoach/dota-client";
import { eq, inArray } from "drizzle-orm";

import { accountCohort } from "../corpus/ingest";
import type { createDb } from "../db";
import type { StoredReportPayload } from "../reports/reportStore";
import {
  captureEntitlements,
  corpusLabels,
  events,
  focusSelections,
  ingestRuns,
  matches,
  playerMatchSummaries,
  reports,
  roomReports,
  rooms,
  sessions,
} from "../db/schema";

/**
 * Account export (SPEC-0013). The mirror of erasure, and a harder problem:
 * deletion only has to name the right tables, while export has to name the
 * right FIELDS. Handing someone a row that happens to contain nine other
 * players is a disclosure, not a service.
 *
 * So the manifest here is (table, filter, projection), and every table in the
 * schema carries an explicit in-or-out decision with a reason — held against
 * the live schema by a test, exactly like the deletion manifest.
 */

/** What a section of the export is, so the manifest can explain itself. */
export interface ExportSection {
  table: string;
  /** Rows written. Zero is a fact worth stating, not a section to omit. */
  rows: number;
  /** Why this table is in the export, and what was left out of it. */
  note: string;
}

export interface AccountExport {
  steamAccountId: number;
  generatedAt: string;
  sections: ExportSection[];
  data: {
    history: unknown[];
    reports: unknown[];
    rooms: unknown[];
    roomReports: unknown[];
    focusSelections: unknown[];
    events: unknown[];
    matches: unknown[];
    corpusLabels: unknown[];
    ingestRuns: unknown[];
    captureEntitlements: unknown[];
    sessions: unknown[];
  };
}

/** Tables an export deliberately leaves out, and why. */
export const EXPORT_EXCLUDED = [
  // Bracket aggregates over thousands of players. Not about this person.
  "benchmarks",
  // Raw positions-over-time for all ten players of a public game (SPEC-0026).
  // The `matches` projection exists because nine other people did not consent
  // to being exported; playback is the same problem at every 1.5 seconds of
  // the game, and no projection of it is a shipped product surface yet.
  "match_playback",
  // Per-vendor daily call totals. Operational, no subject.
  "vendor_call_counters",
  // "This match id answered empty on this date" (SPEC-0036). Keyed by match,
  // about our vendor rather than about a person — same call as match_playback.
  "playback_capture_attempts",
  // Our own parse of one public game's replay (SPEC-0037). Same problem as
  // match_playback and a strictly larger one: it is positions-over-time for
  // all ten players at a FINER cadence than STRATZ serves, and the nine others
  // did not consent to being exported.
  "match_replay_derived",
  // Episode facts derived FROM match_replay_derived/match_playback
  // (SPEC-0068): the same ten public players' data recomputed, keyed by
  // match, no steam_account_id column — the same call as its sources, for
  // the same reason.
  "match_episode_facts",
  // "This match's replay was already 502 on this date" (SPEC-0037).
  // Operational, keyed by match, no subject.
  "replay_acquisition_attempts",
  // "This match's replay came from CDN host N" (SPEC-0052). A number naming a
  // machine of Valve's, keyed by match — operational infrastructure, and it
  // says nothing about any player in the game.
  "replay_reach_observations",
  // A nonce string Steam chose plus when we saw it. No account, by design.
  "openid_nonces",
  // Live single-use sign-in codes. Exporting one would export a credential.
  "auth_handoff",
] as const;

/** Tables an export includes, in the order they appear in the document. */
export const EXPORT_INCLUDED = [
  "player_match_summaries",
  "reports",
  "rooms",
  "room_reports",
  "focus_selections",
  "events",
  "matches",
  "corpus_labels",
  "ingest_runs",
  "capture_entitlements",
  "sessions",
] as const;

/**
 * The only part of a cached match that may be handed to ONE of its ten
 * players. Their own player object in full; for the other nine, the hero and
 * the side and nothing else — enough to read "died to Lina at 8:14", far short
 * of nine strangers' per-minute timelines.
 *
 * Built as a whitelist over the MAPPED domain type rather than a redaction
 * pass over `raw`: a redaction list starts leaking the day STRATZ adds a
 * field, a whitelist does not.
 */
function projectMatch(raw: unknown, steamAccountId: number): unknown {
  const match = mapStratzMatch(raw);
  const mine = match.players.find((p) => p.steamAccountId === steamAccountId);
  // Not their match — skip it entirely rather than emit ten strangers under a
  // heading that promises "your own record in full".
  if (mine === undefined) return undefined;
  return {
    matchId: match.matchId,
    startDateTime: match.startDateTime,
    durationSeconds: match.durationSeconds,
    bracket: match.bracket,
    isRanked: match.isRanked,
    didRadiantWin: match.didRadiantWin,
    you: mine,
    others: match.players
      .filter((p) => p.steamAccountId !== steamAccountId)
      .map((p) => ({ heroId: p.heroId, isRadiant: p.isRadiant })),
  };
}

/**
 * SPEC-0031: a structured row exports RENDERED in its generation locale — the
 * person gets prose, never an internal ref format (review 2026-08-02). Legacy
 * rows pass through.
 *
 * Deliberately WIDER than the served report rather than identical to it: this
 * row is Art. 15 completeness, so it keeps `measuredFacts`, which
 * `outwardShape` strips from the API response as pre-display-cap numbers. The
 * export answers «what do you hold», not «what did I see».
 */
export function renderExportedReport(payload: StoredReportPayload): unknown {
  return isStructuredReport(payload)
    ? stripRenderRefs(renderStructuredReport(payload, payload.generatedLocale))
    : payload;
}

/**
 * Reads everything this account can be given, in one transaction so the
 * document is a consistent snapshot rather than a series of moments.
 */
export async function exportAccount(
  db: ReturnType<typeof createDb>,
  steamAccountId: number,
  now: () => number = () => Date.now(),
): Promise<AccountExport> {
  const cohort = accountCohort(steamAccountId);

  return db.transaction(async (tx) => {
    const history = await tx
      .select()
      .from(playerMatchSummaries)
      .where(eq(playerMatchSummaries.steamAccountId, steamAccountId));
    const reportRows = await tx
      .select()
      .from(reports)
      .where(eq(reports.steamAccountId, steamAccountId));
    // Never the token: like a session token, a room link is a live credential
    // granting guest access, not a record of the past (SPEC-0073).
    const roomRows = await tx
      .select({
        id: rooms.id,
        matchId: rooms.matchId,
        createdAt: rooms.createdAt,
        revokedAt: rooms.revokedAt,
      })
      .from(rooms)
      .where(eq(rooms.steamAccountId, steamAccountId));
    const roomReportRows = await tx
      .select()
      .from(roomReports)
      .where(eq(roomReports.steamAccountId, steamAccountId));
    const focusRows = await tx
      .select()
      .from(focusSelections)
      .where(eq(focusSelections.steamAccountId, steamAccountId));
    const eventRows = await tx
      .select()
      .from(events)
      .where(eq(events.steamAccountId, steamAccountId));
    const labels = await tx
      .select()
      .from(corpusLabels)
      .where(eq(corpusLabels.cohort, cohort));
    const runs = await tx
      .select()
      .from(ingestRuns)
      .where(eq(ingestRuns.cohort, cohort));
    const entitlements = await tx
      .select()
      .from(captureEntitlements)
      .where(eq(captureEntitlements.steamAccountId, steamAccountId));
    // Never the token: it is a live credential, not a record of the past.
    const sessionRows = await tx
      .select({
        createdAt: sessions.createdAt,
        verifiedAt: sessions.verifiedAt,
      })
      .from(sessions)
      .where(eq(sessions.steamAccountId, steamAccountId));

    const matchIds = history.map((row) => row.matchId);
    const cached =
      matchIds.length === 0
        ? []
        : await tx
            .select()
            .from(matches)
            .where(inArray(matches.matchId, matchIds));
    const projected: unknown[] = [];
    let unreadable = 0;
    for (const row of cached) {
      try {
        const one = projectMatch(row.raw, steamAccountId);
        if (one === undefined) unreadable += 1;
        else projected.push(one);
      } catch {
        // A payload the mapper cannot read is skipped rather than exported
        // raw — raw is exactly what must not leave.
        unreadable += 1;
      }
    }

    return {
      steamAccountId,
      generatedAt: new Date(now()).toISOString(),
      sections: [
        {
          table: "player_match_summaries",
          rows: history.length,
          note: "Your ranked history as the vendor returned it, one row per match.",
        },
        {
          table: "reports",
          rows: reportRows.length,
          note: "Coach reports generated about you. Derived data — provided for completeness (Art. 15), not because it is data you supplied.",
        },
        {
          table: "rooms",
          rows: roomRows.length,
          note: "Match rooms you created, including revoked ones. The room token is NOT included — it is a live credential granting guest access, like a session token.",
        },
        {
          table: "room_reports",
          rows: roomReportRows.length,
          note: "Rooms you attached your personal report to, and when. Only your own attachments — other players' are theirs.",
        },
        {
          table: "events",
          rows: eventRows.length,
          note: "Product events recorded for you, including the text of any feedback you sent.",
        },
        {
          table: "matches",
          rows: projected.length,
          note:
            "Cached matches you played in, PROJECTED: your own player record in full, and for the other nine players only hero and side. They did not consent to being exported to you." +
            (unreadable > 0
              ? ` ${unreadable} payload(s) the current mapper could not read were skipped rather than exported raw.`
              : ""),
        },
        {
          table: "focus_selections",
          rows: focusRows.length,
          note: "Goals you chose for yourself, including retired ones — a retired goal stays because games were judged against it.",
        },
        {
          table: "corpus_labels",
          rows: labels.length,
          note: "Which of your matches were collected into the development corpus.",
        },
        {
          table: "ingest_runs",
          rows: runs.length,
          note: "Collection runs carried out for your account.",
        },
        {
          table: "capture_entitlements",
          rows: entitlements.length,
          note: "Your playback-capture subscription: which plan, until when, and when the capture last ran for you.",
        },
        {
          table: "sessions",
          rows: sessionRows.length,
          note: "When you signed in, and whether Steam verified it. Tokens are NOT included — a token is a live credential.",
        },
      ],
      data: {
        history: history.map((row) => row.raw),
        reports: reportRows.map((row) => ({
          ...row,
          report: renderExportedReport(row.report as StoredReportPayload),
        })),
        rooms: roomRows,
        roomReports: roomReportRows,
        focusSelections: focusRows,
        events: eventRows,
        matches: projected,
        corpusLabels: labels,
        ingestRuns: runs,
        captureEntitlements: entitlements,
        sessions: sessionRows,
      },
    };
  });
}
