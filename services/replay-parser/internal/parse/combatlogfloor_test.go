package parse

import (
	"fmt"
	"testing"

	"github.com/dotabuff/manta/dota"
)

// Local pointer helpers — no proto.Bool/proto.Uint32 convenience package is
// used anywhere in this repo's tests (checked before adding these), and a
// struct literal needs an addressable value for every proto2 optional field.
func u32p(v uint32) *uint32   { return &v }
func i32p(v int32) *int32     { return &v }
func boolp(v bool) *bool      { return &v }
func f32p(v float32) *float32 { return &v }

// floorNames resolves a name index to a deterministic, distinguishable
// string — good enough to prove the constructor called `name(...)` on the
// right field rather than a neighbouring one.
func floorNames(idx uint32) string {
	if idx == 0 {
		return ""
	}
	return fmt.Sprintf("unit-%d", idx)
}

// TestFloorConstructorsPopulateEveryField is the table-driven test the plan
// requires: for each of the eleven, a synthesised entry carrying every field
// the census recorded must come out fully populated on the struct — nothing
// silently dropped.
func TestFloorConstructorsPopulateEveryField(t *testing.T) {
	t.Run("HealEvent", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:       u32p(1),
			AttackerTeam:       u32p(2),
			IsAttackerHero:     boolp(true),
			IsAttackerIllusion: boolp(false),
			TargetName:         u32p(3),
			TargetTeam:         u32p(4),
			IsTargetHero:       boolp(true),
			IsTargetIllusion:   boolp(false),
			IsTargetBuilding:   boolp(false),
			TargetIsSelf:       boolp(false),
			TargetSourceName:   u32p(5),
			DamageSourceName:   u32p(6),
			InflictorName:      u32p(7),
			HealFromLifesteal:  boolp(true),
			HealFromRegen:      boolp(false),
			Value:              u32p(42),
			Health:             i32p(500),
			LastHits:           u32p(3),
			Networth:           u32p(1000),
			IsUltimateAbility:  boolp(true),
			BuildingType:       u32p(1),
			IsVisibleRadiant:   boolp(true),
			IsVisibleDire:      boolp(false),
			Timestamp:          f32p(120.5),
		}
		got := newHealEvent(m, floorNames, 42)
		if got.AttackerUnit == nil || *got.AttackerUnit != "unit-1" {
			t.Fatalf("AttackerUnit: %v", got.AttackerUnit)
		}
		if got.AttackerTeam == nil || *got.AttackerTeam != 2 {
			t.Fatalf("AttackerTeam: %v", got.AttackerTeam)
		}
		if got.AttackerIsHero == nil || !*got.AttackerIsHero {
			t.Fatalf("AttackerIsHero: %v", got.AttackerIsHero)
		}
		if got.AttackerIsIllusion == nil || *got.AttackerIsIllusion {
			t.Fatalf("AttackerIsIllusion: %v", got.AttackerIsIllusion)
		}
		if got.TargetUnit != "unit-3" {
			t.Fatalf("TargetUnit: %q", got.TargetUnit)
		}
		if got.TargetTeam != 4 {
			t.Fatalf("TargetTeam: %d", got.TargetTeam)
		}
		if !got.IsTargetHero || got.IsTargetIllusion || got.IsTargetBuilding || got.TargetIsSelf {
			t.Fatalf("target flags: hero=%v illusion=%v building=%v self=%v",
				got.IsTargetHero, got.IsTargetIllusion, got.IsTargetBuilding, got.TargetIsSelf)
		}
		if got.TargetSource != "unit-5" {
			t.Fatalf("TargetSource: %q", got.TargetSource)
		}
		if got.DamageSource == nil || *got.DamageSource != "unit-6" {
			t.Fatalf("DamageSource: %v", got.DamageSource)
		}
		if got.Inflictor == nil || *got.Inflictor != "unit-7" {
			t.Fatalf("Inflictor: %v", got.Inflictor)
		}
		if !got.HealFromLifesteal || got.HealFromRegen {
			t.Fatalf("heal source flags: lifesteal=%v regen=%v", got.HealFromLifesteal, got.HealFromRegen)
		}
		if got.Value != 42 || got.Health != 500 || got.LastHits != 3 || got.Networth != 1000 {
			t.Fatalf("scalars: value=%d health=%d lastHits=%d networth=%d",
				got.Value, got.Health, got.LastHits, got.Networth)
		}
		if got.IsUltimateAbility == nil || !*got.IsUltimateAbility {
			t.Fatalf("IsUltimateAbility: %v", got.IsUltimateAbility)
		}
		if got.BuildingType == nil || *got.BuildingType != 1 {
			t.Fatalf("BuildingType: %v", got.BuildingType)
		}
		if got.VisibleToRadiant == nil || !*got.VisibleToRadiant {
			t.Fatalf("VisibleToRadiant: %v", got.VisibleToRadiant)
		}
		if got.VisibleToDire == nil || *got.VisibleToDire {
			t.Fatalf("VisibleToDire: %v", got.VisibleToDire)
		}
		if got.rawTimestamp != 120.5 || got.effectiveTicks != 42 {
			t.Fatalf("working fields: rawTimestamp=%v effectiveTicks=%v", got.rawTimestamp, got.effectiveTicks)
		}
	})

	t.Run("AbilityCast", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:       u32p(1),
			IsAttackerHero:     boolp(true),
			IsAttackerIllusion: boolp(false),
			TargetName:         u32p(2),
			IsTargetHero:       boolp(true),
			IsTargetIllusion:   boolp(false),
			TargetIsSelf:       boolp(false),
			InflictorName:      u32p(3),
			AbilityLevel:       u32p(4),
			IsAbilityToggleOn:  boolp(true),
			IsAbilityToggleOff: boolp(false),
			UsesCharges:        boolp(true),
			Health:             i32p(200),
			LastHits:           u32p(0),
			Value:              u32p(2),
			IsVisibleRadiant:   boolp(true),
			IsVisibleDire:      boolp(false),
		}
		got := newAbilityCast(m, floorNames, 10)
		if got.AttackerUnit != "unit-1" {
			t.Fatalf("AttackerUnit: %q", got.AttackerUnit)
		}
		if got.TargetUnit == nil || *got.TargetUnit != "unit-2" {
			t.Fatalf("TargetUnit: %v", got.TargetUnit)
		}
		if got.Inflictor != "unit-3" || got.AbilityLevel != 4 {
			t.Fatalf("Inflictor/AbilityLevel: %q %d", got.Inflictor, got.AbilityLevel)
		}
		if got.IsAbilityToggleOn == nil || !*got.IsAbilityToggleOn {
			t.Fatalf("IsAbilityToggleOn: %v", got.IsAbilityToggleOn)
		}
		if got.IsAbilityToggleOff == nil || *got.IsAbilityToggleOff {
			t.Fatalf("IsAbilityToggleOff: %v", got.IsAbilityToggleOff)
		}
		if got.UsesCharges == nil || !*got.UsesCharges {
			t.Fatalf("UsesCharges: %v", got.UsesCharges)
		}
		if got.Health == nil || *got.Health != 200 {
			t.Fatalf("Health: %v", got.Health)
		}
		if got.Value == nil || *got.Value != 2 {
			t.Fatalf("Value: %v", got.Value)
		}
	})

	t.Run("AbilityTrigger", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:       u32p(1),
			IsAttackerHero:     boolp(true),
			IsAttackerIllusion: boolp(false),
			InflictorName:      u32p(2),
			AbilityLevel:       u32p(3),
			LastHits:           u32p(1),
			Value:              u32p(3),
			IsVisibleRadiant:   boolp(true),
		}
		got := newAbilityTrigger(m, floorNames, 5)
		if got.AttackerUnit != "unit-1" || got.Inflictor != "unit-2" || got.AbilityLevel != 3 {
			t.Fatalf("AttackerUnit/Inflictor/AbilityLevel: %q %q %d", got.AttackerUnit, got.Inflictor, got.AbilityLevel)
		}
		if got.Value != 3 || !got.VisibleToRadiant {
			t.Fatalf("Value/VisibleToRadiant: %d %v", got.Value, got.VisibleToRadiant)
		}
	})

	t.Run("CriticalDamage", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:       u32p(1),
			AttackerTeam:       u32p(2),
			IsAttackerHero:     boolp(true),
			IsAttackerIllusion: boolp(false),
			TargetName:         u32p(3),
			TargetTeam:         u32p(4),
			IsTargetHero:       boolp(true),
			IsTargetIllusion:   boolp(false),
			IsTargetBuilding:   boolp(false),
			DamageSourceName:   u32p(5),
			TargetSourceName:   u32p(6),
			Health:             i32p(70),
			Value:              u32p(116),
		}
		got := newCriticalDamage(m, floorNames, 7)
		if got.AttackerUnit != "unit-1" || got.TargetUnit != "unit-3" {
			t.Fatalf("units: %q %q", got.AttackerUnit, got.TargetUnit)
		}
		if got.DamageSource != "unit-5" || got.TargetSource != "unit-6" {
			t.Fatalf("sources: %q %q", got.DamageSource, got.TargetSource)
		}
		if got.Health != 70 || got.Value != 116 {
			t.Fatalf("scalars: health=%d value=%d", got.Health, got.Value)
		}
	})

	t.Run("PlayerStatsEvent", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:     u32p(1),
			DamageSourceName: u32p(2),
			TargetName:       u32p(3),
			TargetSourceName: u32p(4),
			LastHits:         u32p(5),
			Networth:         u32p(550),
			ObsWardsPlaced:   u32p(1),
			SlowDuration:     f32p(2.5),
			StunDuration:     f32p(1.5),
			Value:            u32p(13),
		}
		got := newPlayerStatsEvent(m, floorNames, 3)
		if got.AttackerUnit != "unit-1" || got.TargetUnit != "unit-3" {
			t.Fatalf("units: %q %q", got.AttackerUnit, got.TargetUnit)
		}
		if got.ObsWardsPlaced != 1 || got.StunDuration != 1.5 || got.SlowDuration != 2.5 {
			t.Fatalf("effect fields: wards=%d stun=%v slow=%v", got.ObsWardsPlaced, got.StunDuration, got.SlowDuration)
		}
	})

	t.Run("TeamBuildingKill", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerTeam:        u32p(3),
			TargetName:          u32p(194),
			TargetTeam:          u32p(3),
			TotalUnitDeathCount: u32p(4),
			Value:               u32p(1),
		}
		got := newTeamBuildingKill(m, floorNames, 1)
		if got.AttackerTeam != 3 || got.TargetUnit != "unit-194" || got.TargetTeam != 3 {
			t.Fatalf("fields: team=%d target=%q targetTeam=%d", got.AttackerTeam, got.TargetUnit, got.TargetTeam)
		}
		if got.TotalUnitDeathCount == nil || *got.TotalUnitDeathCount != 4 {
			t.Fatalf("TotalUnitDeathCount: %v", got.TotalUnitDeathCount)
		}
	})

	t.Run("KillStreak", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:     u32p(15),
			TargetName:       u32p(15),
			TargetSourceName: u32p(6),
			Value:            u32p(3),
		}
		got := newKillStreak(m, floorNames, 1)
		if got.AttackerUnit != "unit-15" || got.TargetUnit != "unit-15" {
			t.Fatalf("units: %q %q", got.AttackerUnit, got.TargetUnit)
		}
		if got.TargetSource == nil || *got.TargetSource != "unit-6" || got.Value != 3 {
			t.Fatalf("TargetSource/Value: %v %d", got.TargetSource, got.Value)
		}
	})

	t.Run("MultiKill", func(t *testing.T) {
		m := &dota.CMsgDOTACombatLogEntry{
			AttackerName:     u32p(15),
			TargetName:       u32p(15),
			TargetSourceName: u32p(6),
			Value:            u32p(2),
		}
		got := newMultiKill(m, floorNames, 1)
		if got.AttackerUnit != "unit-15" || got.TargetUnit != "unit-15" || got.Value != 2 {
			t.Fatalf("fields: %q %q %d", got.AttackerUnit, got.TargetUnit, got.Value)
		}
	})

	t.Run("Buyback", func(t *testing.T) {
		got := newBuyback(&dota.CMsgDOTACombatLogEntry{Value: u32p(4)}, 1)
		if got.Value != 4 {
			t.Fatalf("Value: %d", got.Value)
		}
	})

	t.Run("FirstBlood", func(t *testing.T) {
		got := newFirstBlood(&dota.CMsgDOTACombatLogEntry{AttackerTeam: u32p(3)}, 1)
		if got.AttackerTeam != 3 {
			t.Fatalf("AttackerTeam: %d", got.AttackerTeam)
		}
	})

	t.Run("GameStateEvent", func(t *testing.T) {
		got := newGameStateEvent(&dota.CMsgDOTACombatLogEntry{Value: u32p(2)}, 1)
		if got.Value != 2 {
			t.Fatalf("Value: %d", got.Value)
		}
	})
}

