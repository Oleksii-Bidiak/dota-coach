package parse

import (
	"encoding/json"
	"strings"
	"testing"
)

// A property observed on 3 of 50 samples renders presentOn: 3, ofSamples: 50,
// and no percentage appears anywhere in the wire type — the pair is the
// signature, never a precomputed share.
func TestPropertySignatureFillRateIsAPairNeverAPercentage(t *testing.T) {
	s := newPropertySignature()
	s.observe(int64(1))
	s.observe(int64(1))
	s.observe(int64(1))
	rendered := renderPropertySignature(s, 50, censusKeyUnionAdaptive)
	if rendered.PresentOn != 3 {
		t.Errorf("presentOn = %d, want 3", rendered.PresentOn)
	}
	if rendered.OfSamples != 50 {
		t.Errorf("ofSamples = %d, want 50", rendered.OfSamples)
	}
	encoded, err := json.Marshal(rendered)
	if err != nil {
		t.Fatalf("marshal: %v", err)
	}
	for _, bad := range []string{"percent", "Percent", "fillRate", "\"rate\""} {
		if strings.Contains(string(encoded), bad) {
			t.Errorf("wire JSON contains %q — a bare share reached the artifact: %s", bad, encoded)
		}
	}
}

// A property whose observed values are 1, 2, 1, 3 renders a value set of
// 1=2, 2=1, 3=1 in sortedCounts order, distinctAtLeast absent, and min: 1,
// max: 3.
func TestPropertySignatureRendersASortedValueSetWithRange(t *testing.T) {
	s := newPropertySignature()
	for _, v := range []int64{1, 2, 1, 3} {
		s.observe(v)
	}
	rendered := renderPropertySignature(s, 4, censusKeyUnionAdaptive)
	want := []string{"1=2", "2=1", "3=1"}
	if len(rendered.ValueSet) != len(want) {
		t.Fatalf("valueSet = %v, want %v", rendered.ValueSet, want)
	}
	for i, entry := range want {
		if rendered.ValueSet[i] != entry {
			t.Errorf("valueSet[%d] = %q, want %q", i, rendered.ValueSet[i], entry)
		}
	}
	if rendered.DistinctAtLeast != 0 {
		t.Errorf("distinctAtLeast = %d, want absent (0)", rendered.DistinctAtLeast)
	}
	if rendered.Min == nil || *rendered.Min != 1 {
		t.Errorf("min = %v, want 1", rendered.Min)
	}
	if rendered.Max == nil || *rendered.Max != 3 {
		t.Errorf("max = %v, want 3", rendered.Max)
	}
	if rendered.RangeUnavailable != "" {
		t.Errorf("rangeUnavailable = %q, want empty — every value was numeric", rendered.RangeUnavailable)
	}
}

// A property that overflows censusValueSetCap distinct values renders NO
// value set and distinctAtLeast: <cap>, so a truncated list can never be
// mistaken for a complete one.
func TestPropertySignatureMarksOverflowInsteadOfTruncating(t *testing.T) {
	s := newPropertySignature()
	for i := 0; i < censusValueSetCap+5; i++ {
		s.observe(int64(i))
	}
	rendered := renderPropertySignature(s, censusValueSetCap+5, censusKeyUnionAdaptive)
	if rendered.ValueSet != nil {
		t.Errorf("valueSet = %v, want nil (omitted) when overflowed", rendered.ValueSet)
	}
	if rendered.DistinctAtLeast != censusValueSetCap {
		t.Errorf("distinctAtLeast = %d, want %d", rendered.DistinctAtLeast, censusValueSetCap)
	}
	if rendered.PresentOn != censusValueSetCap+5 {
		t.Errorf("presentOn = %d, want %d — presentOn keeps counting past the cap", rendered.PresentOn, censusValueSetCap+5)
	}
}

// A property whose values are strings renders no min/max and
// rangeUnavailable: "values are not all numeric".
func TestPropertySignatureRefusesRangeOnAllStringValues(t *testing.T) {
	s := newPropertySignature()
	s.observe("Radiant")
	s.observe("Dire")
	rendered := renderPropertySignature(s, 2, censusKeyUnionAdaptive)
	if rendered.Min != nil || rendered.Max != nil {
		t.Errorf("min/max = %v/%v, want both nil", rendered.Min, rendered.Max)
	}
	if rendered.RangeUnavailable != "values are not all numeric" {
		t.Errorf("rangeUnavailable = %q, want the exact refusal reason", rendered.RangeUnavailable)
	}
}

