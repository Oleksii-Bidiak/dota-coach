import type { EpisodeFacts } from "../../domain/episodeFacts";
import type { Role } from "../../domain/player";
import type { Locale } from "../../i18n/locale";
import type { MechanicRef } from "../../mechanics/types";
import { mapHalfOf, type MapRegion } from "../regions";

/**
 * Episode rules (SPEC-0069) — the knowledge base that turns episode FACTS
 * (SPEC-0068) into verdicts. ADR-0020 §4: this is a teaching source of the
 * matchup-card class, generalised from «enemy hero» to «your hero × phase ×
 * position», with layered truth — mechanics claims cite the datafeed or a
 * demo-lobby protocol, behavioral rules pass etalon validation BEFORE
 * `status: "shipped"`, and the founder's review gates wording only.
 *
 * **A rule is data, not code.** Conditions form a closed, typed vocabulary
 * over episode factors so that a rule is reviewable line by line, serialisable,
 * and can never smuggle in a computation the validation probe did not measure.
 * A condition on an ABSENT factor fails — silence is always available, and a
 * partial episode gets fewer verdicts, never guessed ones.
 */

/**
 * The closed condition vocabulary. Every field is optional; a rule states only
 * what it needs, and every stated condition must hold. Numeric bounds are
 * inclusive.
 *
 * Deliberately NO clock-time conditions: a «before minute N» rule is the
 * global phase constant ADR-0020 §3 retired. Phase is expressed through
 * `phaseScope`, which reads the episode's match-relative spike (SPEC-0068).
 */
export interface EpisodeRuleConditions {
  /** presence — living enemies in the victim's region (SPEC-0057 alive test). */
  minEnemiesSameRegion?: number;
  maxEnemiesSameRegion?: number;
  /** presence — living allies in the victim's region. */
  minAlliesSameRegion?: number;
  maxAlliesSameRegion?: number;
  /** positioning — grid-unit distance to the nearest living ally. */
  minNearestAllyDistance?: number;
  maxNearestAllyDistance?: number;
  /** positioning — the death's region must be one of these. */
  regionIn?: readonly MapRegion[];
  /** positioning — which half of the river the victim died on, relative to
   * THEIR OWN side ("enemy" = across the river). Needs the victim's side,
   * which the firing context carries. */
  mapHalf?: "own" | "enemy";
  /** control — union disabled seconds in the pre-death window (SPEC-0049). */
  minUnionDisabledSeconds?: number;
  maxUnionDisabledSeconds?: number;
  /** surprise — whether the victim's pre-burst entries were visible to the
   * enemy side. Mind the ~98% base rate and the unmeasured wire semantic
   * (`docs/DATA-VERDICTS.md`) before building on it. */
  visibleToEnemy?: boolean;
  /** price — what the death cost, the player's own numbers. */
  minGoldLost?: number;
  minDowntimeSeconds?: number;
  /** resources — the victim's health as a fraction of THEIR OWN maximum, so
   * the bound self-normalises when a patch moves a hero's base health, which
   * an absolute «under 400 HP» would not (`.claude/rules/analysis-quality.md`
   * § Relative beats absolute). VERIFIED: SPEC-0080 §B2, 88.0 pp ±1.1 pp of
   * placebo separation against a 20 pp bar.
   *
   * There is deliberately no MANA knob beside it: §B4 measured `m_flMana` at
   * 64.8% against a 0.75 bar and the spec's frozen licensing reads «NOT
   * licensed: anything resting on `m_flMana`». `resources.manaFraction` is
   * banked as a fact and judged on by nothing. */
  minHealthFraction?: number;
  maxHealthFraction?: number;
  /** availability — how many of the ITEMS the victim was carrying still had a
   * cooldown running at the death instant (`availability.onCooldownCount`).
   *
   * Named for what it measures, which is possession ∧ readiness and NOT «he
   * had an out»: the third leg of that shape — «and he had the mana» — is
   * closed by §B4, and abilities cannot enter the count at all because their
   * ownership is banked UNFALSIFIED. There is no possession-only knob here,
   * and that is AVAIL-04 made structural: the two surviving legs are welded
   * into one term, so a rule cannot say «he had a Blink» without also saying
   * what its cooldown was doing. */
  minItemsOnCooldown?: number;
  maxItemsOnCooldown?: number;
}

