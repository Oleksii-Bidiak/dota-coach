package parse

import (
	"encoding/json"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

/**
 * declared_test.go — the static drift leg's own test (Plan 13, 01.3-13,
 * D-07/D-09).
 *
 * TestDeclaredSetMatchesBaseline is the CI-gated test: it reads the
 * checked-in `testdata/declared-baseline.json`, computes the current
 * derivation via Declared(), applies every recorded acknowledgement as a
 * PERMITTED set difference, and fails on anything left over — or on any
 * acknowledgement that no longer matches (STALE) or carries no reason.
 *
 * The rest of this file is what makes that gate one that has been WATCHED
 * to fail, per this plan's own instruction: every case below runs against
 * an IN-MEMORY baseline, never the checked-in file, so each behaviour is
 * demonstrated rather than assumed.
 */

// declaredDiff is the raw set difference between a baseline and the current
// derivation — before any acknowledgement is applied.
type declaredDiff struct {
	AddedTypes    []string
	RemovedTypes  []string
	AddedFields   []string
	RemovedFields []string
}

func (d declaredDiff) empty() bool {
	return len(d.AddedTypes) == 0 && len(d.RemovedTypes) == 0 &&
		len(d.AddedFields) == 0 && len(d.RemovedFields) == 0
}

// sortedSetDifference returns every element of `a` not present in `b`,
// sorted — a\b in the usual set notation.
func sortedSetDifference(a, b []string) []string {
	inB := map[string]struct{}{}
	for _, v := range b {
		inB[v] = struct{}{}
	}
	out := []string{}
	for _, v := range a {
		if _, found := inB[v]; !found {
			out = append(out, v)
		}
	}
	sort.Strings(out)
	return out
}

func diffDeclaredSet(baselineTypes, baselineFields []string, current DeclaredSet) declaredDiff {
	return declaredDiff{
		AddedTypes:    sortedSetDifference(current.Types, baselineTypes),
		RemovedTypes:  sortedSetDifference(baselineTypes, current.Types),
		AddedFields:   sortedSetDifference(current.Fields, baselineFields),
		RemovedFields: sortedSetDifference(baselineFields, current.Fields),
	}
}

// acknowledgementVerdict is the three-way outcome an acknowledgement must
// resolve to — matching, stale, or reasonless — copied deliberately from
// ABSENT_BY_RECORD's own shape rather than collapsed to a boolean, because a
// caller (TestDeclaredSetMatchesBaseline) must report WHICH failure mode
// fired, not merely that one did.
type acknowledgementVerdict int

const (
	ackMatches acknowledgementVerdict = iota
	ackStale
	ackReasonless
)

func containsString(haystack []string, needle string) bool {
	for _, v := range haystack {
		if v == needle {
			return true
		}
	}
	return false
}

// verifyAcknowledgement checks ONE acknowledgement against the diff it was
// recorded against. Reason is checked first: an acknowledgement with no
// written reason records nothing, regardless of whether its names still
// match.
func verifyAcknowledgement(ack DeclaredAcknowledgement, diff declaredDiff) acknowledgementVerdict {
	if strings.TrimSpace(ack.Reason) == "" {
		return ackReasonless
	}
	for _, name := range ack.AddedTypes {
		if !containsString(diff.AddedTypes, name) {
			return ackStale
		}
	}
	for _, name := range ack.RemovedTypes {
		if !containsString(diff.RemovedTypes, name) {
			return ackStale
		}
	}
	for _, name := range ack.AddedFields {
		if !containsString(diff.AddedFields, name) {
			return ackStale
		}
	}
	for _, name := range ack.RemovedFields {
		if !containsString(diff.RemovedFields, name) {
			return ackStale
		}
	}
	return ackMatches
}

type applyResult struct {
	Remaining  declaredDiff
	Stale      []DeclaredAcknowledgement
	Reasonless []DeclaredAcknowledgement
}

// applyAcknowledgements clears every name a MATCHING acknowledgement covers
// from `diff`, and separately collects every acknowledgement that failed to
// verify (stale or reasonless) so the caller can report them by name.
func applyAcknowledgements(diff declaredDiff, acks []DeclaredAcknowledgement) applyResult {
	coveredAddedTypes := map[string]struct{}{}
	coveredRemovedTypes := map[string]struct{}{}
	coveredAddedFields := map[string]struct{}{}
	coveredRemovedFields := map[string]struct{}{}
	var stale, reasonless []DeclaredAcknowledgement
	for _, ack := range acks {
		switch verifyAcknowledgement(ack, diff) {
		case ackReasonless:
			reasonless = append(reasonless, ack)
		case ackStale:
			stale = append(stale, ack)
		case ackMatches:
			for _, n := range ack.AddedTypes {
				coveredAddedTypes[n] = struct{}{}
			}
			for _, n := range ack.RemovedTypes {
				coveredRemovedTypes[n] = struct{}{}
			}
			for _, n := range ack.AddedFields {
				coveredAddedFields[n] = struct{}{}
			}
			for _, n := range ack.RemovedFields {
				coveredRemovedFields[n] = struct{}{}
			}
		}
	}
	subtract := func(names []string, covered map[string]struct{}) []string {
		out := []string{}
		for _, n := range names {
			if _, found := covered[n]; !found {
				out = append(out, n)
			}
		}
		return out
	}
	return applyResult{
		Remaining: declaredDiff{
			AddedTypes:    subtract(diff.AddedTypes, coveredAddedTypes),
			RemovedTypes:  subtract(diff.RemovedTypes, coveredRemovedTypes),
			AddedFields:   subtract(diff.AddedFields, coveredAddedFields),
			RemovedFields: subtract(diff.RemovedFields, coveredRemovedFields),
		},
		Stale:      stale,
		Reasonless: reasonless,
	}
}

type declaredCheckResult struct {
	Vacuous    bool
	Remaining  declaredDiff
	Stale      []DeclaredAcknowledgement
	Reasonless []DeclaredAcknowledgement
}

func (r declaredCheckResult) ok() bool {
	return !r.Vacuous && r.Remaining.empty() && len(r.Stale) == 0 && len(r.Reasonless) == 0
}

// checkDeclaredBaseline is the whole comparison, in one place so
// TestDeclaredSetMatchesBaseline and every sibling test below run the SAME
// logic against different inputs.
//
// The anti-vacuity guard runs FIRST and independently of the diff: a
// current derivation and a baseline that are both empty produce an empty
// diff (they "match"), which must NOT read as agreement — a derivation that
// silently returns nothing must never pass as agreeing with anything.
func checkDeclaredBaseline(baseline DeclaredBaseline, current DeclaredSet) declaredCheckResult {
	if len(current.Types) == 0 && len(current.Fields) == 0 &&
		len(baseline.Types) == 0 && len(baseline.Fields) == 0 {
		return declaredCheckResult{Vacuous: true}
	}
	diff := diffDeclaredSet(baseline.Types, baseline.Fields, current)
	applied := applyAcknowledgements(diff, baseline.Acknowledgements)
	return declaredCheckResult{
		Remaining:  applied.Remaining,
		Stale:      applied.Stale,
		Reasonless: applied.Reasonless,
	}
}

// declaredBaselinePath resolves testdata/declared-baseline.json relative to
// this package (internal/parse), two levels up under the module root.
func declaredBaselinePath() string {
	return filepath.Join("..", "..", "testdata", "declared-baseline.json")
}

func loadDeclaredBaseline(t *testing.T, path string) DeclaredBaseline {
	t.Helper()
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("reading %s: %v — has the baseline been generated? See TestDeclaredSetMatchesBaseline's own failure message for the command.", path, err)
	}
	var baseline DeclaredBaseline
	if err := json.Unmarshal(raw, &baseline); err != nil {
		t.Fatalf("parsing %s: %v", path, err)
	}
	return baseline
}

