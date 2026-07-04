import { describe, expect, it } from "vitest";

import { bracketFromRankTier, parseSteamAccountId } from "./player";

describe("bracketFromRankTier", () => {
  it("maps each medal digit to its bracket", () => {
    expect(bracketFromRankTier(11)).toBe("herald");
    expect(bracketFromRankTier(25)).toBe("guardian");
    expect(bracketFromRankTier(33)).toBe("crusader");
    expect(bracketFromRankTier(42)).toBe("archon");
    expect(bracketFromRankTier(54)).toBe("legend");
    expect(bracketFromRankTier(61)).toBe("ancient");
    expect(bracketFromRankTier(75)).toBe("divine");
    expect(bracketFromRankTier(80)).toBe("immortal");
  });

  it("returns undefined for uncalibrated players", () => {
    expect(bracketFromRankTier(null)).toBeUndefined();
    expect(bracketFromRankTier(undefined)).toBeUndefined();
    expect(bracketFromRankTier(0)).toBeUndefined();
  });

  it("returns undefined for out-of-range values", () => {
    expect(bracketFromRankTier(5)).toBeUndefined();
    expect(bracketFromRankTier(90)).toBeUndefined();
    expect(bracketFromRankTier(-20)).toBeUndefined();
  });
});

describe("parseSteamAccountId", () => {
  it("passes a Steam32 id through", () => {
    expect(parseSteamAccountId("86745912")).toBe(86745912);
    expect(parseSteamAccountId("  106863163  ")).toBe(106863163);
  });

  it("converts a Steam64 id (needs BigInt — above 2^53)", () => {
    expect(parseSteamAccountId("76561198047011640")).toBe(86745912);
  });

  it("extracts the id from profile URLs", () => {
    expect(
      parseSteamAccountId(
        "https://steamcommunity.com/profiles/76561198047011640",
      ),
    ).toBe(86745912);
    expect(
      parseSteamAccountId("https://www.dotabuff.com/players/86745912"),
    ).toBe(86745912);
    expect(parseSteamAccountId("https://stratz.com/players/106863163")).toBe(
      106863163,
    );
  });

  it("ignores digits in query strings and fragments", () => {
    expect(
      parseSteamAccountId(
        "https://www.dotabuff.com/players/86745912?date=20260704",
      ),
    ).toBe(86745912);
  });

  it("returns undefined for garbage instead of guessing", () => {
    expect(parseSteamAccountId("")).toBeUndefined();
    expect(parseSteamAccountId("my profile")).toBeUndefined();
    expect(parseSteamAccountId("123")).toBeUndefined(); // too short to be an id
    expect(parseSteamAccountId("76561197960265728")).toBeUndefined(); // offset itself → 0
  });
});
