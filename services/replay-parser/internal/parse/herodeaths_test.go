package parse

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// The name-only half of the classification is implemented TWICE — here, and at
// the TypeScript read edge, which repairs rows banked before the parser learned
// a name and whose replays can no longer be re-parsed. Two implementations of
// one rule is drift waiting to happen, so both read the same fixture.
//
// The TypeScript half is apps/api/src/corpus/parserContract.test.ts, which
// asserts the same lists against packages/core's `killerKindRepair`.
func TestNameClassificationMatchesTheContract(t *testing.T) {
	path := filepath.Join("..", "..", "contract.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("reading %s: %v", path, err)
	}
	var loaded struct {
		NameClassification struct {
			LaneCreep []string `json:"laneCreep"`
			Structure []string `json:"structure"`
			Neither   []string `json:"neither"`
		} `json:"nameClassification"`
	}
	if err := json.Unmarshal(raw, &loaded); err != nil {
		t.Fatalf("parsing %s: %v", path, err)
	}
	names := loaded.NameClassification

	// The anti-vacuity guard the rest of the contract carries: every assertion
	// below passes trivially against empty lists.
	if len(names.LaneCreep) < 6 || len(names.Structure) < 3 || len(names.Neither) < 4 {
		t.Fatalf("the contract's name lists are too small to be the real ones: "+
			"%d lane / %d structure / %d neither",
			len(names.LaneCreep), len(names.Structure), len(names.Neither))
	}

	for _, name := range names.LaneCreep {
		if !isLaneCreep(name) {
			t.Errorf("isLaneCreep(%q) = false, contract says it is one", name)
		}
	}
	for _, name := range names.Structure {
		if !isStructure(name) {
			t.Errorf("isStructure(%q) = false, contract says it is one", name)
		}
	}
	for _, name := range names.Neither {
		if isLaneCreep(name) || isStructure(name) {
			t.Errorf("%q matched a name rule the contract says it must not", name)
		}
	}
}

// The classification is the whole of SPEC-0041's Q1, and the answer there was
// "two classes, and neither discriminator is a hardcoded unit list". These
// tests are what makes that claim checkable: every case below is decided by
// `attacker_team` or by Valve's own name prefix, and a list of unit names
// would fail the Enchantress case outright — the SAME unit name appears wild
// and dominated inside one replay (measured, match 8919981737:
// `neutral_enraged_wildkin` team 4 ×1 and team 2 ×8).
func TestClassifyKiller(t *testing.T) {
	cases := []struct {
		name   string
		killer string
		team   uint32
		isHero bool
		owner  int32
		want   string
	}{
		{
			name:   "a hero is a hero, whatever else is true",
			killer: "npc_dota_hero_pudge", team: 2, isHero: true, owner: 14,
			want: killerHero,
		},
		{
			// Team 4 is what says "nobody owns this". Without it a wild wildkin
			// and Enchantress's wildkin are the same string.
			name:   "a wild neutral belongs to nobody",
			killer: "npc_dota_neutral_enraged_wildkin", team: 4,
			want: killerWildNeutral,
		},
		{
			// The measured case this spec was written for: a hero killed by a
			// team-2 mud golem, which is Enchantress's dominated creep.
			name:   "a dominated neutral joins its owner's team",
			killer: "npc_dota_neutral_mud_golem", team: 2, owner: 58,
			want: killerDominatedNeutral,
		},
		{
			// Valve's own prefix separates a camp creep from a summon, so a
			// skeleton is not a dominated neutral even on the same team.
			name:   "a summon is not a dominated neutral",
			killer: "npc_dota_wraith_king_skeleton_warrior", team: 3, owner: 42,
			want: killerSummon,
		},
		{
			name:   "a lane creep is named as one",
			killer: "npc_dota_creep_badguys_melee", team: 3,
			want: killerLaneCreep,
		},
		{
			name:   "a tower is a structure",
			killer: "npc_dota_badguys_tower2_mid", team: 3,
			want: killerTower,
		},
		{
			// Kept with its name rather than dropped: the silence this spec
			// exists to end is exactly what dropping it would recreate.
			name:   "anything else stays visible",
			killer: "npc_dota_roshan", team: 4,
			want: killerWildNeutral,
		},
		{
			// Measured: the first re-parse put this in `other`. It carries none
			// of the building suffixes and does not start with `npc_dota_`.
			name:   "the fountain is a structure too",
			killer: "dota_fountain", team: 3,
			want: killerTower,
		},
		{
			// Measured 2026-08-08: 25 hero deaths to a catapult sat in `other`
			// because Valve spells the siege unit outside the `creep_` infix.
			name:   "the siege catapult is a lane creep",
			killer: "npc_dota_goodguys_siege", team: 2,
			want: killerLaneCreep,
		},
		{
			name:   "so is its upgraded form",
			killer: "npc_dota_badguys_siege_upgraded", team: 3,
			want: killerLaneCreep,
		},
		{
			name:   "an unplaceable killer lands in other",
			killer: "npc_dota_something_new", team: 2,
			want: killerOther,
		},
		{
			// PINNED AS A LIMIT, not as correct behaviour. The Witch Doctor's
			// death ward is plainly a summon and lands in `other` because it
			// never last-hits a creep, so `attributeOwned` never sees it.
			//
			// The fix BACKLOG and SPEC-0041 both prescribed — join the log name
			// to the entity class by their shared tail — was measured on
			// 2026-08-08 and does NOT reach it: the class is
			// `CDOTA_NPC_WitchDoctor_Ward` with an empty `m_szUnitLabel`, so the
			// tails are `witchdoctordeathward` against `witchdoctorward`. Valve
			// writes "death ward" in the log and "Ward" on the entity. Two
			// independent naming systems that coincide only by luck.
			//
			// Left here so the next reader learns that from a test instead of
			// re-deriving it: 4 deaths in the corpus, and the silence is honest.
			name:   "the death ward stays other — measured, not overlooked",
			killer: "npc_dota_witch_doctor_death_ward", team: 3,
			want: killerOther,
		},
	}
	for _, test := range cases {
		t.Run(test.name, func(t *testing.T) {
			got := classify(test.killer, test.team, test.isHero, test.owner)
			if got != test.want {
				t.Errorf("classify(%q, team %d, hero=%t, owner %d) = %q, want %q",
					test.killer, test.team, test.isHero, test.owner, got, test.want)
			}
		})
	}
}