// TestDeclaredSetMatchesBaseline is the CI-gated static drift leg (D-07):
// it catches a manta bump before any replay carrying the change exists.
func TestDeclaredSetMatchesBaseline(t *testing.T) {
	path := declaredBaselinePath()
	current := Declared()
	baseline := loadDeclaredBaseline(t, path)
	result := checkDeclaredBaseline(baseline, current)
	if result.Vacuous {
		t.Fatalf("declared set and baseline are both empty at %s — a vacuous comparison cannot be trusted to agree with anything", path)
	}
	if !result.ok() {
		t.Fatalf(
			"the pinned manta's declared set has drifted from %s (manta %s):\n"+
				"  added types:    %v\n"+
				"  removed types:  %v\n"+
				"  added fields:   %v\n"+
				"  removed fields: %v\n"+
				"  stale acknowledgements (no longer match the current diff): %+v\n"+
				"  acknowledgements with no reason: %+v\n"+
				"Record an acknowledgement (mantaVersion, the exact added/removed names, a written reason) "+
				"into the acknowledgements array of %s, then run:\n"+
				"  go run ./cmd/gendeclaredbaseline\n"+
				"to refresh the recorded types/fields (acknowledgements are preserved across a regeneration).",
			path, current.Manta,
			result.Remaining.AddedTypes, result.Remaining.RemovedTypes,
			result.Remaining.AddedFields, result.Remaining.RemovedFields,
			result.Stale, result.Reasonless, path,
		)
	}
}