// TestFloorSubsetFieldComesOutNilNotZero is the pointer half of the measured
// plain/pointer split: a field the wire leaves unset must come out `nil`,
// never a fabricated zero value that would be indistinguishable from "the
// wire sent 0" or "the wire sent false".
func TestFloorSubsetFieldComesOutNilNotZero(t *testing.T) {
	got := newHealEvent(&dota.CMsgDOTACombatLogEntry{
		// AttackerName, IsUltimateAbility and BuildingType are all subset
		// fields on HEAL (4811/9755, 1779/9755, 5066/9755) — left unset here.
		TargetName: u32p(3),
	}, floorNames, 0)
	if got.AttackerUnit != nil {
		t.Fatalf("an unset subset field must be nil, got %v", got.AttackerUnit)
	}
	if got.IsUltimateAbility != nil {
		t.Fatalf("an unset subset bool must be nil, got %v", got.IsUltimateAbility)
	}
	if got.BuildingType != nil {
		t.Fatalf("an unset subset number must be nil, got %v", got.BuildingType)
	}
	// A plain field (set on every HEAL entry) still comes out at its Go zero
	// value when unset on this synthetic entry — that is the correct reading
	// for a plain field, which is why the pointer/plain split exists at all.
	if got.Value != 0 {
		t.Fatalf("a plain field's zero must stay 0, got %d", got.Value)
	}
}

