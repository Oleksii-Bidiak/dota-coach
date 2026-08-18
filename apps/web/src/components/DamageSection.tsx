import { displayNameForKey } from "@dotacoach/core";
import { Card, Chip, SectionHeading } from "@dotacoach/ui";

import { HeroPortrait } from "./HeroPortrait";
import { useQuery } from "@tanstack/react-query";

import {
  fetchMatchDamage,
  type DamageHero,
  type MatchDamageResponse,
} from "../api";
import { useUiStrings } from "../i18n";

/**
 * The match damage view (SPEC-0046): all ten players, over the stream our own
 * parser banks.
 *
 * **It is a dashboard and it carries no lesson**, which is why it renders below
 * the insights rather than among them: `.claude/rules/analysis-quality.md`
 * calls stat recitation a product with no future, and Valve ships damage
 * accounting itself. What this adds is a person's ability to check our numbers
 * against their memory of the game.
 *
 * Two things it must say out loud rather than imply, both measured: absence of
 * the stream is «nobody looked» and not a zero, and the leading number is the
 * CLIENT's — own hands plus owned units, because that is Valve's own
 * attribution rule (SPEC-0048). What the page still cannot claim is that every
 * summon found its owner: the ones that did not are named, by unit, in the
 * block at the bottom.
 */

/**
 * Valve's own display name where we have one, the mechanically prettified key
 * where we do not (SPEC-0047).
 *
 * The table is generated from Valve's `name_loc` — not knowledge we wrote — so
 * it is not the unverified label table SPEC-0035 bans; that ban is what the
 * previous version of this comment mistook for «no source exists». There is
 * no third branch on purpose: a key the table does not answer for renders as
 * the key, never as an invented label.
 */
function prettifySource(inflictor: string, plainAttack: string): string {
  if (inflictor === "PLAIN_ATTACK") return plainAttack;
  return (
    displayNameForKey(inflictor) ??
    inflictor.replace(/^item_/, "").replace(/_/g, " ")
  );
}

