package parse

import "testing"

// selectedHeroes builds the two slot arrays PlayerResource fills, with the
// same -1 default Extract uses so an unset slot cannot accidentally match
// entity 0.
func selectedHeroes(pairs map[int]struct {
	entity int32
	hero   int32
}) ([playerSlots]int32, [playerSlots]int32) {
	var selected, heroes [playerSlots]int32
	for i := range selected {
		selected[i] = -1
	}
	for slot, pair := range pairs {
		selected[slot] = pair.entity
		heroes[slot] = pair.hero
	}
	return selected, heroes
}

func TestResolveNamesTheOwningHeroAndCountsInstances(t *testing.T) {
	collector := newOwnershipCollector()
	// One hero re-summoning its unit. Note the two identities share entity
	// index 886 and differ only in serial — the recycling case that counting
	// by index alone would collapse into one.
	collector.units[ownerClass{owner: 1355, class: "CDOTA_Unit_SpiritBear"}] =
		map[int64]bool{886<<32 | 1: true, 886<<32 | 2: true}
	collector.labels[ownerClass{owner: 1355, class: "CDOTA_Unit_SpiritBear"}] =
		"spirit_bear"
	// An owner that is not one of this match's heroes — a creep whose summon
	// belongs to another creep — must not become a unit anybody owns.
	collector.units[ownerClass{owner: 4242, class: "CDOTA_BaseNPC_Additive"}] =
		map[int64]bool{99 << 32: true}

	selected, heroes := selectedHeroes(map[int]struct {
		entity int32
		hero   int32
	}{1: {entity: 1355, hero: 80}})

	owned := collector.resolve(selected, heroes)

	if len(owned) != 1 {
		t.Fatalf("owned = %v, want only the hero-owned class", owned)
	}
	if owned[0].OwnerHeroID != 80 || owned[0].Instances != 2 {
		t.Errorf("owned[0] = %+v, want hero 80 with 2 instances", owned[0])
	}
	if owned[0].Label != "spirit_bear" {
		t.Errorf("label = %q, want the wire's own word", owned[0].Label)
	}
}

func TestOwnersOnTeamKeepsOneEntryPerHeroOfThatTeam(t *testing.T) {
	owned := []OwnedUnit{
		{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 80},
		{Class: "CDOTA_BaseNPC_ShadowShaman_SerpentWard", OwnerHeroID: 27},
		// Same hero, second class — one candidate, not two.
		{Class: "CDOTA_Unit_Other", OwnerHeroID: 27},
		{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 93},
	}
	teams := map[int32]uint32{80: 2, 27: 2, 93: 3}

	got := ownersOnTeam(owned, 2, teams)

	if len(got) != 2 || got[0] != 27 || got[1] != 80 {
		t.Errorf("ownersOnTeam = %v, want [27 80]", got)
	}
}