// A dominated neutral and a wild one share a NAME, so the team is the only
// thing that separates them. Stated as its own test because a refactor that
// reordered the switch would still pass every single-case assertion above.
func TestOneNameSplitsOnTeamAlone(t *testing.T) {
	const name = "npc_dota_neutral_enraged_wildkin"
	wild := classify(name, neutralTeam, false, 0)
	dominated := classify(name, 2, false, 58)
	if wild == dominated {
		t.Fatalf("the same unit classified %q on both teams — team 4 stopped "+
			"separating wild from dominated", wild)
	}
	if wild != killerWildNeutral || dominated != killerDominatedNeutral {
		t.Errorf("wild = %q, dominated = %q", wild, dominated)
	}
}

func newHeroDeathCollector(deaths []HeroDeath, owned map[unitKey]int32) *creepCollector {
	return &creepCollector{heroDeaths: deaths, ownedBy: owned}
}

// The owner comes from the map `attributeOwned` already built — audited at
// 99.054% over 504 matches — rather than from a second join of this stream's
// own. This pins that reuse.
func TestHeroDeathTakesItsOwnerFromTheAuditedJoin(t *testing.T) {
	collector := newHeroDeathCollector(
		[]HeroDeath{{
			VictimUnit: "npc_dota_hero_lion",
			KillerUnit: "npc_dota_neutral_mud_golem",
			KillerTeam: 2,
		}},
		map[unitKey]int32{{"npc_dota_neutral_mud_golem", 2}: 58},
	)

	collector.attributeHeroDeaths(map[string]int32{"lion": 26})

	death := collector.heroDeaths[0]
	if death.VictimHeroID != 26 {
		t.Errorf("victim = %d, want 26", death.VictimHeroID)
	}
	if death.KillerKind != killerDominatedNeutral {
		t.Errorf("kind = %q, want %q", death.KillerKind, killerDominatedNeutral)
	}
	if death.KillerHeroID != 58 {
		t.Errorf("killer owner = %d, want the Enchantress (58)", death.KillerHeroID)
	}
}

// A wild neutral belongs to nobody, and the owner field's ABSENCE is the claim
// — reporting hero 0 would be a fabricated attribution of exactly the kind the
// creep stream refuses.
func TestAWildNeutralClaimsNoOwner(t *testing.T) {
	collector := newHeroDeathCollector(
		[]HeroDeath{{
			VictimUnit: "npc_dota_hero_lion",
			KillerUnit: "npc_dota_neutral_enraged_wildkin",
			KillerTeam: neutralTeam,
		}},
		map[unitKey]int32{},
	)

	collector.attributeHeroDeaths(map[string]int32{"lion": 26})

	if got := collector.heroDeaths[0].KillerHeroID; got != 0 {
		t.Errorf("wild neutral claimed owner %d", got)
	}
	if collector.heroDeaths[0].KillerKind != killerWildNeutral {
		t.Errorf("kind = %q", collector.heroDeaths[0].KillerKind)
	}
}

