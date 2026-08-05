package parse

import "testing"

// The two spellings of one Valve unit key. `Dump` checks property NAMES against
// a real replay; nothing checks this mapping against one, because it is derived
// per match at runtime — so a hero whose two spellings diverge by more than
// case and underscores would silently resolve to heroId 0, and the whole match
// would be withheld with a diagnosis pointing at the wrong thing.
func TestNormalizeUnitName(t *testing.T) {
	cases := []struct {
		class, logName, want string
	}{
		{"CDOTA_Unit_Hero_AntiMage", "npc_dota_hero_antimage", "antimage"},
		// The case that motivates stripping underscores rather than lowercasing:
		// the class is one word, the unit key is two.
		{"CDOTA_Unit_Hero_DoomBringer", "npc_dota_hero_doom_bringer", "doombringer"},
		{
			"CDOTA_Unit_Hero_Obsidian_Destroyer",
			"npc_dota_hero_obsidian_destroyer",
			"obsidiandestroyer",
		},
		{"CDOTA_Unit_Hero_Zuus", "npc_dota_hero_zuus", "zuus"},
	}
	for _, c := range cases {
		if got := normalizeUnitName(c.class); got != c.want {
			t.Errorf("normalizeUnitName(%q) = %q, want %q", c.class, got, c.want)
		}
		if got := normalizeUnitName(c.logName); got != c.want {
			t.Errorf("normalizeUnitName(%q) = %q, want %q", c.logName, got, c.want)
		}
	}
}

func TestHeroIDByNameSkipsSlotsItDoesNotKnow(t *testing.T) {
	var classes [playerSlots]string
	var ids [playerSlots]int32
	classes[0] = "CDOTA_Unit_Hero_AntiMage"
	ids[0] = 1
	// Seen as an entity, but PlayerResource has not said which hero yet.
	classes[1] = "CDOTA_Unit_Hero_Sniper"
	// Hero id known, class never seen.
	ids[2] = 35

	byName := heroIDByName(classes, ids)

	if len(byName) != 1 {
		t.Fatalf("byName = %v, want exactly the one complete slot", byName)
	}
	if byName["antimage"] != 1 {
		t.Errorf("byName[antimage] = %d, want 1", byName["antimage"])
	}
}

func TestProbeReportsUnresolvedAttackersByName(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		{attacker: "npc_dota_hero_lone_druid"},
		{attacker: "npc_dota_lone_druid_bear1"},
		{attacker: "npc_dota_lone_druid_bear1"},
	}}

	unresolved, err := collector.probe(map[string]int32{"lonedruid": 80})
	if err != nil {
		t.Fatalf("probe: %v", err)
	}

	if len(unresolved) != 1 || unresolved["npc_dota_lone_druid_bear1"] != 2 {
		t.Fatalf("unresolved = %v, want the bear twice and nothing else", unresolved)
	}
	// The resolvable one is resolved in place, so a later flush emits it with
	// the owner already attached.
	if collector.deaths[0].AttackerHeroID != 80 {
		t.Errorf("hero death resolved to %d, want 80", collector.deaths[0].AttackerHeroID)
	}
}

func TestFormatUnresolvedIsDeterministic(t *testing.T) {
	// Map iteration order is randomised in Go, and this string ends up in a
	// spec report and a run log, where two runs of one replay must read the
	// same.
	got := formatUnresolved(map[string]int{"npc_b": 1, "npc_a": 2})
	want := "3 creep death(s) name an attacker that matched no hero of this " +
		"match: npc_a×2, npc_b×1"
	if got != want {
		t.Errorf("formatUnresolved =\n%q\nwant\n%q", got, want)
	}
}