// A property whose values are mostly numeric and once a string renders no
// min/max and the same refusal — one non-numeric value voids the range
// rather than being dropped.
func TestPropertySignatureOneNonNumericValueVoidsTheWholeRange(t *testing.T) {
	s := newPropertySignature()
	s.observe(int64(1))
	s.observe(int64(2))
	s.observe("unexpected")
	s.observe(int64(3))
	rendered := renderPropertySignature(s, 4, censusKeyUnionAdaptive)
	if rendered.Min != nil || rendered.Max != nil {
		t.Errorf("min/max = %v/%v, want both nil — one non-numeric value must void the range", rendered.Min, rendered.Max)
	}
	if rendered.RangeUnavailable != "values are not all numeric" {
		t.Errorf("rangeUnavailable = %q, want the exact refusal reason", rendered.RangeUnavailable)
	}
}

// A boolean-valued property renders its value set (true=…, false=…) and no
// numeric range; a bool is not silently coerced to 0/1.
func TestPropertySignatureBoolIsNotANumber(t *testing.T) {
	s := newPropertySignature()
	s.observe(true)
	s.observe(false)
	s.observe(true)
	rendered := renderPropertySignature(s, 3, censusKeyUnionAdaptive)
	want := []string{"false=1", "true=2"}
	if len(rendered.ValueSet) != len(want) {
		t.Fatalf("valueSet = %v, want %v", rendered.ValueSet, want)
	}
	for i, entry := range want {
		if rendered.ValueSet[i] != entry {
			t.Errorf("valueSet[%d] = %q, want %q", i, rendered.ValueSet[i], entry)
		}
	}
	if rendered.Min != nil || rendered.Max != nil {
		t.Errorf("min/max = %v/%v, want both nil — a bool must never be coerced into a range", rendered.Min, rendered.Max)
	}
	if rendered.RangeUnavailable == "" {
		t.Error("rangeUnavailable is empty — a bool-only property must still refuse a range")
	}
}

// Two runs of the collector over the same sequence of maps produce
// byte-identical rendered output, in both key order and value-set order — a
// census that reorders on every run turns a real diff into noise.
func TestPropertySignatureRenderIsDeterministicAcrossRuns(t *testing.T) {
	updates := []map[string]any{
		{"m_iHealth": int64(500), "m_flMana": float64(120.5)},
		{"m_iHealth": int64(480), "m_flMana": float64(100.0)},
		{"m_iHealth": int64(500), "m_flMana": float64(80.25)},
	}
	run := func() []byte {
		collector := newCensusCollector(censusKeyUnionAdaptive)
		for _, snapshot := range updates {
			snap := snapshot
			collector.observeEntity("CDOTA_Unit_Hero_Pudge", 1, func() map[string]any { return snap })
		}
		census := collector.byClass["CDOTA_Unit_Hero_Pudge"]
		rendered := map[string]censusPropertySignatureJSON{}
		for key, prop := range census.props {
			rendered[key] = renderPropertySignature(prop, census.samples, censusKeyUnionAdaptive)
		}
		encoded, err := json.Marshal(rendered)
		if err != nil {
			t.Fatalf("marshal: %v", err)
		}
		return encoded
	}
	first := run()
	second := run()
	if string(first) != string(second) {
		t.Errorf("two runs over the same sequence produced different bytes:\n%s\n%s", first, second)
	}
}

// observeEntity called with a literal map and no manta entity produces the
// same counters onEntity would, so the core is testable without a replay.
func TestObserveEntityIsTestableWithALiteralMap(t *testing.T) {
	collector := newCensusCollector(censusKeyUnionAdaptive)
	collector.observeEntity("CDOTA_Unit_Hero_Pudge", 7, func() map[string]any {
		return map[string]any{"m_iHealth": int64(600)}
	})
	census, seen := collector.byClass["CDOTA_Unit_Hero_Pudge"]
	if !seen {
		t.Fatal("observeEntity did not create a classCensus entry")
	}
	if !census.entities[7] {
		t.Error("entity index 7 not recorded")
	}
	if census.updates != 1 {
		t.Errorf("updates = %d, want 1", census.updates)
	}
	if census.samples != 1 {
		t.Errorf("samples = %d, want 1 (the first update is always sampled)", census.samples)
	}
	prop, known := census.props["m_iHealth"]
	if !known {
		t.Fatal("m_iHealth was not recorded in props")
	}
	if prop.presentOn != 1 {
		t.Errorf("m_iHealth presentOn = %d, want 1", prop.presentOn)
	}
	if census.keys["m_iHealth"] == "" {
		t.Error("the existing keys map (last value seen) must still be populated")
	}
}
