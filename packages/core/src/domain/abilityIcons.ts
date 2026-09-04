/**
 * Ability/item icon URL builder (Phase 7.1, `07.1-CONTEXT.md` D-03) — sibling
 * to `heroIcons.ts`, same CDN host: `abilities/` and `items/` are sibling
 * folders of the `heroes/` folder `heroIconUrl` already reads under
 * `dota_react/`. Static assets with no key and no quota — not a vendor API,
 * so the "browser talks only to apps/api" rule doesn't apply.
 *
 * **Verified by live HTTP probe on 2026-09-04**, not recalled
 * (`07.1-RESEARCH.md` § Focus Question 1, the six probed URLs and their
 * status codes): an ability key's icon lives at `abilities/<key>.png`, the
 * key used verbatim. An item key's icon lives at
 * `items/<key-without-item_->.png` — the CDN wants the key WITHOUT the
 * datafeed's `item_` prefix (`items/assault.png` is 200,
 * `items/item_assault.png` is 404), while `displayNameForKey`/
 * `DISPLAY_NAME_BY_KEY` (`mechanics/displayNames.ts`) stay keyed on the
 * PREFIXED key, because that is the same string the replay/datafeed already
 * uses. One function, two different treatments of one string — the prefix is
 * stripped for the CDN URL alone, never for a name lookup.
 *
 * **Diverges from `heroIconUrl` in exactly one way.** `heroIconUrl`
 * pre-validates against a closed ~130-hero roster (`HERO_CDN_NAMES`) and
 * answers `undefined` for an id it does not know — no network round trip
 * needed to know the asset is missing. Abilities and items number in the
 * hundreds and grow every patch (734 abilities + 544 items at the
 * `data/mechanics-snapshot.json` patch stamp alone), so there is nothing to
 * enumerate against: this function ALWAYS returns a string, and the caller's
 * own `<img onError>` (the same mechanism `HeroPortrait` already uses)
 * degrades a 404 to nothing. That is a decision taken with its reason, not an
 * omission.
 *
 * **No name-transform heuristic lives here — ADR-0015's invented-mapping ban.**
 * Research measured five of eight unresolved names (`nevermore_shadowraze2`,
 * `rubick_telekinesis_land`, `spectre_reality`, `centaur_khan_war_stomp`,
 * `nevermore_shadowraze3`) having a WORKING CDN icon with no verified display
 * name, and a levelled item key (`item_dagon_2`) is a legitimately separate,
 * already-named `DISPLAY_NAME_BY_KEY` entry — any digit-stripping or
 * suffix-trimming rule would destroy it. Icon resolution and name resolution
 * are two independent questions; this module answers only the first one.
 */
const ABILITY_ICON_BASE =
  "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/abilities/";
const ITEM_ICON_BASE =
  "https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/items/";
const ITEM_KEY_PREFIX = "item_";

/**
 * CDN icon URL for an ability or item's internal (datafeed) key. Always a
 * string — there is no closed set to validate an unknown key against, so a
 * missing asset degrades at the caller's `<img onError>`, never here.
 */
export function abilityIconUrl(key: string): string {
  if (key.startsWith(ITEM_KEY_PREFIX)) {
    return `${ITEM_ICON_BASE}${key.slice(ITEM_KEY_PREFIX.length)}.png`;
  }
  return `${ABILITY_ICON_BASE}${key}.png`;
}
