package parse

import (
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
