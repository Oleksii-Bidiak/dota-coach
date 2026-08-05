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

// unitKill is one combat-log DEATH entry by a killer the log does NOT flag as a
// hero — a summon, a dominated creep, or an ordinary lane creep.
func unitKill(attacker string, team uint32, lastHits uint32) CreepDeath {
	return CreepDeath{attacker: attacker, attackerTeam: team, LastHits: lastHits}
}

// heroKill is the same entry with `is_attacker_hero` set — true for heroes and,
// measured, for Lone Druid's bear.
func heroKill(attacker string, team uint32, lastHits uint32) CreepDeath {
	death := unitKill(attacker, team, lastHits)
	death.attackerIsHero = true
	return death
}

const (
	bear      = "npc_dota_lone_druid_bear1"
	druid     = "npc_dota_hero_lone_druid"
	shaman    = "npc_dota_hero_shadow_shaman"
	skeleton  = "npc_dota_wraith_king_skeleton_warrior"
	laneCreep = "npc_dota_creep_goodguys_melee"
)

// Only a killer the LOG CALLS A HERO can withhold the stream. A lane creep that
// killed a lane creep is expected, silent and dropped — reading it as an
// unresolved attacker would refuse every match now that the collector buffers
// every death rather than only the hero-flagged ones.
func TestProbeReportsOnlyTheAttackersTheLogCallsHeroes(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		heroKill(druid, 2, 1),
		heroKill(bear, 2, 2),
		heroKill(bear, 2, 3),
		unitKill(laneCreep, 2, 0),
	}}

	unresolved := collector.probe(map[string]int32{"lonedruid": 80})

	if len(unresolved) != 1 || unresolved[bear] != 2 {
		t.Fatalf("unresolved = %v, want the bear twice and the creep never",
			unresolved)
	}
	// The resolvable one is resolved in place, so a later flush emits it with
	// the owner already attached.
	if collector.deaths[0].AttackerHeroID != 80 {
		t.Errorf("hero death resolved to %d, want 80",
			collector.deaths[0].AttackerHeroID)
	}
}

// The shape of the real match (8849297323): two heroes of ONE team own
// non-hero units, so the entity stream alone cannot say whose the bear is —
// and Valve's counter can, because the bear's events continue the druid's
// sequence and would send the shaman's backwards.
func TestAttributeOwnedPicksTheOwnerWhoseCounterAdmitsTheUnit(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		heroKill(druid, 2, 1),
		heroKill(bear, 2, 2),
		heroKill(bear, 2, 3),
		heroKill(shaman, 2, 1),
		heroKill(druid, 2, 4),
		heroKill(bear, 2, 5),
		heroKill(shaman, 2, 2),
	}}
	collector.probe(map[string]int32{"lonedruid": 80, "shadowshaman": 27})

	collector.attributeOwned(
		[]OwnedUnit{
			{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 80},
			{Class: "CDOTA_BaseNPC_ShadowShaman_SerpentWard", OwnerHeroID: 27},
		},
		map[int32]uint32{80: 2, 27: 2})

	if left := collector.unattributedHeroes(); len(left) != 0 {
		t.Fatalf("unattributed = %v, want the bear attributed", left)
	}
	for i, death := range collector.deaths {
		if death.attacker != bear {
			continue
		}
		if death.AttackerHeroID != 80 {
			t.Errorf("deaths[%d] credited to %d, want the druid (80)",
				i, death.AttackerHeroID)
		}
		// The stream must keep saying the hero was not the killer — §F joins on
		// events, and an event a hero never attended behaves differently.
		if death.AttackerUnit != bear {
			t.Errorf("deaths[%d].AttackerUnit = %q, want %q",
				i, death.AttackerUnit, bear)
		}
	}
}

