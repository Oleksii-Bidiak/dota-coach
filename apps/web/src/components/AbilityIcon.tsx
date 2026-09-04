import { abilityIconUrl, displayNameForKey } from "@dotacoach/core";
import { useState } from "react";

import { useUiStrings } from "../i18n";

/**
 * Ability/item icon from Valve's static CDN — `HeroPortrait.tsx`'s exact
 * shape (Phase 7.1, 07.1-02, D-03): local `failed` state flipped by the
 * browser's own `onError`, decorative `alt=""`, lazy loading, `null` rather
 * than a broken-image glyph. `abilityIconUrl` always returns a string
 * (RESEARCH.md Focus Q1 — there is no closed set of ~1,300 abilities/items
 * to pre-validate against, the way `HERO_CDN_NAMES` validates a ~130-hero
 * roster), so unlike `HeroPortrait` the only failure this component degrades
 * on is a 404 from the CDN itself, never an `undefined` URL.
 *
 * **The one divergence from `HeroPortrait`, stated because it is the one
 * place the shape must NOT be copied blindly:** a hero portrait always sits
 * beside GUARANTEED sibling name text elsewhere on screen («Табло»); a
 * matrix row has no such guarantee. So this component stays icon-only and
 * never renders text — {@link AbilityLabel} below is the row unit that owns
 * the text, and it never gates on whether the icon loaded.
 */
export function AbilityIcon({ abilityKey }: { abilityKey: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={abilityIconUrl(abilityKey)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-6 w-6 flex-none rounded-art object-cover"
    />
  );
}

/**
 * The matrix row's ability cell (D-03): icon plus name, two INDEPENDENT
 * lookups that never gate each other — `abilityIconUrl` always attempts a
 * fetch, `displayNameForKey` may resolve to nothing. Five of eight names
 * RESEARCH.md found unresolved on the live corpus still had a working icon
 * (`nevermore_shadowraze2` and siblings), so assuming one implies the other
 * would blank real rows that a reader could otherwise scan by icon alone.
 *
 * Falls back to the raw datafeed key as the visible text when no display
 * name is verified — never a blank label, never an invented name
 * (`displayNameForKey`'s own "no entry means no verified name" contract).
 * When a name DOES resolve, the raw key stays reachable via `title` — a
 * founder checking a row against his own replay needs the exact key Valve's
 * log used, and the display name alone would hide it.
 */
export function AbilityLabel({ abilityKey }: { abilityKey: string }) {
  const t = useUiStrings();
  const name = displayNameForKey(abilityKey);
  return (
    <span
      className="flex items-center gap-2"
      title={t.abilityMatrixRawKeyTitle(abilityKey)}
    >
      <AbilityIcon abilityKey={abilityKey} />
      <span>{name ?? abilityKey}</span>
    </span>
  );
}