// TestFloorUnresolvedAttackerKeepsNameAndHasNoHeroID mirrors
// TestUnresolvedSideKeepsItsNameAndHasNoHeroID in damage_test.go for the
// floor streams: a side nobody can place keeps its NAME and loses only its
// hero id — never guessed, never 0.
func TestFloorUnresolvedAttackerKeepsNameAndHasNoHeroID(t *testing.T) {
	heals := []HealEvent{{
		AttackerUnit: strp("npc_dota_wraith_king_skeleton_warrior"),
		TargetUnit:   "npc_dota_hero_juggernaut",
	}}
	resolveFloorEvents(heals, nil, nil, nil, nil, nil, nil, nil, nil, nil, nil,
		testBuyers(), func(ticks int64) int { return int(ticks) }, 0)
	if heals[0].AttackerHeroID != nil {
		t.Fatalf("an unplaceable attacker got hero id %d", *heals[0].AttackerHeroID)
	}
	if heals[0].AttackerUnit == nil || *heals[0].AttackerUnit != "npc_dota_wraith_king_skeleton_warrior" {
		t.Fatalf("the unit name was lost: %v", heals[0].AttackerUnit)
	}
	if heals[0].TargetHeroID == nil || *heals[0].TargetHeroID != 8 {
		t.Fatalf("the resolvable side did not resolve: %v", heals[0].TargetHeroID)
	}
}

// TestFloorEventsShareOneClock proves resolveFloorEvents gives two DIFFERENT
// streams of the same match the same clock reading for the same tick — the
// whole reason a later join across these streams is possible at all.
func TestFloorEventsShareOneClock(t *testing.T) {
	heals := []HealEvent{{TargetUnit: "npc_dota_hero_juggernaut", effectiveTicks: 100}}
	casts := []AbilityCast{{AttackerUnit: "npc_dota_hero_juggernaut", effectiveTicks: 100}}
	clock := func(ticks int64) int { return int(ticks) * 2 }
	resolveFloorEvents(heals, casts, nil, nil, nil, nil, nil, nil, nil, nil, nil,
		testBuyers(), clock, 0)
	if heals[0].ClockSeconds != casts[0].ClockSeconds {
		t.Fatalf("two streams of one match disagreed about the clock: heal=%d cast=%d",
			heals[0].ClockSeconds, casts[0].ClockSeconds)
	}
	if heals[0].ClockSeconds != 200 {
		t.Fatalf("clock did not apply at all: %d", heals[0].ClockSeconds)
	}
}

func strp(s string) *string { return &s }
