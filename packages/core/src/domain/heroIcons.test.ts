import { describe, expect, it } from "vitest";

import { HERO_CDN_NAMES, heroIconUrl } from "./heroIcons";
import { HERO_NAMES } from "./heroNames";

describe("hero icons", () => {
  it("covers exactly the ids HERO_NAMES knows (parity contract)", () => {
    expect(Object.keys(HERO_CDN_NAMES).sort()).toEqual(
      Object.keys(HERO_NAMES).sort(),
    );
  });

  it("builds a CDN portrait url from the short name", () => {
    expect(heroIconUrl(42)).toBe(
      "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/skeleton_king.png",
    );
  });

  it("returns undefined for an unknown hero id", () => {
    expect(heroIconUrl(9999)).toBeUndefined();
  });

  it("uses only cdn-safe short names (lowercase ascii + underscore)", () => {
    for (const name of Object.values(HERO_CDN_NAMES)) {
      expect(name).toMatch(/^[a-z_]+$/);
    }
  });
});
