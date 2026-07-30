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
  type StratzTransport,
} from "./stratz/client";
export {
  mapStratzHeroBenchmark,
  mapStratzMatch,
  mapStratzMatchFacts,
  mapStratzRecentMatches,
} from "./stratz/map";
// The query text itself, so the SPEC-0022 probe can measure what is actually
// sent rather than a second copy of it that would drift.
export { MATCH_FOR_REPORT_QUERY } from "./stratz/queries";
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
  type OpenDotaClient,
  type OpenDotaTransport,
  type PublicMatchQuery,
  type PublicMatchRow,
} from "./opendota/client";
