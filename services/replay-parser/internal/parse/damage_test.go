package parse

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/dotabuff/manta/dota"
)

func collectDamage(t *testing.T, events []DamageEvent) []DamageEvent {
	t.Helper()
	resolveDamageEvents(events, testBuyers(), func(ticks int64) int { return int(ticks) }, 0)
	var got []DamageEvent
	if err := flushDamageEvents(events, func(e DamageEvent) error {
		got = append(got, e)
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}
	return got
}

func collectModifiers(t *testing.T, events []ModifierEvent) []ModifierEvent {
	t.Helper()
	resolveModifierEvents(events, testBuyers(), func(ticks int64) int { return int(ticks) }, 0)
	var got []ModifierEvent
	if err := flushModifierEvents(events, func(e ModifierEvent) error {
		got = append(got, e)
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}
	return got
}

// The founder's decision of 2026-08-11, pinned: EVERY entry survives, including
// the creep-on-creep ones that touch no hero at all. They are the majority of
// the 28,098, they are what a wave-state reconstruction would read, and a `.dem`
// expires in under 57 days — a filter added here would be permanent for every
// match parsed while it stood.
func TestDamageKeepsEveryEntryIncludingCreepOnCreep(t *testing.T) {
	got := collectDamage(t, []DamageEvent{
		{AttackerUnit: "npc_dota_hero_juggernaut", TargetUnit: "npc_dota_hero_lich"},
		{
			AttackerUnit: "npc_dota_creep_goodguys_melee",
			TargetUnit:   "npc_dota_creep_badguys_melee",
		},
		{AttackerUnit: "npc_dota_badguys_tower1_mid", TargetUnit: "npc_dota_hero_lich"},
	})
	if len(got) != 3 {
		t.Fatalf("want all 3 entries, got %d — something learned to filter", len(got))
	}
}

// A side nobody can place keeps its NAME and loses only its id, and the id is
// absent rather than 0. Hero 0 exists for nobody, so emitting it would be the
// fabricated attribution the creep stream already refuses — and the name is what
// lets a summon's damage be attributed later, when ownership becomes
// time-aware.
func TestUnresolvedSideKeepsItsNameAndHasNoHeroID(t *testing.T) {
	got := collectDamage(t, []DamageEvent{
		{
			AttackerUnit: "npc_dota_wraith_king_skeleton_warrior",
			TargetUnit:   "npc_dota_hero_juggernaut",
		},
	})
	if got[0].AttackerHeroID != nil {
		t.Fatalf("an unplaceable attacker got hero id %d", *got[0].AttackerHeroID)
	}
	if got[0].AttackerUnit != "npc_dota_wraith_king_skeleton_warrior" {
		t.Fatalf("the unit name was lost: %q", got[0].AttackerUnit)
	}
	if got[0].TargetHeroID == nil || *got[0].TargetHeroID != 8 {
		t.Fatalf("the resolvable side did not resolve: %v", got[0].TargetHeroID)
	}
}

// One clock convention across every combat-log stream is what lets any of them
// ever be joined, so a pre-horn entry keeps its sign instead of being filtered.
func TestPreHornDamageKeepsItsSign(t *testing.T) {
	got := collectDamage(t, []DamageEvent{
		{
			AttackerUnit:   "npc_dota_hero_juggernaut",
			TargetUnit:     "npc_dota_hero_lich",
			effectiveTicks: -7,
		},
	})
	if got[0].ClockSeconds != -7 {
		t.Fatalf("pre-horn damage lost its clock: %d", got[0].ClockSeconds)
	}
}

// The census finding this stream stands on: on a MODIFIER entry the bearer is
// `target_name` and the source is `attacker_name`. A resolver that reached for
// the other field would silently swap caster and victim on every disable, and
// every other test here would still pass.
func TestModifierBearerComesFromTheTargetField(t *testing.T) {
	got := collectModifiers(t, []ModifierEvent{
		{
			Event:      "add",
			Modifier:   "modifier_lich_frost_nova_slow",
			BearerUnit: "npc_dota_hero_juggernaut",
			SourceUnit: "npc_dota_hero_lich",
		},
	})
	if got[0].BearerHeroID == nil || *got[0].BearerHeroID != 8 {
		t.Fatalf("the bearer is the TARGET of the entry: %v", got[0].BearerHeroID)
	}
	if got[0].SourceHeroID == nil || *got[0].SourceHeroID != 31 {
		t.Fatalf("the source is the ATTACKER of the entry: %v", got[0].SourceHeroID)
	}
}

// An aura from a creep, or a modifier on a creep, is kept whole — the same
// no-drop rule as the damage stream, and for the same reason.
func TestModifiersOnNonHeroesAreKept(t *testing.T) {
	got := collectModifiers(t, []ModifierEvent{
		{Event: "add", BearerUnit: "npc_dota_creep_badguys_melee", SourceUnit: "npc_dota_courier"},
	})
	if len(got) != 1 {
		t.Fatalf("a non-hero modifier was dropped")
	}
	if got[0].BearerHeroID != nil || got[0].SourceHeroID != nil {
		t.Fatalf("ids were invented for units that are not heroes")
	}
}

// The discriminator is a closed switch over the three types we decided to bank.
// Deriving it from `type.String()` instead would let a modifier type introduced
// by a future Dota build join the stream under a value no reader knows.
func TestModifierEventNamesAreAClosedSet(t *testing.T) {
	for kind, want := range map[dota.DOTA_COMBATLOG_TYPES]string{
		dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MODIFIER_ADD:         "add",
		dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MODIFIER_REMOVE:      "remove",
		dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MODIFIER_STACK_EVENT: "stack",
	} {
		got, isModifier := modifierEventName(kind)
		if !isModifier || got != want {
			t.Fatalf("%v mapped to %q (%t), want %q", kind, got, isModifier, want)
		}
	}
	for _, other := range []dota.DOTA_COMBATLOG_TYPES{
		dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DAMAGE,
		dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH,
		dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_ITEM,
	} {
		if _, isModifier := modifierEventName(other); isModifier {
			t.Fatalf("%v joined the modifier stream without anybody deciding it", other)
		}
	}
}

// SPEC-0045 §A.3, and the most fragile rule in this file because it looks like
// an inconsistency until you know what it buys.
//
// A boolean the wire sets on EVERY entry (measured 28,098/28,098) is omitted
// when false — absent means false, unambiguously. A boolean the wire sets on a
// SUBSET is a pointer, so an explicit false is written AS false and absence
// still means "the wire said nothing". `visibleToRadiant` is the reason: fog is
// exactly the field where those two answers differ, and a later "simplification"
// to plain bools would erase the difference silently on a corpus that cannot be
// re-parsed.
func TestSubsetFlagsKeepFalseApartFromAbsent(t *testing.T) {
	notVisible := false
	encoded, err := json.Marshal(DamageEvent{
		AttackerUnit:     "npc_dota_hero_juggernaut",
		TargetUnit:       "npc_dota_hero_lich",
		AttackerIsHero:   false,
		VisibleToRadiant: &notVisible,
	})
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	line := string(encoded)
	if !strings.Contains(line, `"visibleToRadiant":false`) {
		t.Fatalf("a subset flag set to false must be written as false: %s", line)
	}
	if strings.Contains(line, "visibleToDire") {
		t.Fatalf("a subset flag the wire never sent must not appear: %s", line)
	}
	if strings.Contains(line, "attackerIsHero") {
		t.Fatalf("an always-set boolean should be omitted when false: %s", line)
	}
	// The numbers go out even at zero: `damageCategory: 0` and `lastHits: 0` are
	// ordinary readings, and a vanished number would have to be guessed back.
	for _, field := range []string{`"damageCategory":0`, `"lastHits":0`, `"health":0`} {
		if !strings.Contains(line, field) {
			t.Fatalf("want %s written even at zero: %s", field, line)
		}
	}
}