// A killer nothing could name still produces a row: "something killed you at
// 14:20" is true, useful, and is precisely the population `killerHeroId`'s
// absence has been hiding. Only an unresolvable VICTIM drops the row.
func TestAnUnnameableKillerStillEmitsAndAnUnknownVictimDoesNot(t *testing.T) {
	collector := newHeroDeathCollector(
		[]HeroDeath{
			{VictimUnit: "npc_dota_hero_lion", KillerUnit: "npc_dota_mystery", KillerTeam: 3},
			{VictimUnit: "npc_dota_hero_absent", KillerUnit: "npc_dota_hero_pudge", KillerTeam: 2},
		},
		map[unitKey]int32{},
	)
	collector.attributeHeroDeaths(map[string]int32{"lion": 26})

	var emitted []HeroDeath
	if err := collector.flushHeroDeaths(func(d HeroDeath) error {
		emitted = append(emitted, d)
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}

	if len(emitted) != 1 {
		t.Fatalf("emitted %d rows, want 1: %+v", len(emitted), emitted)
	}
	if emitted[0].KillerKind != killerOther {
		t.Errorf("kind = %q, want %q", emitted[0].KillerKind, killerOther)
	}
	if emitted[0].KillerUnit != "npc_dota_mystery" {
		t.Errorf("the killer's name was dropped: %q", emitted[0].KillerUnit)
	}
}

// A hero killer resolves through the hero map, not the owner map.
func TestAHeroKillerResolvesToItself(t *testing.T) {
	collector := newHeroDeathCollector(
		[]HeroDeath{{
			VictimUnit:   "npc_dota_hero_lion",
			KillerUnit:   "npc_dota_hero_pudge",
			KillerTeam:   2,
			KillerIsHero: true,
		}},
		map[unitKey]int32{},
	)

	collector.attributeHeroDeaths(map[string]int32{
		"lion": 26, "pudge": 14,
	})

	death := collector.heroDeaths[0]
	if death.KillerKind != killerHero || death.KillerHeroID != 14 {
		t.Errorf("kind %q, killer %d — want hero 14", death.KillerKind, death.KillerHeroID)
	}
}

// SPEC-0086 Task 1 (01.3-09). `is_attacker_hero` FALSE still produces a row —
// the flag decides which STREAM a death joins (tested at the DEATH branch in
// creeps.go), never whether a row exists once it has. `KillerIsHero` is the
// promoted wire field and must read exactly what the log said.
func TestANonHeroKillerStillProducesARowWithKillerIsHeroFalse(t *testing.T) {
	collector := newHeroDeathCollector(
		[]HeroDeath{{
			VictimUnit:   "npc_dota_hero_lion",
			KillerUnit:   "npc_dota_creep_badguys_melee",
			KillerTeam:   3,
			KillerIsHero: false,
		}},
		map[unitKey]int32{},
	)
	collector.attributeHeroDeaths(map[string]int32{"lion": 26})

	var emitted []HeroDeath
	if err := collector.flushHeroDeaths(func(d HeroDeath) error {
		emitted = append(emitted, d)
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}
	if len(emitted) != 1 {
		t.Fatalf("emitted %d rows, want 1", len(emitted))
	}
	if emitted[0].KillerIsHero {
		t.Errorf("killerIsHero = true, want false — the log never flagged this killer a hero")
	}
	if emitted[0].KillerKind != killerLaneCreep {
		t.Errorf("kind = %q, want %q", emitted[0].KillerKind, killerLaneCreep)
	}
}

// SPEC-0086 Task 1 (01.3-09). Ten of the 34 mapped fields are pointers because
// the dump shows them on a SUBSET of the 4,265 entries — an absent
// `inflictor_name` must marshal to an ABSENT `inflictor` key, never an empty
// string, and a `long_range_kill` the wire sent as false must marshal to a
// PRESENT `false`, never disappear. The two are the same rule read from
// opposite sides, so one test carries both.
func TestOptionalFieldsKeepAbsentApartFromFalse(t *testing.T) {
	notLongRange := false
	encoded, err := json.Marshal(HeroDeath{
		VictimUnit: "npc_dota_hero_lion",
		KillerUnit: "npc_dota_hero_pudge",
		// Inflictor left nil: the wire sent no inflictor_name.
		LongRangeKill: &notLongRange,
	})
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	line := string(encoded)
	if strings.Contains(line, "inflictor") {
		t.Fatalf("an absent inflictor_name must not appear at all: %s", line)
	}
	if !strings.Contains(line, `"longRangeKill":false`) {
		t.Fatalf("a wire-false longRangeKill must be written as false, not dropped: %s", line)
	}
}