// --- the siblings: every behaviour above, watched to fail against
// IN-MEMORY baselines, never the checked-in file. ------------------------

func TestDeclaredBaselineDetectsAMissingName(t *testing.T) {
	baseline := DeclaredBaseline{Types: []string{"A"}, Fields: []string{"x"}}
	current := DeclaredSet{Types: []string{"A", "B"}, Fields: []string{"x"}}
	result := checkDeclaredBaseline(baseline, current)
	if result.ok() {
		t.Fatal("expected failure: the derivation carries a type the baseline does not")
	}
	if !containsString(result.Remaining.AddedTypes, "B") {
		t.Errorf("expected added type B to be reported, got %v", result.Remaining.AddedTypes)
	}
}

func TestDeclaredBaselineDetectsAnExtraName(t *testing.T) {
	baseline := DeclaredBaseline{Types: []string{"A", "B"}, Fields: []string{"x"}}
	current := DeclaredSet{Types: []string{"A"}, Fields: []string{"x"}}
	result := checkDeclaredBaseline(baseline, current)
	if result.ok() {
		t.Fatal("expected failure: the baseline carries a type the derivation no longer declares")
	}
	if !containsString(result.Remaining.RemovedTypes, "B") {
		t.Errorf("expected removed type B to be reported, got %v", result.Remaining.RemovedTypes)
	}
}

func TestDeclaredBaselineAcknowledgementCoversExactDifference(t *testing.T) {
	baseline := DeclaredBaseline{
		Types: []string{"A"}, Fields: []string{"x"},
		Acknowledgements: []DeclaredAcknowledgement{
			{MantaVersion: "v1.5.0", AddedTypes: []string{"B"}, Reason: "manta v1.5.0 added a new combat-log type"},
		},
	}
	current := DeclaredSet{Types: []string{"A", "B"}, Fields: []string{"x"}}
	result := checkDeclaredBaseline(baseline, current)
	if !result.ok() {
		t.Fatalf("expected the matching acknowledgement to clear the diff, got %+v", result)
	}
}

func TestDeclaredBaselineAcknowledgementGoesStale(t *testing.T) {
	baseline := DeclaredBaseline{
		Types: []string{"A"}, Fields: []string{"x"},
		Acknowledgements: []DeclaredAcknowledgement{
			{MantaVersion: "v1.5.0", AddedTypes: []string{"B"}, Reason: "manta v1.5.0 added a new combat-log type"},
		},
	}
	// The type the acknowledgement names is no longer part of the diff — the
	// derivation reverted, so this acknowledgement no longer describes
	// reality and must FAIL rather than silently continue to pass.
	current := DeclaredSet{Types: []string{"A"}, Fields: []string{"x"}}
	result := checkDeclaredBaseline(baseline, current)
	if result.ok() {
		t.Fatal("expected the acknowledgement to be reported STALE, not to silently pass")
	}
	if len(result.Stale) != 1 {
		t.Errorf("expected exactly one stale acknowledgement, got %d: %+v", len(result.Stale), result.Stale)
	}
}

func TestDeclaredBaselineAcknowledgementWithNoReasonFails(t *testing.T) {
	baseline := DeclaredBaseline{
		Types: []string{"A"}, Fields: []string{"x"},
		Acknowledgements: []DeclaredAcknowledgement{
			{MantaVersion: "v1.5.0", AddedTypes: []string{"B"}, Reason: "   "},
		},
	}
	current := DeclaredSet{Types: []string{"A", "B"}, Fields: []string{"x"}}
	result := checkDeclaredBaseline(baseline, current)
	if result.ok() {
		t.Fatal("expected an empty-reason acknowledgement to fail — a record with no reason records nothing")
	}
	if len(result.Reasonless) != 1 {
		t.Errorf("expected exactly one reasonless acknowledgement, got %d: %+v", len(result.Reasonless), result.Reasonless)
	}
}

func TestDeclaredBaselineEqualEmptyIsVacuous(t *testing.T) {
	baseline := DeclaredBaseline{}
	current := DeclaredSet{}
	result := checkDeclaredBaseline(baseline, current)
	if result.ok() {
		t.Fatal("expected an empty derivation against an empty baseline to be rejected as vacuous, not to pass as agreement")
	}
	if !result.Vacuous {
		t.Error("expected Vacuous to be true")
	}
}

func TestDeclaredBaselineEqualNonEmptyPasses(t *testing.T) {
	baseline := DeclaredBaseline{Types: []string{"A"}, Fields: []string{"x"}}
	current := DeclaredSet{Types: []string{"A"}, Fields: []string{"x"}}
	result := checkDeclaredBaseline(baseline, current)
	if !result.ok() {
		t.Fatalf("expected an identical non-empty baseline and derivation to pass, got %+v", result)
	}
}
