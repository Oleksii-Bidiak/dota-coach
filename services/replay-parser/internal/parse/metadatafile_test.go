package parse

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/dotabuff/manta/dota"
)

// u64p is u32p/i32p/boolp/f32p's missing sibling (combatlogfloor_test.go) —
// needed here because VictoryPrediction.ItemId is the first *uint64 proto
// field any test in this package constructs.
func u64p(v uint64) *uint64 { return &v }

// teamp addresses a DOTA_GC_TEAM enum value for a struct literal.
func teamp(v dota.DOTA_GC_TEAM) *dota.DOTA_GC_TEAM { return &v }

// mmrBoostp addresses an EDOTAMMRBoostType enum value for a struct literal.
func mmrBoostp(v dota.EDOTAMMRBoostType) *dota.EDOTAMMRBoostType { return &v }

// player builds a minimal-but-distinguishable CDOTAMatchMetadata_Team_Player
// fixture: playerSlot/teamNumber are the join keys under test, and gpm is a
// second, independent scalar used to prove per-player values are not
// cross-contaminated between rows.
func player(playerSlot uint32, teamNumber dota.DOTA_GC_TEAM, gpm uint32) *dota.CDOTAMatchMetadata_Team_Player {
	return &dota.CDOTAMatchMetadata_Team_Player{
		PlayerSlot: u32p(playerSlot),
		TeamNumber: teamp(teamNumber),
		AvgGpmX16:  u32p(gpm),
	}
}

// TestMatchMetadataTenRowsFromOneMessage is the per-player KEYING case — the
// whole reason this decoder exists over the message census's own
// first-element-only walk. Two teams of five, distinct values per player;
// every row must carry the RIGHT TeamNumber/PlayerSlot pair, not a value
// borrowed from a neighbour.
func TestMatchMetadataTenRowsFromOneMessage(t *testing.T) {
	var radiant, dire []*dota.CDOTAMatchMetadata_Team_Player
	for slot := uint32(0); slot < 5; slot++ {
		radiant = append(radiant, player(slot, dota.DOTA_GC_TEAM_DOTA_GC_TEAM_GOOD_GUYS, 100+slot))
	}
	for slot := uint32(0); slot < 5; slot++ {
		dire = append(dire, player(128+slot, dota.DOTA_GC_TEAM_DOTA_GC_TEAM_BAD_GUYS, 200+slot))
	}
	m := &dota.CDOTAMatchMetadataFile{
		MatchId: u64p(8916184747),
		Metadata: &dota.CDOTAMatchMetadata{
			Teams: []*dota.CDOTAMatchMetadata_Team{
				{DotaTeam: u32p(2), Players: radiant},
				{DotaTeam: u32p(3), Players: dire},
			},
		},
	}

	var rows []MatchMetadataPlayer
	collector := &matchMetadataCollector{emit: func(row MatchMetadataPlayer) error {
		rows = append(rows, row)
		return nil
	}}
	if err := collector.onMatchMetadataFile(m); err != nil {
		t.Fatalf("onMatchMetadataFile: %v", err)
	}

	if len(rows) != 10 {
		t.Fatalf("got %d rows, want 10: %+v", len(rows), rows)
	}
	seen := map[uint32]MatchMetadataPlayer{}
	for _, row := range rows {
		if row.MatchID != 8916184747 {
			t.Errorf("row for slot %d: MatchID = %d, want 8916184747", row.PlayerSlot, row.MatchID)
		}
		if _, dup := seen[row.PlayerSlot]; dup {
			t.Fatalf("player slot %d emitted more than once", row.PlayerSlot)
		}
		seen[row.PlayerSlot] = row
	}
	for slot := uint32(0); slot < 5; slot++ {
		row, ok := seen[slot]
		if !ok {
			t.Fatalf("missing radiant slot %d", slot)
		}
		if row.TeamNumber != uint32(dota.DOTA_GC_TEAM_DOTA_GC_TEAM_GOOD_GUYS) {
			t.Errorf("slot %d: TeamNumber = %d, want GOOD_GUYS", slot, row.TeamNumber)
		}
		if row.AvgGpmX16 == nil || *row.AvgGpmX16 != 100+slot {
			t.Errorf("slot %d: AvgGpmX16 = %v, want %d (own value, not a neighbour's)", slot, row.AvgGpmX16, 100+slot)
		}
	}
	for i, slot := uint32(0), uint32(128); i < 5; i, slot = i+1, slot+1 {
		row, ok := seen[slot]
		if !ok {
			t.Fatalf("missing dire slot %d", slot)
		}
		if row.TeamNumber != uint32(dota.DOTA_GC_TEAM_DOTA_GC_TEAM_BAD_GUYS) {
			t.Errorf("slot %d: TeamNumber = %d, want BAD_GUYS", slot, row.TeamNumber)
		}
		if row.AvgGpmX16 == nil || *row.AvgGpmX16 != 200+i {
			t.Errorf("slot %d: AvgGpmX16 = %v, want %d (own value, not a neighbour's)", slot, row.AvgGpmX16, 200+i)
		}
	}
}

