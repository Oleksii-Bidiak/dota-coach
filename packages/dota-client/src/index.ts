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
export {
  createOpenDotaClient,
  isUsableRankedMatch,
  type OpenDotaClient,
  type OpenDotaTransport,
  type PublicMatchQuery,
  type PublicMatchRow,
} from "./opendota/client";
