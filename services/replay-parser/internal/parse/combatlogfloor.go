package parse

import "github.com/dotabuff/manta/dota"

// SPEC-0086, D-13 part 1. The eleven observed-but-unread combat-log types —
// `HEAL`, `ABILITY`, `ABILITY_TRIGGER`, `CRITICAL_DAMAGE`, `PLAYERSTATS`,
// `TEAM_BUILDING_KILL`, `KILLSTREAK`, `MULTIKILL`, `BUYBACK`, `FIRST_BLOOD`,
// `GAME_STATE` — the largest single closure of the read gap this phase makes.
//
// **Every field below was read from `docs/generated/replay-schema.json` with
// `node`, never from memory or another type's field list.** That file's
// `combatLog.DOTA_COMBATLOG_<TYPE>.fields[<field>].setOn` against `.entries`
// is the ONLY admissible source for what each type carries and decided the
// plain/pointer split below, on the identical measured rule `damage.go`'s
// header states: set on EVERY entry of its type ⇒ a plain value (booleans
// additionally `omitempty`, numbers written even at zero); set on a SUBSET ⇒
// a pointer, so an explicit `false`/`0` stays distinct from «the wire said
// nothing». Every pointer field's doc comment states the measured
// `setOn`/`entries` pair, on the probe replay (8916184747, 11,708 combined
// entries across the eleven — 9,755 `HEAL`, 1,459 `ABILITY`, 315
// `PLAYERSTATS`, 179 combined across the remaining eight).
//
// **`value` is banked and NOT named** on every type that carries it: it
// carries a different fact on different combat-log types and no measurement
// in this repo says which — the `DerivedCreepDeath.value` precedent («NOT
// gold», 1.1% agreement against the vendor) and the `damageType`/
// `damageCategory` precedent (opaque integers, named nowhere, ADR-0015).
//
// **Never filter on `is_attacker_hero`/`is_target_hero`.** Both flags are
// banked as data on every type that carries them and consulted as a
// condition nowhere in this file — the standing warning `creeps.go` already
// carries four times over, on the same two flags.
//
// **Names come from the replay's own string table only**, via `c.name(...)`
// (`optionalName` for a field the wire only sometimes sends) — never a
// hand-written table (ADR-0015, SPEC-0035).
//
// **Three wire fields are carried otherwise and are the ONLY exclusions from
// every struct below:** `type` is the branch discriminator Task 2's dispatcher
// switches on and is never a struct field here; `timestamp` becomes
// `TimeSeconds` via `resolveFloorEvents`, on the item streams' clock
// convention; `timestamp_raw` is not carried at all — measured identical to
// `timestamp` on every entry of every one of the eleven, the same finding
// `CreepDeath.TimeSeconds`'s own comment already records for `DEATH`.
//
// **Measured field total: 93**, not the 136 estimated before this file was
// written — verified with `node` against `docs/generated/replay-schema.json`
// (23 HEAL + 17 ABILITY + 14 ABILITY_TRIGGER + 13 CRITICAL_DAMAGE +
// 10 PLAYERSTATS + 5 TEAM_BUILDING_KILL + 4 KILLSTREAK + 4 MULTIKILL +
// 1 BUYBACK + 1 FIRST_BLOOD + 1 GAME_STATE = 93, excluding the three carried
// otherwise). Every one of the 93 is read below; see the SUMMARY for the
// deviation this discrepancy against the plan's own estimate produced.