// One NAME, two owners, one match — measured on 8919981737, where the Wraith
// King's skeletons and Rubick's (he stole the ability) share a spelling and
// differ only by team. Attributing by name would merge two units into one.
func TestAttributeOwnedSeparatesOneNameOnTwoTeams(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		heroKill("npc_dota_hero_skeleton_king", 3, 1),
		unitKill(skeleton, 3, 2),
		heroKill("npc_dota_hero_rubick", 2, 1),
		unitKill(skeleton, 2, 2),
		heroKill("npc_dota_hero_skeleton_king", 3, 3),
		heroKill("npc_dota_hero_rubick", 2, 3),
	}}
	collector.probe(map[string]int32{"skeletonking": 42, "rubick": 86})

	collector.attributeOwned(
		[]OwnedUnit{
			{Class: "CDOTA_BaseNPC_WraithKing_SkeletonWarrior", OwnerHeroID: 42},
			{Class: "CDOTA_BaseNPC_WraithKing_SkeletonWarrior", OwnerHeroID: 86},
		},
		map[int32]uint32{42: 3, 86: 2})

	if collector.deaths[1].AttackerHeroID != 42 {
		t.Errorf("team-3 skeleton credited to %d, want the Wraith King (42)",
			collector.deaths[1].AttackerHeroID)
	}
	if collector.deaths[3].AttackerHeroID != 86 {
		t.Errorf("team-2 skeleton credited to %d, want Rubick (86)",
			collector.deaths[3].AttackerHeroID)
	}
}

// A killer that never reports a counter cannot be reading one. Measured: every
// lane creep, tower, siege unit and WILD neutral carries last_hits = 0 on every
// entry, while an owned unit carries its owner's running count. Without this
// gate a lane creep whose kills all precede a hero's would be admitted
// vacuously and credited with them.
func TestUnresolvedUnitsSkipsKillersThatReportNoCounter(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		unitKill(laneCreep, 2, 0),
		unitKill(laneCreep, 2, 0),
		unitKill(skeleton, 2, 4),
	}}

	units := collector.unresolvedUnits()

	if len(units) != 1 || units[0].name != skeleton {
		t.Fatalf("unresolvedUnits = %v, want only the killer that reports a counter",
			units)
	}
}

// Ambiguity is withheld, never split. Both owners have no last hits of their
// own here, so both counters admit the unit and neither is the answer.
func TestAttributeOwnedRefusesWhenTwoOwnersBothAdmit(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		heroKill(bear, 2, 1),
		heroKill(bear, 2, 2),
	}}
	collector.probe(map[string]int32{"lonedruid": 80, "shadowshaman": 27})

	collector.attributeOwned(
		[]OwnedUnit{
			{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 80},
			{Class: "CDOTA_BaseNPC_ShadowShaman_SerpentWard", OwnerHeroID: 27},
		},
		map[int32]uint32{80: 2, 27: 2})

	if left := collector.unattributedHeroes(); left[bear] != 2 {
		t.Fatalf("unattributed = %v, want the bear still withheld", left)
	}
	if collector.deaths[0].AttackerHeroID != 0 {
		t.Errorf("credited to %d, want nobody", collector.deaths[0].AttackerHeroID)
	}
}

// A hero of the OTHER team is not a candidate however well their counter fits.
func TestAttributeOwnedIgnoresOwnersOnTheOtherTeam(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		heroKill(bear, 2, 1),
		heroKill(bear, 2, 2),
	}}
	collector.probe(map[string]int32{"lonedruid": 80})

	collector.attributeOwned(
		[]OwnedUnit{
			{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 80},
			{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 93},
		},
		map[int32]uint32{80: 2, 93: 3})

	if collector.deaths[0].AttackerHeroID != 80 {
		t.Errorf("credited to %d, want the only Radiant owner (80)",
			collector.deaths[0].AttackerHeroID)
	}
}

