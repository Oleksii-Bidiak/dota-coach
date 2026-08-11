import { displayNameForKey } from "@dotacoach/core";
import { Card, SectionHeading } from "@dotacoach/ui";
import { useQuery } from "@tanstack/react-query";

import { fetchMatchDamage, type DamageHero } from "../api";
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
 * Two things it must say out loud rather than imply, both measured:
 * absence of the stream is «nobody looked» and not a zero, and a hero's total
 * is not the client's, because the client credits a hero for their summons
 * while we name the summon.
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

function HeroRow({ hero }: { hero: DamageHero }) {
  const t = useUiStrings();
  return (
    <li className="border-t border-slate-800 py-3">
      <p className="font-medium text-slate-100">{hero.heroName}</p>
      <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-slate-300 sm:grid-cols-5">
        <div>
          <dt className="text-slate-400">{t.damageDealtToHeroes}</dt>
          <dd>{hero.dealtToHeroes.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.damageTakenFromHeroes}</dt>
          <dd>{hero.takenFromHeroes.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.damageToBuildings}</dt>
          <dd>{hero.dealtToBuildings.toLocaleString()}</dd>
        </div>
        <div>
          <dt className="text-slate-400">{t.damageToOther}</dt>
          <dd>{hero.dealtToOther.toLocaleString()}</dd>
        </div>
        {/* Both rendered only when they happened: a column of zeros on eight of
            ten heroes is noise around the one number worth seeing. They exist
            as their own fields because both are excluded from `dealtToHeroes` —
            which is what makes that column equal Valve's own counter — so
            dropping them from the screen would hide damage the player spent. */}
        {hero.selfInflicted > 0 && (
          <div>
            <dt className="text-slate-400">{t.damageSelfInflicted}</dt>
            <dd>{hero.selfInflicted.toLocaleString()}</dd>
          </div>
        )}
        {hero.dealtToIllusions > 0 && (
          <div>
            <dt className="text-slate-400">{t.damageToIllusions}</dt>
            <dd>{hero.dealtToIllusions.toLocaleString()}</dd>
          </div>
        )}
      </dl>
      {hero.bySource.length > 0 && (
        <p className="mt-1 text-sm text-slate-400">
          <span className="text-slate-500">{t.damageSourcesLabel}: </span>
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
  const t = useUiStrings();
  const query = useQuery({
    queryKey: ["damage", steamAccountId, matchId],
    queryFn: () => fetchMatchDamage(steamAccountId, matchId),
  });

  if (query.isPending || query.isError) return null;
  const data = query.data;

  return (
    <section aria-label={t.damageHeading} className="mt-6">
      <SectionHeading>{t.damageHeading}</SectionHeading>
      {data.coverage !== "ok" ? (
        // One named line, never an empty table: the whole read edge keeps
        // «nobody looked» apart from «nothing happened», and this is where a
        // careless UI would throw that away.
        <Card>
          <p className="text-sm text-slate-400">{t.damageNoStream}</p>
        </Card>
      ) : (
        <Card>
          <ul>
            {data.heroes.map((hero) => (
              <HeroRow key={hero.heroId} hero={hero} />
            ))}
          </ul>
          {data.unattributed.length > 0 && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              <p className="font-medium text-slate-200">
                {t.damageUnattributedHeading}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {t.damageUnattributedNote}
              </p>
              <ul className="mt-2 text-sm text-slate-300">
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