// HealEvent is one `DOTA_COMBATLOG_HEAL` entry. 9,755 entries on the probe
// replay — 83% of the floor's measured +16.0% payload cost (D-13). Question
// (SPEC-0086): which heal SOURCE — lifesteal, regen, an active — kept this
// hero alive, and how much did each contribute?
type HealEvent struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	/** attacker_name: 4811/9755 — absent on a heal with no attributed source. */
	AttackerUnit *string `json:"attackerUnit,omitempty"`
	/** Resolved from AttackerUnit when present; never guessed. */
	AttackerHeroID *int32 `json:"attackerHeroId,omitempty"`
	/** attacker_team: 4811/9755. */
	AttackerTeam *uint32 `json:"attackerTeam,omitempty"`
	/** is_attacker_hero: 4811/9755. Banked as data, consulted nowhere. */
	IsAttackerHero *bool `json:"isAttackerHero,omitempty"`
	/** is_attacker_illusion: 4811/9755. */
	IsAttackerIllusion *bool `json:"isAttackerIllusion,omitempty"`

	/** target_name: 9755/9755 — the healed unit, always present. */
	TargetUnit string `json:"targetUnit"`
	/** Resolved from TargetUnit; nil when the name matches no hero. */
	TargetHeroID     *int32 `json:"targetHeroId,omitempty"`
	TargetTeam       uint32 `json:"targetTeam"`
	IsTargetHero     bool   `json:"isTargetHero,omitempty"`
	IsTargetIllusion bool   `json:"isTargetIllusion,omitempty"`
	IsTargetBuilding bool   `json:"isTargetBuilding,omitempty"`
	TargetIsSelf     bool   `json:"targetIsSelf,omitempty"`

	/** target_source_name: 9755/9755 — the unit the heal is credited through. */
	TargetSource string `json:"targetSource"`
	/** damage_source_name: 4811/9755. */
	DamageSource *string `json:"damageSource,omitempty"`
	/** inflictor_name: 1779/9755 — the heal ability or item, when one applies. */
	Inflictor *string `json:"inflictor,omitempty"`

	/** heal_from_lifesteal: 9755/9755. */
	HealFromLifesteal bool `json:"healFromLifesteal,omitempty"`
	/** heal_from_regen: 9755/9755. */
	HealFromRegen bool `json:"healFromRegen,omitempty"`
	/** Opaque — see the package header on `value`. Never called "amount healed". */
	Value uint32 `json:"value"`
	/** The target's health AFTER the heal, as the wire carries it. */
	Health   int32  `json:"health"`
	LastHits uint32 `json:"lastHits"`
	Networth uint32 `json:"networth"`

	/** is_ultimate_ability: 1779/9755. */
	IsUltimateAbility *bool `json:"isUltimateAbility,omitempty"`
	/** building_type: 5066/9755. Opaque, like `DamageEvent.BuildingType`. */
	BuildingType *uint32 `json:"buildingType,omitempty"`

	/** is_visible_radiant: 8654/9755. */
	VisibleToRadiant *bool `json:"visibleToRadiant,omitempty"`
	/** is_visible_dire: 5472/9755. */
	VisibleToDire *bool `json:"visibleToDire,omitempty"`

	effectiveTicks int64
	rawTimestamp   float64
}

// AbilityCast is one `DOTA_COMBATLOG_ABILITY` entry. 1,459 entries on the
// probe replay. Question (SPEC-0086): what did this hero actually DO with an
// ability or item — which one, at what level, toggled on or off, spending a
// charge — as distinct from what they merely bought?
type AbilityCast struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	/** attacker_name: 1459/1459 — the caster, always present. */
	AttackerUnit   string `json:"attackerUnit"`
	AttackerHeroID *int32 `json:"attackerHeroId,omitempty"`
	IsAttackerHero bool   `json:"isAttackerHero,omitempty"`
	/** is_attacker_illusion: 1459/1459. */
	IsAttackerIllusion bool `json:"isAttackerIllusion,omitempty"`

	/** target_name: 555/1459 — absent on a no-target cast (a toggle, a buff). */
	TargetUnit   *string `json:"targetUnit,omitempty"`
	TargetHeroID *int32  `json:"targetHeroId,omitempty"`
	/** is_target_hero: 555/1459. */
	IsTargetHero *bool `json:"isTargetHero,omitempty"`
	/** is_target_illusion: 555/1459. */
	IsTargetIllusion *bool `json:"isTargetIllusion,omitempty"`
	/** target_is_self: 1459/1459. */
	TargetIsSelf bool `json:"targetIsSelf,omitempty"`

	/** inflictor_name: 1459/1459 — the ability or item cast, always present. */
	Inflictor string `json:"inflictor"`
	/** ability_level: 1459/1459. */
	AbilityLevel uint32 `json:"abilityLevel"`
	/** is_ability_toggle_on: 141/1459 — only present on a toggle entry. */
	IsAbilityToggleOn *bool `json:"isAbilityToggleOn,omitempty"`
	/** is_ability_toggle_off: 141/1459. */
	IsAbilityToggleOff *bool `json:"isAbilityToggleOff,omitempty"`
	/** uses_charges: 123/1459 — present only on a charge-based item or ability. */
	UsesCharges *bool `json:"usesCharges,omitempty"`

	/** health: 555/1459 — the target's health after the cast, when there was one. */
	Health   *int32 `json:"health,omitempty"`
	LastHits uint32 `json:"lastHits"`
	/** Opaque — see the package header on `value`. 141/1459. */
	Value *uint32 `json:"value,omitempty"`

	/** is_visible_radiant: 1172/1459. */
	VisibleToRadiant *bool `json:"visibleToRadiant,omitempty"`
	/** is_visible_dire: 1300/1459. */
	VisibleToDire *bool `json:"visibleToDire,omitempty"`

	effectiveTicks int64
	rawTimestamp   float64
}