function HeroRow({ hero, isViewer }: { hero: DamageHero; isViewer: boolean }) {
  const t = useUiStrings();
  return (
    <li className="border-t border-hairline py-3">
      <p className="flex items-center gap-2 font-medium text-hi">
        {/* Portrait per the canonical ракурс (SPEC-0075) — alt stays empty
            because the name rides beside it (HeroPortrait's contract). */}
        <HeroPortrait heroId={hero.heroId} />
        {hero.heroName}
        {isViewer && <Chip tone="neutral">{t.youChip}</Chip>}
      </p>
      <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-body sm:grid-cols-5">
        {/* `total` leads, because it is the number this player saw on their own
            end-of-match screen. `dealtToHeroes` stays beside it rather than
            behind the breakdown: which half a player moved is the fact worth
            keeping, and a support whose wards did the work should see that. */}
        <div>
          <dt className="text-muted">{t.damageTotalToHeroes}</dt>
          <dd className="font-medium text-hi">{hero.total.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.damageDealtToHeroes}</dt>
          <dd>{hero.dealtToHeroes.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.damageTakenFromHeroes}</dt>
          <dd>{hero.takenFromHeroes.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.damageToBuildings}</dt>
          <dd>{hero.dealtToBuildings.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-muted">{t.damageToOther}</dt>
          <dd>{hero.dealtToOther.toLocaleString()}</dd>
        </div>
        {/* All three rendered only when they happened: a column of zeros on
            eight of ten heroes is noise around the one number worth seeing.
            They exist as their own fields because each is excluded from
            `dealtToHeroes` — which is what makes that column the player's own
            hands — so dropping them would hide damage the player spent. */}
        {hero.fromOwnedUnits > 0 && (
          <div>
            <dt className="text-muted">{t.damageFromOwnedUnits}</dt>
            <dd>{hero.fromOwnedUnits.toLocaleString()}</dd>
          </div>
        )}
        {hero.selfInflicted > 0 && (
          <div>
            <dt className="text-muted">{t.damageSelfInflicted}</dt>
            <dd>{hero.selfInflicted.toLocaleString()}</dd>
          </div>
        )}
        {hero.dealtToIllusions > 0 && (
          <div>
            <dt className="text-muted">{t.damageToIllusions}</dt>
            <dd>{hero.dealtToIllusions.toLocaleString()}</dd>
          </div>
        )}
      </dl>
      {hero.bySource.length > 0 && (
        <p className="mt-1 text-sm text-muted">
          <span className="text-dim">{t.damageSourcesLabel}: </span>
          {hero.bySource
            .slice(0, 3)
            .map(
              (source) =>
                `${prettifySource(source.inflictor, t.damagePlainAttack)} ${source.value.toLocaleString()}`,
            )
            .join(" · ")}
        </p>
      )}
    </li>
  );
}

export function DamageSection({
  steamAccountId,
  matchId,
}: {
  steamAccountId: number;
  matchId: number;
}) {
  const query = useQuery({
    queryKey: ["damage", steamAccountId, matchId],
    queryFn: () => fetchMatchDamage(steamAccountId, matchId),
  });

  if (query.isPending || query.isError) return null;
  return (
    <DamageSectionBody data={query.data} viewerAccountId={steamAccountId} />
  );
}

/**
 * The presentational half, split off so the room (SPEC-0073) can feed it from
 * the token door — the data is viewer-neutral either way, only the fetch
 * differs. Since SPEC-0075 Phase 2 the rows GROUP BY SIDE (the server names
 * `isRadiant` off the cached roster); rows the roster could not side render
 * in one ungrouped list — an honest malformation, not a hidden one.
 */
export function DamageSectionBody({
  data,
  viewerAccountId,
}: {
  data: MatchDamageResponse;
  viewerAccountId?: number;
}) {
  const t = useUiStrings();
  const radiant = data.heroes.filter((hero) => hero.isRadiant === true);
  const dire = data.heroes.filter((hero) => hero.isRadiant === false);
  const unsided = data.heroes.filter((hero) => hero.isRadiant === undefined);

  const sideList = (label: string, heroes: typeof data.heroes) =>
    heroes.length === 0 ? null : (
      <div>
        <p className="font-mono text-label-sm tracking-label-sm text-dim uppercase">
          {label}
        </p>
        <ul aria-label={label}>
          {heroes.map((hero) => (
            <HeroRow
              key={hero.heroId}
              hero={hero}
              isViewer={
                viewerAccountId !== undefined &&
                hero.steamAccountId === viewerAccountId
              }
            />
          ))}
        </ul>
      </div>
    );

  return (
    <section aria-label={t.damageHeading} className="mt-6">
      <SectionHeading>{t.damageHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        // One named line, never an empty table: the whole read edge keeps
        // «nobody looked» apart from «nothing happened», and this is where a
        // careless UI would throw that away.
        <Card>
          <p className="text-sm text-muted">{t.damageNoStream}</p>
        </Card>
      ) : (
        <Card>
          {/* The SPEC-0056 hole, said once for the section: the phys/magic/
              pure split failed its own decode bar, so the type stays UNNAMED
              — never guessed (the canonical ракурс draws the same hole). */}
          <p className="mb-3 font-mono text-copy-3xs text-dim">
            {t.damageTypeHeading}: {t.damageTypeUnnamed}
          </p>
          <div className="flex flex-col gap-4">
            {sideList("Radiant", radiant)}
            {sideList("Dire", dire)}
            {unsided.length > 0 && (
              <ul>
                {unsided.map((hero) => (
                  <HeroRow key={hero.heroId} hero={hero} isViewer={false} />
                ))}
              </ul>
            )}
          </div>
          {data.unattributed.length > 0 && (
            <div className="mt-4 border-t border-hairline pt-3">
              <p className="font-medium text-hi">
                {t.damageUnattributedHeading}
              </p>
              <p className="mt-1 text-sm text-muted">
                {t.damageUnattributedNote}
              </p>
              <ul className="mt-2 text-sm text-body">
                {data.unattributed.slice(0, 5).map((row) => (
                  <li key={row.unit}>
                    {row.unit.replace(/^npc_dota_/, "").replace(/_/g, " ")}{" "}
                    {row.value.toLocaleString()}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}