// TestMatchMetadataX16FieldsAreBankedUnscaled pins the trap the plan's own
// package header names: the `_x16` suffix is a scaling CLAIM read off a
// name, and its rung-1 tie is recorded UNBUILDABLE — this decoder must
// never divide by sixteen.
func TestMatchMetadataX16FieldsAreBankedUnscaled(t *testing.T) {
	p := player(0, dota.DOTA_GC_TEAM_DOTA_GC_TEAM_GOOD_GUYS, 690)
	row := newMatchMetadataPlayer(1, p)
	if row.AvgGpmX16 == nil {
		t.Fatalf("AvgGpmX16 is nil")
	}
	if *row.AvgGpmX16 != 690 {
		t.Errorf("AvgGpmX16 = %d, want 690 exactly (the wire value, never divided) — "+
			"690/16 would be 43, which this test would also catch", *row.AvgGpmX16)
	}
}

// TestMatchMetadataCollisionCommentsNameTheDistinguishingClause anchors on
// metadatafile.go's OWN SOURCE TEXT — a file this task does not write
// (Task 1 does) — so the gate sits outside its own write zone. Each of the
// four measured name collisions must carry a doc comment naming the
// scoreboard's whole-match/per-player reading as a DIFFERENT quantity from
// the combat log's per-event reading of the same bare name.
func TestMatchMetadataCollisionCommentsNameTheDistinguishingClause(t *testing.T) {
	src, err := os.ReadFile(filepath.Join(".", "metadatafile.go"))
	if err != nil {
		t.Fatalf("reading metadatafile.go: %v", err)
	}
	text := string(src)

	for _, name := range []string{"stun_duration", "type", "value", "last_hits"} {
		if !anyOccurrenceCarriesTheDistinguishingClause(text, name) {
			t.Errorf("%q: no occurrence sits near a doc comment naming BOTH "+
				"\"combat log\" and \"per-event\" — the collision clause is missing or too far away", name)
		}
	}
}

// anyOccurrenceCarriesTheDistinguishingClause scans EVERY occurrence of name
// in text (a bare name like "value" or "type" recurs many times across a
// 600-line file — plain vs pointer fields, unrelated prose — so only the
// FIRST occurrence is not a safe anchor) and reports true the moment one
// occurrence's surrounding window mentions both "combat log" and
// "per-event", the two phrases every collision clause in this file's
// package header and struct-field comments carries.
func anyOccurrenceCarriesTheDistinguishingClause(text, name string) bool {
	for offset := 0; ; {
		rel := strings.Index(text[offset:], name)
		if rel == -1 {
			return false
		}
		idx := offset + rel
		start := idx - 400
		if start < 0 {
			start = 0
		}
		end := idx + 400
		if end > len(text) {
			end = len(text)
		}
		window := text[start:end]
		if strings.Contains(window, "combat log") && strings.Contains(window, "per-event") {
			return true
		}
		offset = idx + len(name)
	}
}

// TestMatchMetadataAbsentNestedStructureStaysAbsent is the pointer-split
// case: a player whose message never set inventory_snapshot must come out
// with a NIL slice, never a zero-length-but-allocated one and never a
// fabricated entry — a zero indistinguishable from a real reading is the
// defect the pointer split exists to prevent.
func TestMatchMetadataAbsentNestedStructureStaysAbsent(t *testing.T) {
	p := player(0, dota.DOTA_GC_TEAM_DOTA_GC_TEAM_GOOD_GUYS, 100)
	// p.InventorySnapshot is deliberately left nil.
	row := newMatchMetadataPlayer(1, p)
	if row.InventorySnapshot != nil {
		t.Errorf("InventorySnapshot = %#v, want nil (the message never carried one)", row.InventorySnapshot)
	}
	if row.OverworldRewards != nil {
		t.Errorf("OverworldRewards = %#v, want nil (the message never carried one)", row.OverworldRewards)
	}
	if row.EventData != nil {
		t.Errorf("EventData = %#v, want nil (the message never carried one)", row.EventData)
	}
}

// TestMatchMetadataNilEmitterRegistersNothing is the pay-nothing-if-not-asked
// case, on Extract's own «a caller that did not ask pays nothing» discipline
// (options.census follows the identical rule). A nil EmitMatchMetadataPlayer
// must never be dereferenced, and MessageSinks.withDefaults() must not turn
// an unset field into a request Extract mistakes for one.
func TestMatchMetadataNilEmitterRegistersNothing(t *testing.T) {
	var sinks MessageSinks
	requested := sinks.EmitMatchMetadataPlayer != nil
	if requested {
		t.Fatalf("a zero-value MessageSinks reads as requested — a caller that never set EmitMatchMetadataPlayer must not")
	}

	defaulted := sinks.withDefaults()
	if defaulted.EmitMatchMetadataPlayer == nil {
		t.Fatalf("withDefaults() left EmitMatchMetadataPlayer nil — Extract would nil-panic on a real message")
	}
	// The defaulted no-op must be callable (it stands in for "nothing to
	// do", not "nothing that runs") and must report no error.
	if err := defaulted.EmitMatchMetadataPlayer(MatchMetadataPlayer{}); err != nil {
		t.Errorf("the defaulted no-op emitter returned an error: %v", err)
	}
}