// AbilityTrigger is one `DOTA_COMBATLOG_ABILITY_TRIGGER` entry — 12 entries
// on the probe replay, the rarest of the eleven besides `FIRST_BLOOD`.
// Question (SPEC-0086): which passive or triggered effect fired, and when —
// the procs a build's real power depends on, which a cast list alone never
// shows?
type AbilityTrigger struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	/** attacker_name: 12/12 — the unit the passive triggered on. */
	AttackerUnit       string `json:"attackerUnit"`
	AttackerHeroID     *int32 `json:"attackerHeroId,omitempty"`
	IsAttackerHero     bool   `json:"isAttackerHero,omitempty"`
	IsAttackerIllusion bool   `json:"isAttackerIllusion,omitempty"`

	/** target_name: 1/12. */
	TargetUnit   *string `json:"targetUnit,omitempty"`
	TargetHeroID *int32  `json:"targetHeroId,omitempty"`
	/** is_target_hero: 1/12. */
	IsTargetHero *bool `json:"isTargetHero,omitempty"`
	/** is_target_illusion: 1/12. */
	IsTargetIllusion *bool `json:"isTargetIllusion,omitempty"`
	TargetIsSelf     bool  `json:"targetIsSelf,omitempty"`

	/** inflictor_name: 12/12 — the passive or triggered effect, always present. */
	Inflictor    string `json:"inflictor"`
	AbilityLevel uint32 `json:"abilityLevel"`

	/** health: 1/12. */
	Health   *int32 `json:"health,omitempty"`
	LastHits uint32 `json:"lastHits"`
	/** Opaque — see the package header on `value`. 12/12. */
	Value uint32 `json:"value"`

	VisibleToRadiant bool `json:"visibleToRadiant,omitempty"`
	/** is_visible_dire: 11/12. */
	VisibleToDire *bool `json:"visibleToDire,omitempty"`

	effectiveTicks int64
	rawTimestamp   float64
}

