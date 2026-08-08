package parse

import "strings"

// HeroDeath is one hero death with its killer NAMED, including when the killer
// is not a hero (SPEC-0041).
//
// The gap it fills: `DeathEvent.killerHeroId` is simply ABSENT for such a
// death, so `attributeDeaths` cannot tell "killed by the jungle" from "killer
// unknown" and stays silent for both. No vendor can close it — STRATZ playback
// carries `deathTimeRemainingSeconds` and no death events at all. Measured
// across the banked corpus: 3,532 of 121,087 deaths (2.92%) carry no killer.
type HeroDeath struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`
	VictimHeroID int32   `json:"victimHeroId"`
	/** One of the killerKind* constants below. */
	KillerKind string `json:"killerKind"`
	KillerTeam uint32 `json:"killerTeam"`
	/** Valve's own key for the killing unit, as the log spells it. */
	KillerUnit string `json:"killerUnit"`
	/**
	 * The hero when the killer IS one, and the OWNER when the killer is a unit
	 * a hero controls. Absent (0 ⇒ omitted) when neither applies — a wild
	 * neutral or a lane creep belongs to nobody.
	 */
	KillerHeroID int32 `json:"killerHeroId,omitempty"`

	// Working state, never on the wire.
	victimName   string
	killerIsHero bool
}

// The closed set. Kept as strings rather than an int enum on purpose: the
// TypeScript edge reads these directly and ADR-0015 bans shipping an opaque
// int whose meaning lives only in our heads.
const (
	killerHero             = "hero"
	killerDominatedNeutral = "dominated-neutral"
	killerSummon           = "summon"
	killerWildNeutral      = "wild-neutral"
	killerLaneCreep        = "lane-creep"
	killerTower            = "tower"
	killerOther            = "other"
)

// Dota's team id for unowned neutrals.
//
// MEASURED, not looked up (SPEC-0037 neutral-creep report, match 8919981737 —
// an Enchantress game, so wild and dominated creeps of ONE name appear in one
// replay): `neutral_enraged_wildkin` arrives team 4 ×1 and team 2 ×8,
// `neutral_mud_golem_split` 2/1, `polar_furbolg_ursa_warrior` 3/2. A dominated
// creep joins its owner's team; only the wild ones stay 4.
const neutralTeam = 4

// Valve's own prefix for a neutral camp unit. The same rule the §F decode
// cross-checked against STRATZ's `isNeutral`, which is why it is a discriminator
// and not a guess — and why neither half of this classification needs a
// hardcoded list of unit names.
const neutralUnitPrefix = "npc_dota_neutral_"

// classify decides what killed the hero.
//
// Order matters and is the argument: the attacker flag wins first because the
// log is authoritative about heroes; team 4 then separates a WILD neutral from
// a dominated one carrying the identical name; the neutral prefix separates a
// dominated camp creep from a hero's own summon; and only then does a resolved
// owner make it a summon at all.
func classify(killerName string, killerTeam uint32, isHero bool, owner int32) string {
	switch {
	case isHero:
		return killerHero
	case killerTeam == neutralTeam:
		// Roshan lands here too, and it is left that way deliberately: he IS
		// unowned team 4, dying to him IS teachable, and an explicit bucket
		// would be a hardcoded unit name — the thing Q1's answer refuses. The
		// cost is cosmetic and real: the copy renders "a wild npc_dota_roshan".
		// Worth a nicer noun if anyone touches the wording; not worth a list.
		return killerWildNeutral
	case strings.HasPrefix(killerName, neutralUnitPrefix):
		return killerDominatedNeutral
	case owner != 0:
		return killerSummon
	case isLaneCreep(killerName):
		return killerLaneCreep
	case isStructure(killerName):
		return killerTower
	default:
		// Kept with its name rather than dropped: an unhandled killer must be a
		// visible row, because the alternative is the silence this spec exists
		// to end.
		return killerOther
	}
}

// isLaneCreep covers the whole lane wave, which Valve spells in TWO families.
//
// The second family is why this is a function rather than the one prefix test
// it used to be. Measured over the corpus (2026-08-08, `pnpm probe:killer-join`,
// 0 vendor calls): the siege catapult's key omits the `creep_` infix —
// `npc_dota_goodguys_siege`, `npc_dota_badguys_siege`, and their `_upgraded` /
// `_upgraded_mega` forms — so **25 hero deaths to a catapult sat in `other`**
// while the melee creep walking beside it classified correctly.
//
// That it belongs to the wave is not an assumption either: in the creep stream
// the siege unit dies alongside the lane creeps (`npc_dota_goodguys_siege` 20
// deaths against `npc_dota_creep_goodguys_melee` 552 in the same two matches),
// which is the wave being cleared.
//
// The four spellings are matched by prefix rather than listed, so an
// `_upgraded` form Valve adds next patch is covered without an edit. A bare
// `Contains(name, "siege")` would be shorter and would also claim any future
// unit with "siege" in its name; the team prefix is what makes it the LANE's
// catapult and not a word.
func isLaneCreep(name string) bool {
	return strings.HasPrefix(name, "npc_dota_creep_") ||
		strings.HasPrefix(name, "npc_dota_goodguys_siege") ||
		strings.HasPrefix(name, "npc_dota_badguys_siege")
}

// isStructure covers every immovable thing that can kill a hero, not only
// towers — the `tower` class name is the label for the whole group, because
// "you dove a building" is one lesson and not four.
//
// `fountain` was added 2026-08-08 after the first re-parse put `dota_fountain`
// in `other`: it matches none of the building suffixes and does not even start
// with `npc_dota_`. Behaviourally this changes nothing (both buckets are
// silent) — it stops the classification being wrong about a name a reader
// would otherwise assume was deliberate.
func isStructure(name string) bool {
	for _, part := range [...]string{"_tower", "_fort", "_rax", "_barracks", "fountain"} {
		if strings.Contains(name, part) {
			return true
		}
	}
	return false
}

// attributeHeroDeaths names each killer, reusing the owner map the creep
// stream already built.
//
// Reusing it is the point rather than a shortcut: `attributeOwned` resolves
// (unit name, team) → owner through Valve's OWN last-hit counter, and that join
// is audited at 99.054% over 504 parsed matches. Deriving a second, independent
// owner map here would be a second thing to be wrong.
//
// A unit that killed a hero but never last-hit a creep is simply unresolved,
// and classifies on its name — which is why `dominated-neutral` is decided by
// the prefix BEFORE the owner lookup rather than after it.
func (c *creepCollector) attributeHeroDeaths(byName map[string]int32) {
	for i := range c.heroDeaths {
		death := &c.heroDeaths[i]
		death.VictimHeroID = byName[normalizeUnitName(death.victimName)]
		owner := int32(0)
		if death.killerIsHero {
			owner = byName[normalizeUnitName(death.KillerUnit)]
		} else if hero, ok := c.ownedBy[unitKey{death.KillerUnit, death.KillerTeam}]; ok {
			owner = hero
		}
		death.KillerKind = classify(
			death.KillerUnit, death.KillerTeam, death.killerIsHero, owner)
		// A wild neutral and a lane creep belong to nobody, so the owner is
		// dropped rather than reported as 0 — the field's absence is the claim.
		if death.KillerKind == killerHero ||
			death.KillerKind == killerSummon ||
			death.KillerKind == killerDominatedNeutral {
			death.KillerHeroID = owner
		}
	}
}

// flushHeroDeaths emits every death whose VICTIM resolved.
//
// The victim is the requirement and the killer is not: "something we could not
// name killed you at 14:20" is still a true and useful row, and it is exactly
// the population `killerHeroId`'s absence has been hiding. A death whose victim
// does not resolve is a hero this parse never identified, which the §D refusal
// would already have caught.
func (c *creepCollector) flushHeroDeaths(emit func(HeroDeath) error) error {
	for _, death := range c.heroDeaths {
		if death.VictimHeroID == 0 {
			continue
		}
		if err := emit(death); err != nil {
			return err
		}
	}
	return nil
}
