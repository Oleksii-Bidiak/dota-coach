package parse

import "strings"

// HeroDeath is one hero death with its killer NAMED, including when the killer
// is not a hero (SPEC-0041), and — since SPEC-0086 Task 1 (01.3-09) — with
// every one of the 35 fields `docs/generated/replay-schema.json`'s
// `DOTA_COMBATLOG_DEATH` entry carries. 34 map to a json tag below; the 35th,
// `type`, is the stream's own discriminator (`creeps.go` tests it before this
// branch is even reached) and is never a struct field here.
//
// The gap it fills: `DeathEvent.killerHeroId` is simply ABSENT for such a
// death, so `attributeDeaths` cannot tell "killed by the jungle" from "killer
// unknown" and stays silent for both. No vendor can close it — STRATZ playback
// carries `deathTimeRemainingSeconds` and no death events at all. Measured
// across the banked corpus: 3,532 of 121,087 deaths (2.92%) carry no killer.
//
// **The dump field → json tag mapping, transcribed from
// docs/generated/replay-schema.json's DOTA_COMBATLOG_DEATH object (4,265
// entries, 35 field names) rather than recalled:**
//
//	type                    -> (the discriminator, excluded — never a field here)
//	timestamp               -> TimeSeconds (minus the horn)
//	timestamp_raw           -> TimestampRaw
//	attacker_name           -> KillerUnit
//	attacker_team           -> KillerTeam
//	target_name             -> VictimUnit
//	target_team             -> VictimTeam
//	is_attacker_hero        -> KillerIsHero
//	is_attacker_illusion    -> KillerIsIllusion
//	is_target_hero          -> VictimIsHero
//	is_target_illusion      -> VictimIsIllusion
//	is_target_building      -> VictimIsBuilding
//	target_is_self          -> TargetIsSelf
//	damage_source_name      -> DamageSource
//	target_source_name      -> TargetSource
//	inflictor_name          -> Inflictor
//	value                   -> Value
//	health                  -> Health
//	networth                -> Networth
//	last_hits               -> LastHits
//	damage_type             -> DamageType
//	damage_category         -> DamageCategory
//	event_location          -> EventLocation
//	at_night_time           -> AtNightTime
//	attacker_has_scepter    -> AttackerHasScepter
//	will_reincarnate        -> WillReincarnate
//	is_ultimate_ability     -> IsUltimateAbility
//	spell_generated_attack  -> SpellGeneratedAttack
//	is_visible_radiant      -> VisibleToRadiant
//	is_visible_dire         -> VisibleToDire
//	long_range_kill         -> LongRangeKill
//	neutral_camp_team       -> NeutralCampTeam
//	neutral_camp_type       -> NeutralCampType
//	building_type           -> BuildingType
//	total_unit_death_count  -> TotalUnitDeathCount
//
// **The presence rule** — why 18 of the 34 mapped fields are plain values and
// the other 10 are pointers — is read off the dump's `setOn` counts against
// the 4,265 entries on match 8916184747, the identical rule `damage.go`'s own
// header states: set on EVERY entry ⇒ a plain value (booleans additionally
// carry `omitempty`, so an unset one reads as false because the wire always
// sends it); set on a SUBSET ⇒ a pointer, so an explicit false/0 stays
// distinct from the wire saying nothing at all. The ten pointer fields and
// their measured counts: `inflictor_name`, `is_ultimate_ability` and
// `spell_generated_attack` at 1,169/4,265; `is_visible_radiant` at 3,883/4,265;
// `is_visible_dire` at 3,910/4,265; `long_range_kill` at 236/4,265;
// `neutral_camp_team` and `neutral_camp_type` at 459/4,265; `building_type` at
// 26/4,265; `total_unit_death_count` at 17/4,265.
//
// **The two working fields this struct used to hide are now wire fields.**
// `victimName` and `killerIsHero` were being resolved and then thrown away;
// they are `VictimUnit` and `KillerIsHero` below, the honest form of "read".
//
// **Three fields carry a standing refusal to name a meaning no measurement
// supports.** `Value` is NOT gold — `docs/DATA-VERDICTS.md` records 1.1%
// agreement on 1,415 aligned events. `Networth` is NOT unspent gold, the same
// mistake in its third costume (SPEC-0067). `EventLocation` is a `uint32`
// nothing in this repo has measured — `CreepDeath` already banks it and no
// verdict names it, so it is recorded here as the combat log's own location
// field and nothing more: not a lane, not a region, not a coordinate, until
// something measures it. `DamageType` and `DamageCategory` stay opaque on
// SPEC-0056's record: both enums failed a pre-registered decode at the 99%
// bar and `DamageCategory` alone holds 382 distinct values.
type HeroDeath struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	// The victim.
	VictimHeroID int32 `json:"victimHeroId"`
	/** target_name: 4,265/4,265 — the log's own spelling of the victim. */
	VictimUnit string `json:"victimUnit"`
	/** target_team: 4,265/4,265. */
	VictimTeam uint32 `json:"victimTeam"`
	/** is_target_hero: 4,265/4,265 — the flag this stream's own branch tests. */
	VictimIsHero bool `json:"victimIsHero,omitempty"`
	/** is_target_illusion: 4,265/4,265. */
	VictimIsIllusion bool `json:"victimIsIllusion,omitempty"`
	/** is_target_building: 4,265/4,265 — this branch already excludes buildings. */
	VictimIsBuilding bool `json:"victimIsBuilding,omitempty"`

	// The killer.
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
	/** is_attacker_hero: 4,265/4,265 — promoted from a working field. */
	KillerIsHero bool `json:"killerIsHero,omitempty"`
	/** is_attacker_illusion: 4,265/4,265. */
	KillerIsIllusion bool `json:"killerIsIllusion,omitempty"`

	// The blow.
	/** NOT gold — see the type comment above. */
	Value uint32 `json:"value"`
	/** The victim's health at the entry, as the wire carries it. */
	Health int32 `json:"health"`
	/** NOT unspent gold — see the type comment above. */
	Networth uint32 `json:"networth"`
	/** The killing unit's running last-hit count at this entry. */
	LastHits uint32 `json:"lastHits"`
	/** Opaque — see the type comment above. Named nowhere, per SPEC-0056. */
	DamageType uint32 `json:"damageType"`
	/** Opaque, like DamageType. 382 distinct values measured (SPEC-0056). */
	DamageCategory uint32 `json:"damageCategory"`
	/** damage_source_name: 4,265/4,265 — the unit whose damage killed the hero. */
	DamageSource string `json:"damageSource"`
	/** target_source_name: 4,265/4,265. */
	TargetSource string `json:"targetSource"`
	/** inflictor_name: 1,169/4,265 — the ability or item, when one applies. */
	Inflictor *string `json:"inflictor,omitempty"`
	/** is_ultimate_ability: 1,169/4,265. */
	IsUltimateAbility *bool `json:"isUltimateAbility,omitempty"`
	/** spell_generated_attack: 1,169/4,265. */
	SpellGeneratedAttack *bool `json:"spellGeneratedAttack,omitempty"`
	/** long_range_kill: 236/4,265. */
	LongRangeKill *bool `json:"longRangeKill,omitempty"`

	// The context.
	/** target_is_self: 4,265/4,265 — a self-inflicted death. */
	TargetIsSelf bool `json:"targetIsSelf,omitempty"`
	/** at_night_time: 4,265/4,265. */
	AtNightTime bool `json:"atNightTime,omitempty"`
	/** attacker_has_scepter: 4,265/4,265. */
	AttackerHasScepter bool `json:"attackerHasScepter,omitempty"`
	/** will_reincarnate: 4,265/4,265 — Aegis/Reincarnation still to come. */
	WillReincarnate bool `json:"willReincarnate,omitempty"`
	/**
	 * event_location: 4,265/4,265. A `uint32` nothing in this repo has
	 * measured — see the type comment above. Never called a lane, a region or
	 * a coordinate.
	 */
	EventLocation uint32 `json:"eventLocation"`
	/** is_visible_radiant: 3,883/4,265. */
	VisibleToRadiant *bool `json:"visibleToRadiant,omitempty"`
	/** is_visible_dire: 3,910/4,265. */
	VisibleToDire *bool `json:"visibleToDire,omitempty"`
	/** neutral_camp_team: 459/4,265. */
	NeutralCampTeam *uint32 `json:"neutralCampTeam,omitempty"`
	/** neutral_camp_type: 459/4,265. */
	NeutralCampType *uint32 `json:"neutralCampType,omitempty"`
	/** building_type: 26/4,265. Opaque, like DamageEvent.BuildingType. */
	BuildingType *uint32 `json:"buildingType,omitempty"`
	/** total_unit_death_count: 17/4,265. */
	TotalUnitDeathCount *uint32 `json:"totalUnitDeathCount,omitempty"`
	/**
	 * timestamp_raw: 4,265/4,265 — the log's own unadjusted timestamp, kept
	 * beside TimeSeconds the way every other stream keeps its raw reading.
	 */
	TimestampRaw float64 `json:"timestampRaw"`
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
//
// SPEC-0086 Task 1 (01.3-09) widened HeroDeath's FIELDS and gave this function
// no new INPUT and no new state to reach for. Same four parameters, same
// switch, same six cases in the same order — if a later rule wants one of the
// widened fields, that is a later change with its own reason, not a helpful
// wiring-in here.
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
		death.VictimHeroID = byName[normalizeUnitName(death.VictimUnit)]
		owner := int32(0)
		if death.KillerIsHero {
			owner = byName[normalizeUnitName(death.KillerUnit)]
		} else if hero, ok := c.ownedBy[unitKey{death.KillerUnit, death.KillerTeam}]; ok {
			owner = hero
		}
		death.KillerKind = classify(
			death.KillerUnit, death.KillerTeam, death.KillerIsHero, owner)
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