// CriticalDamage is one `DOTA_COMBATLOG_CRITICAL_DAMAGE` entry — 71 entries
// on the probe replay, and the only one of the eleven where every field is
// set on every entry (71/71 throughout — no pointer fields at all). Question
// (SPEC-0086): how much of this hero's damage output came from crits, and
// from which source (`damage_source_name`)?
type CriticalDamage struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	AttackerUnit       string `json:"attackerUnit"`
	AttackerHeroID     *int32 `json:"attackerHeroId,omitempty"`
	AttackerTeam       uint32 `json:"attackerTeam"`
	IsAttackerHero     bool   `json:"isAttackerHero,omitempty"`
	IsAttackerIllusion bool   `json:"isAttackerIllusion,omitempty"`

	TargetUnit       string `json:"targetUnit"`
	TargetHeroID     *int32 `json:"targetHeroId,omitempty"`
	TargetTeam       uint32 `json:"targetTeam"`
	IsTargetHero     bool   `json:"isTargetHero,omitempty"`
	IsTargetIllusion bool   `json:"isTargetIllusion,omitempty"`
	IsTargetBuilding bool   `json:"isTargetBuilding,omitempty"`

	/** damage_source_name — the attack the crit rode. */
	DamageSource string `json:"damageSource"`
	/** target_source_name. */
	TargetSource string `json:"targetSource"`

	Health int32 `json:"health"`
	/** Opaque — see the package header on `value`. The crit's damage amount. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// PlayerStatsEvent is one `DOTA_COMBATLOG_PLAYERSTATS` entry. Question
// (SPEC-0086): how long was this hero disabled — stunned, slowed — and how
// many observer wards did they place? The raw source behind Dota Plus's
// ЕФЕКТИ tab.
//
// AttackerHeroID is frequently absent on real matches — the "315 entries on
// the probe replay, all fields set on every entry" claim this comment used
// to make does not generalise. Measured 2026-09-03 on a 10-match probe:
// 65.8% of rows lack AttackerHeroID. The mechanism: resolveEvents (below)
// resolves it by pure string equality between AttackerUnit and the ten
// rostered heroes' own class names (heroIDOrNil in damage.go), and
// attacker_name routinely holds an ability/item/modifier name instead
// (lina_dragon_slave, modifier_eul_cyclone). DamageSource/TargetSource carry
// an npc_dota_hero_* string on 55.3% of the resulting unattributed rows —
// the TypeScript-side fallback recovering them lives in
// apps/api/src/corpus/playerStatsAttribution.ts, not here.
type PlayerStatsEvent struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	/** attacker_name — the player this snapshot is about. */
	AttackerUnit   string `json:"attackerUnit"`
	AttackerHeroID *int32 `json:"attackerHeroId,omitempty"`
	/** damage_source_name. */
	DamageSource string `json:"damageSource"`

	/** target_name. */
	TargetUnit   string `json:"targetUnit"`
	TargetHeroID *int32 `json:"targetHeroId,omitempty"`
	/** target_source_name. */
	TargetSource string `json:"targetSource"`

	LastHits       uint32  `json:"lastHits"`
	Networth       uint32  `json:"networth"`
	ObsWardsPlaced uint32  `json:"obsWardsPlaced"`
	SlowDuration   float32 `json:"slowDuration"`
	StunDuration   float32 `json:"stunDuration"`
	/** Opaque — see the package header on `value`. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// TeamBuildingKill is one `DOTA_COMBATLOG_TEAM_BUILDING_KILL` entry — 26
// entries on the probe replay. No `attacker_name` field exists on this type
// at all (measured), so no attacker unit or hero id is carried — only the
// attacking TEAM. Question (SPEC-0086): which objective fell, when, and how
// many units died taking it (`total_unit_death_count`) — the scale of the
// fight around an objective, not just its outcome?
type TeamBuildingKill struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	AttackerTeam uint32 `json:"attackerTeam"`

	/** target_name — the building, always present. */
	TargetUnit   string `json:"targetUnit"`
	TargetHeroID *int32 `json:"targetHeroId,omitempty"`
	TargetTeam   uint32 `json:"targetTeam"`

	/** total_unit_death_count: 16/26 — absent when the building fell alone. */
	TotalUnitDeathCount *uint32 `json:"totalUnitDeathCount,omitempty"`
	/** Opaque — see the package header on `value`. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// KillStreak is one `DOTA_COMBATLOG_KILLSTREAK` entry — 42 entries on the
// probe replay. Question (SPEC-0086): did this hero go on, or break, a kill
// streak, and when — a momentum signal `DEATH` alone does not carry?
type KillStreak struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	AttackerUnit   string `json:"attackerUnit"`
	AttackerHeroID *int32 `json:"attackerHeroId,omitempty"`

	TargetUnit   string `json:"targetUnit"`
	TargetHeroID *int32 `json:"targetHeroId,omitempty"`
	/** target_source_name: 6/42. */
	TargetSource *string `json:"targetSource,omitempty"`

	/** Opaque — see the package header on `value`. The streak length. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// MultiKill is one `DOTA_COMBATLOG_MULTIKILL` entry — 14 entries on the probe
// replay, the same shape as KillStreak. Question (SPEC-0086): did this hero
// score a multikill, and how many kills did it carry — a teamfight-execution
// signal distinct from a raw kill count?
type MultiKill struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	AttackerUnit   string `json:"attackerUnit"`
	AttackerHeroID *int32 `json:"attackerHeroId,omitempty"`

	TargetUnit   string `json:"targetUnit"`
	TargetHeroID *int32 `json:"targetHeroId,omitempty"`
	/** target_source_name: 6/14. */
	TargetSource *string `json:"targetSource,omitempty"`

	/** Opaque — see the package header on `value`. The multikill count. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// Buyback is one `DOTA_COMBATLOG_BUYBACK` entry — 3 entries on the probe
// replay, and the sparsest struct in this file: the dump records no
// attacker/target name field at all for this type, so no unit or hero id is
// carried. Question (SPEC-0086): when did this hero buy back, and at what
// timing cost — a real macro decision with a real gold and tempo cost,
// currently invisible?
type Buyback struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	/** Opaque — see the package header on `value`. No measurement here says
	 * whether this is a player slot, a gold cost or something else; it is
	 * banked exactly as the wire sends it and named nowhere. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// FirstBlood is one `DOTA_COMBATLOG_FIRST_BLOOD` entry — 1 entry on the probe
// replay (every match has exactly one). Only `attacker_team` is observed for
// this type; no `value` and no unit-name field appears in the dump at all.
// Question (SPEC-0086): who drew first blood and when — the one opening
// tempo swing every game has exactly once?
type FirstBlood struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	AttackerTeam uint32 `json:"attackerTeam"`

	effectiveTicks int64
	rawTimestamp   float64
}

// GameStateEvent is one `DOTA_COMBATLOG_GAME_STATE` entry — 10 entries on the
// probe replay. Only `value` is observed for this type — the game-state code
// itself. Question (SPEC-0086): what phase transition did the game just
// make, and when — the clock anchor every other stream's timestamp needs to
// be read against correctly?
type GameStateEvent struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`

	/** Opaque — see the package header on `value`. The game-state code itself,
	 * named nowhere; no enum decode is claimed. */
	Value uint32 `json:"value"`

	effectiveTicks int64
	rawTimestamp   float64
}

