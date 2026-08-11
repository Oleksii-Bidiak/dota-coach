import { describe, expect, it } from "vitest";

import { MATCH_FOR_REPORT_QUERY, PLAYER_MATCH_HISTORY_QUERY } from "./queries";

/**
 * SPEC-0051: IMP left the per-match path, and the point of that decision is
 * that the vendor dependency leaves — a field still FETCHED and then discarded
 * would keep the dependency while losing the number.
 *
 * The guarantee is the same shape SPEC-0037 uses for the replay-acquisition
 * pin: a module cannot ask for what its text does not contain. Case-insensitive
 * on purpose — it catches the match-level `averageImp` as well as the
 * per-player `imp`, and both had to go.
 */
describe("the shipped queries do not ask STRATZ for IMP", () => {
  it.each([
    ["MATCH_FOR_REPORT_QUERY", MATCH_FOR_REPORT_QUERY],
    ["PLAYER_MATCH_HISTORY_QUERY", PLAYER_MATCH_HISTORY_QUERY],
  ])("%s contains no imp token", (_name, query) => {
    expect(query).not.toMatch(/imp/i);
  });
});
