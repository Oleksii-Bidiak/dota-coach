package parse

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

// TestEveryParseFileIsClassified is the falsifiability guard on
// BankedReadFiles / InventoryAndDumpFiles (Task 2, 01.3-10): the union of
// the two maps must equal the set of non-test .go files actually present in
// this directory, with no file in both and none missing. A file added to
// the package without classification fails this until someone says which
// kind it is; a file REMOVED from the package while still named in either
// map also fails, so the classification cannot rot into a list of ghosts.
func TestEveryParseFileIsClassified(t *testing.T) {
	entries, err := os.ReadDir(".")
	if err != nil {
		t.Fatalf("reading .: %v", err)
	}
	present := map[string]bool{}
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		name := entry.Name()
		if !strings.HasSuffix(name, ".go") || strings.HasSuffix(name, "_test.go") {
			continue
		}
		present[name] = true
	}

	for name := range BankedReadFiles {
		if _, ok := InventoryAndDumpFiles[name]; ok {
			t.Errorf("%s is classified in BOTH maps", name)
		}
		if !present[name] {
			t.Errorf("BankedReadFiles names %s, which no longer exists in this package", name)
		}
	}
	for name := range InventoryAndDumpFiles {
		if !present[name] {
			t.Errorf("InventoryAndDumpFiles names %s, which no longer exists in this package", name)
		}
	}
	for name := range present {
		_, banked := BankedReadFiles[name]
		_, dump := InventoryAndDumpFiles[name]
		if !banked && !dump {
			t.Errorf("%s exists in this package but is classified in neither "+
				"map — say whether its combat-log reads (if any) reach a "+
				"banked stream", name)
		}
	}
}

// combatLogReadsContract is the document-level `reads` block this test
// compares the scan against — a narrow mirror of the wider `contract`
// struct in cmd/replay-parser/contract_test.go, kept local because that
// struct lives in package main and this test needs only three fields of it.
type combatLogReadsContract struct {
	Reads struct {
		Comment        []string `json:"$comment"`
		CombatLogTypes []string `json:"combatLogTypes"`
		WireFields     []string `json:"wireFields"`
	} `json:"reads"`
}

func loadCombatLogReadsContract(t *testing.T) combatLogReadsContract {
	t.Helper()
	path := filepath.Join("..", "..", "contract.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("reading %s: %v", path, err)
	}
	var loaded combatLogReadsContract
	if err := json.Unmarshal(raw, &loaded); err != nil {
		t.Fatalf("parsing %s: %v", path, err)
	}
	return loaded
}

// TestContractReadsMatchTheSource is the regeneration gate (Task 2, 01.3-10,
// D-01/D-16): the scan over BankedReadFiles is the SOURCE OF TRUTH, and
// contract.json's `reads` block is a checked-in RECORD of it. On any
// difference this FAILS with the corrected block printed as JSON ready to
// paste — the acknowledgement shape docsFieldAudit.ts's two maps already
// use, never a silent pass and never an unfixable failure.
func TestContractReadsMatchTheSource(t *testing.T) {
	types, fields, unmapped, err := ScanCombatLogReads(".")
	if err != nil {
		t.Fatalf("ScanCombatLogReads: %v", err)
	}
	// Today's known-good state: nothing the scan finds fails to map onto a
	// struct field. A non-empty result here is a NEW selector shape the
	// scan does not yet understand, and it must be visible rather than
	// silently absorbed — see the file header for why this list is not
	// merely dropped.
	if len(unmapped) != 0 {
		t.Errorf("the scan found %d selector(s) it could not map to a "+
			"CMsgDOTACombatLogEntry field: %v — either fix the scan or "+
			"record an acknowledged reason for each", len(unmapped), unmapped)
	}

	contract := loadCombatLogReadsContract(t)
	if !equalStrings(types, contract.Reads.CombatLogTypes) {
		printCorrectedReadsBlock(t, types, fields, contract.Reads.Comment)
		t.Errorf("contract.json reads.combatLogTypes is stale — added: %v, removed: %v",
			difference(types, contract.Reads.CombatLogTypes),
			difference(contract.Reads.CombatLogTypes, types))
	}
	if !equalStrings(fields, contract.Reads.WireFields) {
		printCorrectedReadsBlock(t, types, fields, contract.Reads.Comment)
		t.Errorf("contract.json reads.wireFields is stale — added: %v, removed: %v",
			difference(fields, contract.Reads.WireFields),
			difference(contract.Reads.WireFields, fields))
	}
}

func printCorrectedReadsBlock(t *testing.T, types, fields, comment []string) {
	t.Helper()
	block := combatLogReadsContract{}
	block.Reads.Comment = comment
	block.Reads.CombatLogTypes = types
	block.Reads.WireFields = fields
	encoded, err := json.MarshalIndent(block.Reads, "", "  ")
	if err != nil {
		t.Logf("(could not encode the corrected block: %v)", err)
		return
	}
	t.Logf("corrected reads block:\n%s", encoded)
}

func equalStrings(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// difference returns the elements of a not present in b, sorted — used to
// name what was ADDED (a=new, b=old) and what was REMOVED (a=old, b=new).
func difference(a, b []string) []string {
	inB := map[string]bool{}
	for _, v := range b {
		inB[v] = true
	}
	var out []string
	for _, v := range a {
		if !inB[v] {
			out = append(out, v)
		}
	}
	sort.Strings(out)
	return out
}

// TestReadsAreNotVacuous is TestTheContractIsNotEmpty's own register
// (cmd/replay-parser/contract_test.go): a pin that can go green reading
// almost nothing is not one. 9 is what this parser read before this phase
// started (measured, docs/REPLAY-INVENTORY.md's read-gap table) — the floor
// cannot go below the state the phase set out to improve, so a scan
// returning near-nothing is a broken scan rather than a shrinking parser.
// 20 is the matching floor on the wire-field side (contract_test.go's own
// TestEveryFieldNamesItsQuestion uses 40 for a different, stream-scoped
// count; this one is the union across all banked reads).
func TestReadsAreNotVacuous(t *testing.T) {
	types, fields, _, err := ScanCombatLogReads(".")
	if err != nil {
		t.Fatalf("ScanCombatLogReads: %v", err)
	}
	if len(types) < 9 {
		t.Errorf("the scan found only %d combat-log types read — below the "+
			"9 this parser read before this phase started; the scan is "+
			"broken, not the parser", len(types))
	}
	if len(fields) < 20 {
		t.Errorf("the scan found only %d wire fields read — below the 20 "+
			"floor; the scan is broken, not the parser", len(fields))
	}
}