// newHealEvent reads every field docs/generated/replay-schema.json records
// for DOTA_COMBATLOG_HEAL. Nothing here is guessed from a name.
func newHealEvent(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) HealEvent {
	return HealEvent{
		AttackerUnit:       optionalName(m.AttackerName, name),
		AttackerTeam:       copyUint32(m.AttackerTeam),
		IsAttackerHero:     copyBool(m.IsAttackerHero),
		IsAttackerIllusion: copyBool(m.IsAttackerIllusion),
		TargetUnit:         name(m.GetTargetName()),
		TargetTeam:         m.GetTargetTeam(),
		IsTargetHero:       m.GetIsTargetHero(),
		IsTargetIllusion:   m.GetIsTargetIllusion(),
		IsTargetBuilding:   m.GetIsTargetBuilding(),
		TargetIsSelf:       m.GetTargetIsSelf(),
		TargetSource:       name(m.GetTargetSourceName()),
		DamageSource:       optionalName(m.DamageSourceName, name),
		Inflictor:          optionalName(m.InflictorName, name),
		HealFromLifesteal:  m.GetHealFromLifesteal(),
		HealFromRegen:      m.GetHealFromRegen(),
		Value:              m.GetValue(),
		Health:             m.GetHealth(),
		LastHits:           m.GetLastHits(),
		Networth:           m.GetNetworth(),
		IsUltimateAbility:  copyBool(m.IsUltimateAbility),
		BuildingType:       copyUint32(m.BuildingType),
		VisibleToRadiant:   copyBool(m.IsVisibleRadiant),
		VisibleToDire:      copyBool(m.IsVisibleDire),
		effectiveTicks:     ticks,
		rawTimestamp:       float64(m.GetTimestamp()),
	}
}

func newAbilityCast(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) AbilityCast {
	return AbilityCast{
		AttackerUnit:       name(m.GetAttackerName()),
		IsAttackerHero:     m.GetIsAttackerHero(),
		IsAttackerIllusion: m.GetIsAttackerIllusion(),
		TargetUnit:         optionalName(m.TargetName, name),
		IsTargetHero:       copyBool(m.IsTargetHero),
		IsTargetIllusion:   copyBool(m.IsTargetIllusion),
		TargetIsSelf:       m.GetTargetIsSelf(),
		Inflictor:          name(m.GetInflictorName()),
		AbilityLevel:       m.GetAbilityLevel(),
		IsAbilityToggleOn:  copyBool(m.IsAbilityToggleOn),
		IsAbilityToggleOff: copyBool(m.IsAbilityToggleOff),
		UsesCharges:        copyBool(m.UsesCharges),
		Health:             copyInt32(m.Health),
		LastHits:           m.GetLastHits(),
		Value:              copyUint32(m.Value),
		VisibleToRadiant:   copyBool(m.IsVisibleRadiant),
		VisibleToDire:      copyBool(m.IsVisibleDire),
		effectiveTicks:     ticks,
		rawTimestamp:       float64(m.GetTimestamp()),
	}
}

func newAbilityTrigger(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) AbilityTrigger {
	return AbilityTrigger{
		AttackerUnit:       name(m.GetAttackerName()),
		IsAttackerHero:     m.GetIsAttackerHero(),
		IsAttackerIllusion: m.GetIsAttackerIllusion(),
		TargetUnit:         optionalName(m.TargetName, name),
		IsTargetHero:       copyBool(m.IsTargetHero),
		IsTargetIllusion:   copyBool(m.IsTargetIllusion),
		TargetIsSelf:       m.GetTargetIsSelf(),
		Inflictor:          name(m.GetInflictorName()),
		AbilityLevel:       m.GetAbilityLevel(),
		Health:             copyInt32(m.Health),
		LastHits:           m.GetLastHits(),
		Value:              m.GetValue(),
		VisibleToRadiant:   m.GetIsVisibleRadiant(),
		VisibleToDire:      copyBool(m.IsVisibleDire),
		effectiveTicks:     ticks,
		rawTimestamp:       float64(m.GetTimestamp()),
	}
}

