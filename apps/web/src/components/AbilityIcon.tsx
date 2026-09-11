import {
  abilityIconUrl,
  displayNameForKey,
  humaniseAbilityKey,
} from "@dotacoach/core";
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
 * **An unverified name reads as WORDS, with the raw key under it** (founder
 * ruling 2026-09-11, canvas variant C). It used to print the key bare, and
 * `ogre_magi_frost_armor` sat in snake_case beside «Infernal Blade» on the
 * live screen. `humaniseAbilityKey` takes the words already inside the key
 * and nothing else — no table, no mapping, no guess about which hero or
 * ability it belongs to, because we have none and inventing one is the trap
 * this repo has paid for twice. The raw key stays VISIBLE beneath rather
 * than only in `title`: it is the thing that says «this is a key we could
 * not name», and without it the humanised words would read as a real name.
 *
 * When a name DOES resolve, nothing changes — the display name alone, with
 * the raw key reachable via `title`, because a founder checking a row
 * against his own replay needs the exact key Valve's log used.
 */
/**
 * @param name an override for keys Valve has no name for because they are
 * NOT Valve's. `PLAIN_ATTACK` is ours (`damageSummary.ts`), so no snapshot
 * can answer for it and `humaniseAbilityKey` would print our constant back
 * at the reader. The override is passed by the section that knows the
 * vocabulary — never guessed here, and never a second table of names
 * (`humaniseAbilityKey` consults none, on purpose).
 *
 * **An overridden row carries NO raw-key tooltip, and that is the point of
 * the override rather than a detail of it.** The tooltip exists so a founder
 * checking a row against his own replay has the exact key Valve's log used;
 * printing «Ключ датафіда: PLAIN_ATTACK» would send him looking for a field
 * no replay contains, which is this repository's oldest failure mode — a
 * name asserted because a name was expected — wearing a tooltip. A key we
 * invented has no datafeed spelling to show.
 */
export function AbilityLabel({
  abilityKey,
  name: override,
}: {
  abilityKey: string;
  name?: string;
}) {
  const t = useUiStrings();
  const name = override ?? displayNameForKey(abilityKey);
  const rawKeyTitle =
    override === undefined ? t.abilityMatrixRawKeyTitle(abilityKey) : undefined;
  if (name !== undefined) {
    return (
      <span className="flex items-center gap-2" title={rawKeyTitle}>
        <AbilityIcon abilityKey={abilityKey} />
        <span>{name}</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2" title={rawKeyTitle}>
      <AbilityIcon abilityKey={abilityKey} />
      <span className="flex min-w-0 flex-col">
        <span className="text-muted">{humaniseAbilityKey(abilityKey)}</span>
        <span className="font-mono text-copy-3xs text-dim">{abilityKey}</span>
      </span>
    </span>
  );
}