// The rule's KNOWN limit, pinned rather than papered over: a candidate whose
// own events all fall before the unit's and stay below its first value is
// admitted vacuously — nothing about the merge contradicts them. The
// consequence is an extra survivor, so the stream is WITHHELD; it is never a
// wrong attribution. This test exists so that anyone who "fixes" it by
// bounding the gap sees what they are trading away first (see counterAdmits).
func TestCounterAdmitsAVacuousCandidateAndTheStreamIsWithheld(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		// A support who last-hit twice early and never again.
		heroKill(shaman, 2, 1),
		heroKill(shaman, 2, 2),
		// The true owner, farming with its unit for the rest of the game.
		heroKill(druid, 2, 3),
		heroKill(bear, 2, 4),
		heroKill(druid, 2, 5),
		heroKill(bear, 2, 6),
	}}
	collector.probe(map[string]int32{"lonedruid": 80, "shadowshaman": 27})
	key := unitKey{bear, 2}

	// Both admit: the shaman's 1,2 never contradict the bear's 4,6.
	if !collector.counterAdmits(27, key) || !collector.counterAdmits(80, key) {
		t.Fatal("expected BOTH to be admitted — that is the limit being pinned")
	}

	collector.attributeOwned(
		[]OwnedUnit{
			{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 80},
			{Class: "CDOTA_BaseNPC_ShadowShaman_SerpentWard", OwnerHeroID: 27},
		},
		map[int32]uint32{80: 2, 27: 2})

	if left := collector.unattributedHeroes(); left[bear] != 2 {
		t.Errorf("unattributed = %v, want the stream withheld rather than guessed",
			left)
	}
}

// Two owned units resolved in ONE call must not depend on which key Go visited
// first: resolving the bear to the druid would otherwise fold its events into
// the druid's sequence before the second unit is tested.
func TestAttributeOwnedIsIndependentOfMapOrder(t *testing.T) {
	const wards = "npc_dota_shadow_shaman_ward"
	build := func() *creepCollector {
		return &creepCollector{deaths: []CreepDeath{
			heroKill(druid, 2, 1),
			heroKill(bear, 2, 2),
			heroKill(shaman, 3, 1),
			unitKill(wards, 3, 2),
			heroKill(druid, 2, 3),
			heroKill(shaman, 3, 3),
		}}
	}
	owned := []OwnedUnit{
		{Class: "CDOTA_Unit_SpiritBear", OwnerHeroID: 80},
		{Class: "CDOTA_BaseNPC_ShadowShaman_SerpentWard", OwnerHeroID: 27},
	}
	teams := map[int32]uint32{80: 2, 27: 3}

	// Repeated because the defect this guards is a randomized map order: one
	// run proves nothing, and Go reseeds per range.
	for run := 0; run < 20; run++ {
		collector := build()
		collector.probe(map[string]int32{"lonedruid": 80, "shadowshaman": 27})
		collector.attributeOwned(owned, teams)

		if collector.deaths[1].AttackerHeroID != 80 ||
			collector.deaths[3].AttackerHeroID != 27 {
			t.Fatalf("run %d: bear -> %d, wards -> %d; want 80 and 27",
				run, collector.deaths[1].AttackerHeroID,
				collector.deaths[3].AttackerHeroID)
		}
	}
}

// Denies leave the counter alone, so they must not be read as a repeat that
// proves two sequences are different. Without this the real corpus refuses:
// the bear denied 3 times in the match this rule was measured on.
func TestCounterAdmitsToleratesDeniesAndGaps(t *testing.T) {
	deny := heroKill(bear, 2, 7)
	deny.IsDeny = true
	collector := &creepCollector{deaths: []CreepDeath{
		{attacker: druid, attackerTeam: 2, LastHits: 7, AttackerHeroID: 80},
		deny,
		// A gap: kills our filters drop still advance Valve's counter.
		{attacker: druid, attackerTeam: 2, LastHits: 12, AttackerHeroID: 80},
	}}

	if !collector.counterAdmits(80, unitKey{bear, 2}) {
		t.Error("counterAdmits = false, want a deny and a gap to be admitted")
	}
}

// The buffer holds every non-hero death of the match; only the attributed ones
// are anybody's last hits. Emitting the rest would swamp the stream with the
// creeps that killed each other.
func TestFlushEmitsOnlyAttributedKillers(t *testing.T) {
	collector := &creepCollector{deaths: []CreepDeath{
		{attacker: druid, AttackerHeroID: 80},
		unitKill(laneCreep, 2, 0),
		{attacker: bear, AttackerHeroID: 80, AttackerUnit: bear},
	}}

	emitted := 0
	if err := collector.flush(func(CreepDeath) error {
		emitted++
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}

	if emitted != 2 {
		t.Errorf("emitted %d, want only the two attributed deaths", emitted)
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