func newCriticalDamage(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) CriticalDamage {
	return CriticalDamage{
		AttackerUnit:       name(m.GetAttackerName()),
		AttackerTeam:       m.GetAttackerTeam(),
		IsAttackerHero:     m.GetIsAttackerHero(),
		IsAttackerIllusion: m.GetIsAttackerIllusion(),
		TargetUnit:         name(m.GetTargetName()),
		TargetTeam:         m.GetTargetTeam(),
		IsTargetHero:       m.GetIsTargetHero(),
		IsTargetIllusion:   m.GetIsTargetIllusion(),
		IsTargetBuilding:   m.GetIsTargetBuilding(),
		DamageSource:       name(m.GetDamageSourceName()),
		TargetSource:       name(m.GetTargetSourceName()),
		Health:             m.GetHealth(),
		Value:              m.GetValue(),
		effectiveTicks:     ticks,
		rawTimestamp:       float64(m.GetTimestamp()),
	}
}

func newPlayerStatsEvent(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) PlayerStatsEvent {
	return PlayerStatsEvent{
		AttackerUnit:   name(m.GetAttackerName()),
		DamageSource:   name(m.GetDamageSourceName()),
		TargetUnit:     name(m.GetTargetName()),
		TargetSource:   name(m.GetTargetSourceName()),
		LastHits:       m.GetLastHits(),
		Networth:       m.GetNetworth(),
		ObsWardsPlaced: m.GetObsWardsPlaced(),
		SlowDuration:   m.GetSlowDuration(),
		StunDuration:   m.GetStunDuration(),
		Value:          m.GetValue(),
		effectiveTicks: ticks,
		rawTimestamp:   float64(m.GetTimestamp()),
	}
}

func newTeamBuildingKill(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) TeamBuildingKill {
	return TeamBuildingKill{
		AttackerTeam:        m.GetAttackerTeam(),
		TargetUnit:          name(m.GetTargetName()),
		TargetTeam:          m.GetTargetTeam(),
		TotalUnitDeathCount: copyUint32(m.TotalUnitDeathCount),
		Value:               m.GetValue(),
		effectiveTicks:      ticks,
		rawTimestamp:        float64(m.GetTimestamp()),
	}
}

func newKillStreak(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) KillStreak {
	return KillStreak{
		AttackerUnit:   name(m.GetAttackerName()),
		TargetUnit:     name(m.GetTargetName()),
		TargetSource:   optionalName(m.TargetSourceName, name),
		Value:          m.GetValue(),
		effectiveTicks: ticks,
		rawTimestamp:   float64(m.GetTimestamp()),
	}
}

func newMultiKill(m *dota.CMsgDOTACombatLogEntry, name func(uint32) string, ticks int64) MultiKill {
	return MultiKill{
		AttackerUnit:   name(m.GetAttackerName()),
		TargetUnit:     name(m.GetTargetName()),
		TargetSource:   optionalName(m.TargetSourceName, name),
		Value:          m.GetValue(),
		effectiveTicks: ticks,
		rawTimestamp:   float64(m.GetTimestamp()),
	}
}

func newBuyback(m *dota.CMsgDOTACombatLogEntry, ticks int64) Buyback {
	return Buyback{
		Value:          m.GetValue(),
		effectiveTicks: ticks,
		rawTimestamp:   float64(m.GetTimestamp()),
	}
}

func newFirstBlood(m *dota.CMsgDOTACombatLogEntry, ticks int64) FirstBlood {
	return FirstBlood{
		AttackerTeam:   m.GetAttackerTeam(),
		effectiveTicks: ticks,
		rawTimestamp:   float64(m.GetTimestamp()),
	}
}

func newGameStateEvent(m *dota.CMsgDOTACombatLogEntry, ticks int64) GameStateEvent {
	return GameStateEvent{
		Value:          m.GetValue(),
		effectiveTicks: ticks,
		rawTimestamp:   float64(m.GetTimestamp()),
	}
}

// heroIDOrNilPtr is heroIDOrNil for a unit field the wire only sometimes
// sends: nil in, nil out, so an absent name never fabricates a hero id.
func heroIDOrNilPtr(byName map[string]int32, unit *string) *int32 {
	if unit == nil {
		return nil
	}
	return heroIDOrNil(byName, *unit)
}

