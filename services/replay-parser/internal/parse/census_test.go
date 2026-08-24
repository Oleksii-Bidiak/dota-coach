package parse

import (
	"bytes"
	"encoding/json"
	"reflect"
	"testing"

	"github.com/dotabuff/manta/dota"
)

// The census prints WIRE names, not Go names, because the wire name is what a
// contract entry and a spec would quote. Pinned against the real generated
// struct rather than a hand-made tag: the point is that this keeps working when
// manta regenerates its protos.
func TestProtoNameReadsTheWireName(t *testing.T) {
	entry := reflect.TypeOf(dota.CMsgDOTACombatLogEntry{})
	for goName, want := range map[string]string{
		"StunDuration":   "stun_duration",
		"InflictorName":  "inflictor_name",
		"IsAttackerHero": "is_attacker_hero",
		"Value":          "value",
	} {
		field, found := entry.FieldByName(goName)
		if !found {
			t.Fatalf("manta no longer has %s — the census needs re-checking", goName)
		}
		if got := protoName(field); got != want {
			t.Errorf("%s: want %q, got %q", goName, want, got)
		}
	}
}

// A field with no protobuf tag falls back to the Go name rather than to an
// empty string — an unnamed column in a census is worse than a wrongly-cased
// one, because it silently collapses several fields into one bucket.
func TestProtoNameFallsBackToTheGoName(t *testing.T) {
	type untagged struct{ Whatever *int }
	field, _ := reflect.TypeOf(untagged{}).FieldByName("Whatever")
	if got := protoName(field); got != "Whatever" {
		t.Errorf("want the Go name back, got %q", got)
	}
}

func TestCensusFocusDefaultsToTheClassesTheExtractorUses(t *testing.T) {
	for _, class := range []string{
		"CDOTA_Unit_Hero_Pudge", "CDOTA_PlayerResource", "CDOTAGamerulesProxy",
	} {
		if !censusMatches(class, "") {
			t.Errorf("%s should be in the default depth dump", class)
		}
	}
	if censusMatches("CDOTA_Item_BlinkDagger", "") {
		t.Error("the default dump should stay narrow — 385 classes is the census, not the dump")
	}
}

// Case-insensitive substring, so an operator does not have to spell
// `CDOTA_DataDire` exactly to find the entity holding the gold breakdown.
func TestCensusFocusIsACaseInsensitiveSubstring(t *testing.T) {
	if !censusMatches("CDOTA_DataDire", "datadire") {
		t.Error("focus should match case-insensitively")
	}
	if !censusMatches("CDOTA_Item_BlinkDagger", "Item") {
		t.Error("focus should match a substring, not the whole name")
	}
	if censusMatches("CDOTA_Unit_Hero_Pudge", "Item") {
		t.Error("focus should not match unrelated classes")
	}
}

// Task 1 (01.3-10, D-10/D-02). BuildCensusDocument is the value both census
// entry points share; this pins that source.gameBuild round-trips through it
// exactly, and that a 0 is written as 0 rather than defaulted — the merge
// (apps/api/src/corpus/inventoryMerge.ts) refuses a zero-keyed observation,
// so a wrong key here would poison every row keyed by it.
func TestBuildCensusDocumentCarriesTheGameBuildVerbatim(t *testing.T) {
	collector := newCensusCollector()
	collector.entries["DOTA_COMBATLOG_DEATH"] = 1
	collector.setCount["DOTA_COMBATLOG_DEATH"] = map[string]int{"value": 1}
	collector.sample["DOTA_COMBATLOG_DEATH"] = map[string]string{"value": "42"}

	doc := BuildCensusDocument(collector, "8916184747.dem.bz2", "bzip2", 6869)
	if doc.Source.GameBuild != 6869 {
		t.Errorf("gameBuild = %d, want 6869", doc.Source.GameBuild)
	}
	if doc.Source.Replay != "8916184747.dem.bz2" || doc.Source.Container != "bzip2" {
		t.Errorf("source = %+v, want replay/container carried verbatim", doc.Source)
	}

	zero := BuildCensusDocument(collector, "x.dem", "raw", 0)
	if zero.Source.GameBuild != 0 {
		t.Errorf("gameBuild = %d, want 0 written as 0, never defaulted", zero.Source.GameBuild)
	}
}