/**
 * One knowledge-base rule. `status` is the truth ladder made structural, and
 * since the founder's 2026-08-15 hybrid decision it has TWO legal paths up:
 *
 * - **Mechanics basis** (`verifiedBy: "datafeed" | "demo-lobby"`): the `why`
 *   is game mechanics with `dependsOn` refs, the trigger is a RELEVANCE
 *   filter over measured facts (the matchup-card model — cards never carried
 *   statistical validation either), and the text NEVER claims «higher
 *   brackets do this less». Ladder: `draft` → `shipped` via
 *   `founderReviewed`. The etalon comparison stays a printed diagnostic.
 * - **Behavioral basis** (`verifiedBy: "etalon-corpus"`): the claim IS
 *   statistical, so it must pass the etalon bar and its scrambled control
 *   (`validation` written by the probe). Ladder: `draft` → `validated` →
 *   `shipped`. The first validation pass (2026-08-15) killed all four
 *   drafts of this class — death-shape frequencies do not separate
 *   brackets, because enemy quality confounds them (SPEC-0057 §C
 *   generalised) — which is why the mechanics path exists at all.
 *
 * `shipped` is the only status the product fires, on either path.
 */
export interface EpisodeRule {
  /** Stable id, `episode:<hero>:<slug>` — reports hold it, so it never
   * derives from array position. */
  id: string;
  /** The victim heroes this rule knows something about. Explicit ids —
   * archetype tags can arrive when three rules genuinely share text. */
  heroIds: readonly number[];
  /** Absent = any role the hero is played in. */
  positionScope?: readonly Role[];
  /** Absent = any phase. Present ⇒ the episode's `phase` factor must be
   * PRESENT and match — an episode without a spike definition gets no
   * phase-scoped verdicts. */
  phaseScope?: "before-spike" | "after-spike";
  conditions: EpisodeRuleConditions;
  /** The mechanism — WHY this death class is this hero's mistake. Explains,
   * never prescribes (the cards' `why` discipline). */
  why: Record<Locale, string>;
  /** What to change. MUST carry a number/window/trigger (SPEC-0003 rule 2 —
   * enforced by the content tests). No patch-volatile numbers (SPEC-0016 §D). */
  action: Record<Locale, string>;
  /** Reviewer-facing provenance: why this is true and the patch it was
   * checked against. Never reaches a user. */
  sourceNote: string;
  /** The truth layer behind the claim (ADR-0020 §4). Behavioral rules earn
   * `etalon-corpus` only through the validation probe. */
  verifiedBy: "datafeed" | "demo-lobby" | "etalon-corpus";
  /** Observables the claim rests on, where it rests on mechanics at all. */
  dependsOn?: readonly [MechanicRef, ...MechanicRef[]];
  status: "draft" | "validated" | "shipped";
  /** Written by the validation probe, never by hand: the etalon comparison
   * this rule's status rests on (behavioral basis) or its printed diagnostic
   * (mechanics basis). */
  validation?: EpisodeRuleValidation;
  /** The date the founder reviewed the wording — the gate `shipped` requires
   * on BOTH paths, and the whole gate on the mechanics path. */
  founderReviewed?: string;
}

export interface EpisodeRuleValidation {
  date: string;
  /** Share of in-scope episodes matching the conditions, per population. The
   * pre-registered direction: the condemned behavior is RARER in the etalon. */
  etalonShare: number;
  targetShare: number;
  etalonEpisodes: number;
  targetEpisodes: number;
  /** The scrambled control (hero scope shuffled) must NOT separate. */
  scrambledSeparates: boolean;
}