// copyInt32 is copyBool/copyUint32/copyFloat32's missing sibling — needed
// here because AbilityCast.Health and AbilityTrigger.Health are pointers
// (measured: set on a SUBSET of their type's entries), unlike DamageEvent's
// plain Health. Exists for the same reason as its siblings in damage.go:
// manta hands us the message's own pointer, and the message is reused across
// callbacks, so the VALUE must be copied rather than the pointer aliased.
func copyInt32(p *int32) *int32 {
	if p == nil {
		return nil
	}
	value := *p
	return &value
}

// resolveFloorEvents fills in the hero ids and the two clocks for the eleven
// SPEC-0086 read-floor streams, once the parse is over and the name map is
// complete — the identical two-phase shape resolveDamageEvents already uses,
// for the identical reason: an entry can be logged before PlayerResource has
// said which hero belongs to which slot. It drops nothing and returns
// nothing.
func resolveFloorEvents(
	heals []HealEvent,
	abilityCasts []AbilityCast,
	abilityTriggers []AbilityTrigger,
	criticalDamage []CriticalDamage,
	playerStats []PlayerStatsEvent,
	teamBuildingKills []TeamBuildingKill,
	killStreaks []KillStreak,
	multiKills []MultiKill,
	buybacks []Buyback,
	firstBloods []FirstBlood,
	gameStates []GameStateEvent,
	byName map[string]int32,
	clock func(effectiveTicks int64) int,
	startTime float64,
) {
	for i := range heals {
		heals[i].TimeSeconds = heals[i].rawTimestamp - startTime
		heals[i].ClockSeconds = clock(heals[i].effectiveTicks)
		heals[i].AttackerHeroID = heroIDOrNilPtr(byName, heals[i].AttackerUnit)
		heals[i].TargetHeroID = heroIDOrNil(byName, heals[i].TargetUnit)
	}
	for i := range abilityCasts {
		abilityCasts[i].TimeSeconds = abilityCasts[i].rawTimestamp - startTime
		abilityCasts[i].ClockSeconds = clock(abilityCasts[i].effectiveTicks)
		abilityCasts[i].AttackerHeroID = heroIDOrNil(byName, abilityCasts[i].AttackerUnit)
		abilityCasts[i].TargetHeroID = heroIDOrNilPtr(byName, abilityCasts[i].TargetUnit)
	}
	for i := range abilityTriggers {
		abilityTriggers[i].TimeSeconds = abilityTriggers[i].rawTimestamp - startTime
		abilityTriggers[i].ClockSeconds = clock(abilityTriggers[i].effectiveTicks)
		abilityTriggers[i].AttackerHeroID = heroIDOrNil(byName, abilityTriggers[i].AttackerUnit)
		abilityTriggers[i].TargetHeroID = heroIDOrNilPtr(byName, abilityTriggers[i].TargetUnit)
	}
	for i := range criticalDamage {
		criticalDamage[i].TimeSeconds = criticalDamage[i].rawTimestamp - startTime
		criticalDamage[i].ClockSeconds = clock(criticalDamage[i].effectiveTicks)
		criticalDamage[i].AttackerHeroID = heroIDOrNil(byName, criticalDamage[i].AttackerUnit)
		criticalDamage[i].TargetHeroID = heroIDOrNil(byName, criticalDamage[i].TargetUnit)
	}
	for i := range playerStats {
		playerStats[i].TimeSeconds = playerStats[i].rawTimestamp - startTime
		playerStats[i].ClockSeconds = clock(playerStats[i].effectiveTicks)
		playerStats[i].AttackerHeroID = heroIDOrNil(byName, playerStats[i].AttackerUnit)
		playerStats[i].TargetHeroID = heroIDOrNil(byName, playerStats[i].TargetUnit)
	}
	for i := range teamBuildingKills {
		teamBuildingKills[i].TimeSeconds = teamBuildingKills[i].rawTimestamp - startTime
		teamBuildingKills[i].ClockSeconds = clock(teamBuildingKills[i].effectiveTicks)
		teamBuildingKills[i].TargetHeroID = heroIDOrNil(byName, teamBuildingKills[i].TargetUnit)
	}
	for i := range killStreaks {
		killStreaks[i].TimeSeconds = killStreaks[i].rawTimestamp - startTime
		killStreaks[i].ClockSeconds = clock(killStreaks[i].effectiveTicks)
		killStreaks[i].AttackerHeroID = heroIDOrNil(byName, killStreaks[i].AttackerUnit)
		killStreaks[i].TargetHeroID = heroIDOrNil(byName, killStreaks[i].TargetUnit)
	}
	for i := range multiKills {
		multiKills[i].TimeSeconds = multiKills[i].rawTimestamp - startTime
		multiKills[i].ClockSeconds = clock(multiKills[i].effectiveTicks)
		multiKills[i].AttackerHeroID = heroIDOrNil(byName, multiKills[i].AttackerUnit)
		multiKills[i].TargetHeroID = heroIDOrNil(byName, multiKills[i].TargetUnit)
	}
	for i := range buybacks {
		buybacks[i].TimeSeconds = buybacks[i].rawTimestamp - startTime
		buybacks[i].ClockSeconds = clock(buybacks[i].effectiveTicks)
	}
	for i := range firstBloods {
		firstBloods[i].TimeSeconds = firstBloods[i].rawTimestamp - startTime
		firstBloods[i].ClockSeconds = clock(firstBloods[i].effectiveTicks)
	}
	for i := range gameStates {
		gameStates[i].TimeSeconds = gameStates[i].rawTimestamp - startTime
		gameStates[i].ClockSeconds = clock(gameStates[i].effectiveTicks)
	}
}

