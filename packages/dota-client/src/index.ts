/**
 * Typed STRATZ client. Server-side only — never import this package from
 * apps/web. Every public function returns domain types from @dotacoach/core
 * or a raw payload destined for the Postgres cache (ADR-0006); vendor shapes
 * never leak past the `mapStratz*` edge (rule: .claude/rules/dota-data.md).
 */
export { DotaClientError } from "./errors";
export {
  createStratzClient,
  type DotaClient,
  type DotaClientConfig,
  type LeaderboardDivision,
  type LeaderboardSource,
  type PlaybackSource,
  type StratzTransport,
} from "./stratz/client";
export {
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzMatchFacts,
  mapStratzRecentMatches,
} from "./stratz/map";
export { mapStratzPlayback } from "./stratz/mapPlayback";
// The query text itself, so the SPEC-0022 probe can measure what is actually
// sent rather than a second copy of it that would drift. PLAYBACK_QUERY is
// exported for the same reason: eval's rescue tool must send the exact query
// the capture CLI sends (SPEC-0026).
export { MATCH_FOR_REPORT_QUERY, PLAYBACK_QUERY } from "./stratz/queries";
export {
  createValveDatafeedClient,
  type PatchNotes,
  type PatchRelease,
  type ValveDatafeedClient,
  type ValveTransport,
} from "./valve/client";
export {
  createOpenDotaClient,
  isUsableRankedMatch,
  type MatchRoleFacts,
  type OpenDotaClient,
  type OpenDotaTransport,
  type PlayerRoleFacts,
  type PublicMatchQuery,
  type PublicMatchRow,
  type ReplayFacts,
  type ReplaySource,
  type RoleSource,
} from "./opendota/client";