// Task 2 (01.3-10). The collector's one structural blind spot, made
// executable: `AssistPlayers []int32` is the single repeated field among
// CMsgDOTACombatLogEntry's 82 tagged fields, and a pointer-only loop can
// never see it. A non-empty slice must count as SET on the same terms a
// non-nil pointer would; a nil or empty one must not.
func TestOnCombatLogEntryRecordsAssistPlayersWhenNonEmpty(t *testing.T) {
	c := newCensusCollector()
	nonEmpty := &dota.CMsgDOTACombatLogEntry{
		Type:          dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH.Enum(),
		AssistPlayers: []int32{1, 3},
	}
	if err := c.onCombatLogEntry(nonEmpty); err != nil {
		t.Fatalf("onCombatLogEntry: %v", err)
	}
	kind := dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH.String()
	if got := c.setCount[kind]["assist_players"]; got != 1 {
		t.Errorf("setCount[DEATH][assist_players] = %d, want 1 (a non-empty slice must count as SET)", got)
	}
	if sample := c.sample[kind]["assist_players"]; sample == "" {
		t.Errorf("no sample recorded for assist_players")
	}

	empty := &dota.CMsgDOTACombatLogEntry{
		Type:          dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH.Enum(),
		AssistPlayers: []int32{},
	}
	if err := c.onCombatLogEntry(empty); err != nil {
		t.Fatalf("onCombatLogEntry: %v", err)
	}
	if got := c.setCount[kind]["assist_players"]; got != 1 {
		t.Errorf("setCount[DEATH][assist_players] = %d after an EMPTY slice, want unchanged at 1", got)
	}

	nilSlice := &dota.CMsgDOTACombatLogEntry{
		Type: dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH.Enum(),
	}
	if err := c.onCombatLogEntry(nilSlice); err != nil {
		t.Fatalf("onCombatLogEntry: %v", err)
	}
	if got := c.setCount[kind]["assist_players"]; got != 1 {
		t.Errorf("setCount[DEATH][assist_players] = %d after a NIL slice, want unchanged at 1", got)
	}
}

// Task 2 (01.3-10, D-01). BuildCensusDocument's `declared` section is a
// property of the pinned library — reflected, never transcribed — and today
// that is 45 types and 82 fields (the D-01 measured basis).
func TestBuildCensusDocumentDeclaredSectionIsReflected(t *testing.T) {
	doc := BuildCensusDocument(newCensusCollector(), "x.dem", "raw", 1)
	if len(doc.Declared.Types) != 45 {
		t.Errorf("declared.types = %d, want 45", len(doc.Declared.Types))
	}
	if len(doc.Declared.Fields) != 82 {
		t.Errorf("declared.fields = %d, want 82", len(doc.Declared.Fields))
	}
	if doc.Declared.Manta == "" {
		t.Error("declared.manta is empty")
	}
}

// WriteCensusDocument must produce valid, decodable JSON with the fields the
// merge (Task 3, 01.3-10) reads — a smoke test at the Go level, cheaper than
// the built-binary fold-equality proof this task's <verify> already runs.
func TestWriteCensusDocumentProducesValidJSON(t *testing.T) {
	collector := newCensusCollector()
	doc := BuildCensusDocument(collector, "x.dem", "raw", 100)

	var buf bytes.Buffer
	if err := WriteCensusDocument(&buf, doc); err != nil {
		t.Fatalf("WriteCensusDocument: %v", err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(buf.Bytes(), &decoded); err != nil {
		t.Fatalf("decoding the written document: %v", err)
	}
	source, ok := decoded["source"].(map[string]any)
	if !ok {
		t.Fatalf("no source object in the written document: %v", decoded)
	}
	if source["gameBuild"] != float64(100) {
		t.Errorf("written gameBuild = %v, want 100", source["gameBuild"])
	}
}