/** Glossary — every term a rule's user-facing text leans on, explained for
 * the ~10-games-a-week player (founder requirement, 2026-08-15). Rendered as
 * tooltips by the composition layer; the content test pins coverage. */
export interface GlossaryEntry {
  /** The term as it appears in rule text, lowercase, locale-neutral key. */
  term: string;
  definition: Record<Locale, string>;
}

/**
 * A hero's spike — the purchase that ends their farm phase, consumed by
 * SPEC-0068's `phase` factor. Content, not logic: patch-stamped, reviewed
 * like a card. The FIRST purchase of ANY listed item is the spike.
 */
export interface HeroSpike {
  heroId: number;
  /** Valve item keys, e.g. `item_bfury`. */
  items: readonly [string, ...string[]];
  sourceNote: string;
  patch: string;
}

/** What the firing context knows about the victim beyond the episode. */
export interface EpisodeRuleContext {
  heroId: number;
  isRadiant: boolean;
  /** Absent = unresolved; a position-scoped rule then never fires (the same
   * conservatism `findMatchupCard` applies to role-scoped cards). */
  role?: Role;
}

/** One rule that matched one episode — the raw material composition v2 turns
 * into a `Lesson` with `source: "episode-rule"`. */
export interface EpisodeVerdict {
  rule: EpisodeRule;
  episode: EpisodeFacts;
}

/**
 * Fires the SHIPPED rules against one episode. Pure and deterministic; order
 * follows the rule list. Draft/validated rules never fire in the product —
 * pass them explicitly only from measurement code.
 */
export function fireEpisodeRules(
  episode: EpisodeFacts,
  ctx: EpisodeRuleContext,
  rules: readonly EpisodeRule[],
  options: { includeUnshipped?: boolean } = {},
): EpisodeVerdict[] {
  const verdicts: EpisodeVerdict[] = [];
  for (const rule of rules) {
    if (rule.status !== "shipped" && options.includeUnshipped !== true) {
      continue;
    }
    if (!rule.heroIds.includes(ctx.heroId)) continue;
    if (rule.positionScope !== undefined) {
      if (ctx.role === undefined) continue;
      if (!rule.positionScope.includes(ctx.role)) continue;
    }
    if (rule.phaseScope !== undefined) {
      if (episode.phase === undefined) continue;
      if (episode.phase.label !== rule.phaseScope) continue;
    }
    if (conditionsHold(rule.conditions, episode, ctx)) {
      verdicts.push({ rule, episode });
    }
  }
  return verdicts;
}

/**
 * Whether every factor a condition set references is PRESENT on the episode.
 *
 * The validation probe's denominator: a share computed over episodes where a
 * referenced factor is absent would count coverage gaps as «behavior absent»,
 * and a population with thinner streams (the etalon has no forward streams)
 * would look better-behaved for free. Firing (`conditionsHold`) still fails
 * on absence — this predicate exists so MEASUREMENT scopes to episodes the
 * conditions can actually judge.
 */
export function conditionsEvaluable(
  conditions: EpisodeRuleConditions,
  episode: EpisodeFacts,
): boolean {
  const needsPresence =
    conditions.minEnemiesSameRegion !== undefined ||
    conditions.maxEnemiesSameRegion !== undefined ||
    conditions.minAlliesSameRegion !== undefined ||
    conditions.maxAlliesSameRegion !== undefined;
  if (needsPresence && episode.presence === undefined) return false;
  const needsPositioning =
    conditions.regionIn !== undefined ||
    conditions.mapHalf !== undefined ||
    conditions.minNearestAllyDistance !== undefined ||
    conditions.maxNearestAllyDistance !== undefined;
  if (needsPositioning && episode.positioning === undefined) return false;
  if (
    (conditions.minNearestAllyDistance !== undefined ||
      conditions.maxNearestAllyDistance !== undefined) &&
    episode.positioning?.nearestAllyDistance === undefined
  ) {
    return false;
  }
  const needsControl =
    conditions.minUnionDisabledSeconds !== undefined ||
    conditions.maxUnionDisabledSeconds !== undefined;
  if (needsControl && episode.control === undefined) return false;
  if (
    conditions.visibleToEnemy !== undefined &&
    episode.surprise === undefined
  ) {
    return false;
  }
  if (
    conditions.minGoldLost !== undefined &&
    episode.price?.goldLost === undefined
  ) {
    return false;
  }
  if (
    conditions.minDowntimeSeconds !== undefined &&
    episode.price?.downtimeSeconds === undefined
  ) {
    return false;
  }
  const needsResources =
    conditions.minHealthFraction !== undefined ||
    conditions.maxHealthFraction !== undefined;
  if (needsResources && episode.resources === undefined) return false;
  const needsAvailability =
    conditions.minItemsOnCooldown !== undefined ||
    conditions.maxItemsOnCooldown !== undefined;
  if (needsAvailability && episode.availability === undefined) return false;
  return true;
}