// The eleven flushes, in the flushDamageEvents shape: iterate, emit, return
// the first error.

func flushHealEvents(events []HealEvent, emit func(HealEvent) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushAbilityCasts(events []AbilityCast, emit func(AbilityCast) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushAbilityTriggers(events []AbilityTrigger, emit func(AbilityTrigger) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushCriticalDamage(events []CriticalDamage, emit func(CriticalDamage) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushPlayerStatsEvents(events []PlayerStatsEvent, emit func(PlayerStatsEvent) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushTeamBuildingKills(events []TeamBuildingKill, emit func(TeamBuildingKill) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushKillStreaks(events []KillStreak, emit func(KillStreak) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushMultiKills(events []MultiKill, emit func(MultiKill) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushBuybacks(events []Buyback, emit func(Buyback) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushFirstBloods(events []FirstBlood, emit func(FirstBlood) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushGameStates(events []GameStateEvent, emit func(GameStateEvent) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

// FloorSinks are the eleven SPEC-0086 read-floor emitters, arriving as ONE
// struct parameter on Extract rather than eleven more positional callbacks.
// Extract already carries twelve emit functions; twenty-three positional
// `func(...) error` arguments at a single call site is not a readability
// preference, it is a diff nobody can review. `withDefaults` fills every nil
// field with a no-op — the same shape `main.go` already uses for every
// unopened sink — so `Extract`'s body never has to nil-check a field of this
// struct.
type FloorSinks struct {
	EmitHeal             func(HealEvent) error
	EmitAbilityCast      func(AbilityCast) error
	EmitAbilityTrigger   func(AbilityTrigger) error
	EmitCriticalDamage   func(CriticalDamage) error
	EmitPlayerStats      func(PlayerStatsEvent) error
	EmitTeamBuildingKill func(TeamBuildingKill) error
	EmitKillStreak       func(KillStreak) error
	EmitMultiKill        func(MultiKill) error
	EmitBuyback          func(Buyback) error
	EmitFirstBlood       func(FirstBlood) error
	EmitGameState        func(GameStateEvent) error
}

func (s FloorSinks) withDefaults() FloorSinks {
	if s.EmitHeal == nil {
		s.EmitHeal = func(HealEvent) error { return nil }
	}
	if s.EmitAbilityCast == nil {
		s.EmitAbilityCast = func(AbilityCast) error { return nil }
	}
	if s.EmitAbilityTrigger == nil {
		s.EmitAbilityTrigger = func(AbilityTrigger) error { return nil }
	}
	if s.EmitCriticalDamage == nil {
		s.EmitCriticalDamage = func(CriticalDamage) error { return nil }
	}
	if s.EmitPlayerStats == nil {
		s.EmitPlayerStats = func(PlayerStatsEvent) error { return nil }
	}
	if s.EmitTeamBuildingKill == nil {
		s.EmitTeamBuildingKill = func(TeamBuildingKill) error { return nil }
	}
	if s.EmitKillStreak == nil {
		s.EmitKillStreak = func(KillStreak) error { return nil }
	}
	if s.EmitMultiKill == nil {
		s.EmitMultiKill = func(MultiKill) error { return nil }
	}
	if s.EmitBuyback == nil {
		s.EmitBuyback = func(Buyback) error { return nil }
	}
	if s.EmitFirstBlood == nil {
		s.EmitFirstBlood = func(FirstBlood) error { return nil }
	}
	if s.EmitGameState == nil {
		s.EmitGameState = func(GameStateEvent) error { return nil }
	}
	return s
}