/** Every stated condition must hold; a condition on an absent factor fails. */
export function conditionsHold(
  conditions: EpisodeRuleConditions,
  episode: EpisodeFacts,
  ctx: Pick<EpisodeRuleContext, "isRadiant">,
): boolean {
  const {
    presence,
    positioning,
    control,
    surprise,
    price,
    resources,
    availability,
  } = episode;

  const bounds = (
    value: number | undefined,
    min: number | undefined,
    max: number | undefined,
  ): boolean => {
    if (min === undefined && max === undefined) return true;
    if (value === undefined) return false;
    if (min !== undefined && value < min) return false;
    if (max !== undefined && value > max) return false;
    return true;
  };

  if (
    !bounds(
      presence?.enemiesSameRegion,
      conditions.minEnemiesSameRegion,
      conditions.maxEnemiesSameRegion,
    )
  ) {
    return false;
  }
  if (
    !bounds(
      presence?.alliesSameRegion,
      conditions.minAlliesSameRegion,
      conditions.maxAlliesSameRegion,
    )
  ) {
    return false;
  }
  if (
    !bounds(
      positioning?.nearestAllyDistance,
      conditions.minNearestAllyDistance,
      conditions.maxNearestAllyDistance,
    )
  ) {
    return false;
  }
  if (conditions.regionIn !== undefined) {
    if (positioning === undefined) return false;
    if (!conditions.regionIn.includes(positioning.region)) return false;
  }
  if (conditions.mapHalf !== undefined) {
    if (positioning === undefined) return false;
    const half = mapHalfOf(positioning.x, positioning.y);
    const own = ctx.isRadiant ? "radiant" : "dire";
    const died = half === own ? "own" : "enemy";
    if (died !== conditions.mapHalf) return false;
  }
  if (
    !bounds(
      control?.unionDisabledSeconds,
      conditions.minUnionDisabledSeconds,
      conditions.maxUnionDisabledSeconds,
    )
  ) {
    return false;
  }
  if (conditions.visibleToEnemy !== undefined) {
    if (surprise === undefined) return false;
    if (surprise.visibleToEnemy !== conditions.visibleToEnemy) return false;
  }
  if (!bounds(price?.goldLost, conditions.minGoldLost, undefined)) {
    return false;
  }
  if (
    !bounds(price?.downtimeSeconds, conditions.minDowntimeSeconds, undefined)
  ) {
    return false;
  }
  if (
    !bounds(
      resources?.healthFraction,
      conditions.minHealthFraction,
      conditions.maxHealthFraction,
    )
  ) {
    return false;
  }
  if (
    !bounds(
      availability?.onCooldownCount,
      conditions.minItemsOnCooldown,
      conditions.maxItemsOnCooldown,
    )
  ) {
    return false;
  }
  return true;
}

/** The spike definition for a hero, if the knowledge base carries one. */
export function spikeFor(
  heroId: number,
  spikes: readonly HeroSpike[],
): HeroSpike | undefined {
  return spikes.find((spike) => spike.heroId === heroId);
}
