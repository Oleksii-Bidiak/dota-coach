package parse

import (
	"bytes"
	"encoding/json"
	"errors"
	"reflect"
	"strings"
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
	collector := newCensusCollector(censusKeyUnionAdaptive)
	collector.entries["DOTA_COMBATLOG_DEATH"] = 1
	collector.setCount["DOTA_COMBATLOG_DEATH"] = map[string]int{"value": 1}
	collector.sample["DOTA_COMBATLOG_DEATH"] = map[string]string{"value": "42"}

	doc := BuildCensusDocument(collector, "8916184747.dem.bz2", "bzip2", 6869, "", 0)
	if doc.Source.GameBuild != 6869 {
		t.Errorf("gameBuild = %d, want 6869", doc.Source.GameBuild)
	}
	if doc.Source.Replay != "8916184747.dem.bz2" || doc.Source.Container != "bzip2" {
		t.Errorf("source = %+v, want replay/container carried verbatim", doc.Source)
	}

	zero := BuildCensusDocument(collector, "x.dem", "raw", 0, "", 0)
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
	c := newCensusCollector(censusKeyUnionAdaptive)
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
	doc := BuildCensusDocument(newCensusCollector(censusKeyUnionAdaptive), "x.dem", "raw", 1, "", 0)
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
	collector := newCensusCollector(censusKeyUnionAdaptive)
	doc := BuildCensusDocument(collector, "x.dem", "raw", 100, "", 0)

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

// --- Task 2 (01.3-11, D-03): the sampling-step measurement ------------------

// In sampled mode the collector samples exactly the updates
// updates == 1 || updates%censusSampleEvery == 0 selects — TODAY's rule,
// byte-identical to what observeEntity did before this task.
func TestKeyUnionSampledModeMatchesTodaysRule(t *testing.T) {
	collector := newCensusCollector(censusKeyUnionSampled)
	for i := 1; i <= censusSampleEvery+1; i++ {
		n := i
		collector.observeEntity("CDOTA_Unit_Hero_Pudge", 1, func() map[string]any {
			return map[string]any{"m_iHealth": int64(n)}
		})
	}
	census := collector.byClass["CDOTA_Unit_Hero_Pudge"]
	if census.samples != 2 {
		t.Errorf("samples = %d, want 2 (update 1 and update %d)", census.samples, censusSampleEvery)
	}
	if census.updates != censusSampleEvery+1 {
		t.Errorf("updates = %d, want %d", census.updates, censusSampleEvery+1)
	}
	if census.keysSampled != nil && len(census.keysSampled) != 0 {
		t.Error("sampled mode must not populate the simulated keysSampled union")
	}
}

// In exhaustive mode the collector samples EVERY update AND simulates the
// other two predicates over the same stream, so one run yields three
// counts that are exactly comparable.
func TestKeyUnionExhaustiveModeSamplesEveryUpdateAndSimulatesTheOtherTwo(t *testing.T) {
	collector := newCensusCollector(censusKeyUnionExhaustive)
	for i := 1; i <= censusSampleEvery+1; i++ {
		n := i
		collector.observeEntity("CDOTA_Unit_Hero_Pudge", 1, func() map[string]any {
			return map[string]any{"m_iHealth": int64(n)}
		})
	}
	census := collector.byClass["CDOTA_Unit_Hero_Pudge"]
	if census.samples != censusSampleEvery+1 {
		t.Errorf("samples = %d, want every update sampled (%d)", census.samples, censusSampleEvery+1)
	}
	if len(census.keysSampled) == 0 {
		t.Error("keysSampled was never simulated in exhaustive mode")
	}
	if len(census.keysAdaptive) == 0 {
		t.Error("keysAdaptive was never simulated in exhaustive mode")
	}
	if len(census.keys) == 0 {
		t.Error("keys (the exhaustive union) is empty")
	}
}

// The three unions are nested by construction on any stream: sampled ⊆
// adaptive ⊆ exhaustive — checked here by measurement, not assumed.
func TestKeyUnionsAreNestedByConstruction(t *testing.T) {
	collector := newCensusCollector(censusKeyUnionExhaustive)
	for i := 1; i <= censusSampleEvery*2; i++ {
		n := i
		collector.observeEntity("CDOTA_Unit_Hero_Pudge", 1, func() map[string]any {
			m := map[string]any{"m_iHealth": int64(n)}
			if n == 7 {
				// A key that appears only off the censusSampleEvery grid —
				// the case a purely-sampled union would have missed.
				m["m_iOffGridKey"] = int64(1)
			}
			return m
		})
	}
	if err := collector.verifyKeyUnionNesting(); err != nil {
		t.Fatalf("nesting invariant failed on a stream that should nest: %v", err)
	}
	census := collector.byClass["CDOTA_Unit_Hero_Pudge"]
	if len(census.keysSampled) > len(census.keysAdaptive) {
		t.Error("sampled union is larger than adaptive — not nested")
	}
	if len(census.keysAdaptive) > len(census.keys) {
		t.Error("adaptive union is larger than exhaustive — not nested")
	}
}

// A run where the nesting invariant fails is a bug in the predicates, and
// verifyKeyUnionNesting must say so with a named error rather than silently
// reporting the (broken) counts — proven here by violating it deliberately.
func TestVerifyKeyUnionNestingCatchesAViolation(t *testing.T) {
	collector := newCensusCollector(censusKeyUnionExhaustive)
	collector.observeEntity("CDOTA_Unit_Hero_Pudge", 1, func() map[string]any {
		return map[string]any{"m_iHealth": int64(1)}
	})
	// Deliberately corrupt: a key sampled but never folded into the
	// adaptive union.
	collector.byClass["CDOTA_Unit_Hero_Pudge"].keysSampled["m_bogus"] = true
	err := collector.verifyKeyUnionNesting()
	var nestErr *KeyUnionNotNestedError
	if err == nil || !errors.As(err, &nestErr) {
		t.Fatalf("want a *KeyUnionNotNestedError, got %v", err)
	}
	if nestErr.Class != "CDOTA_Unit_Hero_Pudge" || nestErr.Key != "m_bogus" {
		t.Errorf("error names %s/%s, want CDOTA_Unit_Hero_Pudge/m_bogus", nestErr.Class, nestErr.Key)
	}
}

// The case that matters most: a class whose key set grows once LATE, after
// it has already decayed to the sampled interval, which the adaptive
// predicate must therefore RE-DENSIFY to catch. A test that omits this case
// would pass on a rule that decays and never re-densifies, which is wrong.
func TestAdaptivePredicateRedensifiesOnLateGrowthAfterDecay(t *testing.T) {
	collector := newCensusCollector(censusKeyUnionAdaptive)
	// The new key first appears exactly at the next point the SAMPLED
	// predicate's own grid would sample anyway (update censusSampleEvery) —
	// after the dense phase (updates 1..201) has long since decayed
	// (censusAdaptiveQuietUpdates = 200 quiet samples clears it around
	// update 201), so this key can only be caught if the adaptive predicate
	// re-densifies on it.
	lateKeyFrom := censusSampleEvery
	for i := 1; i <= censusSampleEvery+50; i++ {
		n := i
		collector.observeEntity("CDOTA_Unit_Hero_Pudge", 1, func() map[string]any {
			m := map[string]any{"m_iHealth": int64(n)}
			if n >= lateKeyFrom {
				m["m_iLateKey"] = int64(1)
			}
			return m
		})
	}
	census := collector.byClass["CDOTA_Unit_Hero_Pudge"]
	if _, ok := census.keys["m_iLateKey"]; !ok {
		t.Fatal("the late-arriving key was never observed — the adaptive predicate missed the re-densify case")
	}
	if !census.adaptiveDense {
		t.Error("adaptiveDense should be true again — the late key must have re-densified sampling")
	}
	// A purely-sampled run over the same length would take exactly 2
	// samples (update 1 and update censusSampleEvery); re-densification
	// after the late key must have taken meaningfully more.
	if census.samples <= 2 {
		t.Errorf("samples = %d, want > 2 — re-densification after update %d should have kept sampling dense",
			census.samples, lateKeyFrom)
	}
}

// samplingScopeLabel names the sampling block's scope — "all classes" when
// unnarrowed, or the literal focus substring — so a scoped number can never
// be quoted as a whole-replay one.
func TestSamplingScopeLabelNamesTheNarrowingSubstring(t *testing.T) {
	if got := samplingScopeLabel(""); got != "all classes" {
		t.Errorf("empty scope = %q, want %q", got, "all classes")
	}
	if got := samplingScopeLabel("CDOTA"); got != "CDOTA" {
		t.Errorf("scope = %q, want the substring verbatim", got)
	}
}

// The stderr report names censusSampleEvery, the scope, the elapsed wall
// clock and all three counts, with shares printed through rate() — never a
// bare percentage.
func TestPrintSamplingReportNamesTheKnobScopeElapsedAndCounts(t *testing.T) {
	sampled, adaptive, exhaustive := 10, 15, 20
	sampling := censusSamplingJSON{
		CensusSampleEvery: censusSampleEvery,
		Mode:              "exhaustive",
		KeyUnion: censusKeyUnionCountsJSON{
			Sampled: &sampled, Adaptive: &adaptive, Exhaustive: &exhaustive,
		},
		Scope:          "all classes",
		ElapsedSeconds: 12.5,
		Replay:         "x.dem",
	}
	collector := newCensusCollector(censusKeyUnionExhaustive)
	var buf bytes.Buffer
	printSamplingReport(&buf, sampling, collector)
	out := buf.String()
	for _, want := range []string{
		"censusSampleEvery=500", `scope="all classes"`, "elapsed=12.5s",
		"sampled=10", "adaptive=15", "exhaustive=20", "%",
	} {
		if !strings.Contains(out, want) {
			t.Errorf("stderr report missing %q, got:\n%s", want, out)
		}
	}
}

// ParseCensusKeyUnionMode refuses an unrecognised value with a named error
// rather than silently falling back to the default.
func TestParseCensusKeyUnionModeRefusesAnUnrecognisedValue(t *testing.T) {
	for value, want := range map[string]censusKeyUnionMode{
		"sampled":    censusKeyUnionSampled,
		"adaptive":   censusKeyUnionAdaptive,
		"exhaustive": censusKeyUnionExhaustive,
	} {
		got, err := ParseCensusKeyUnionMode(value)
		if err != nil {
			t.Errorf("%s: unexpected error %v", value, err)
		}
		if got != want {
			t.Errorf("%s: got mode %v, want %v", value, got, want)
		}
	}
	if _, err := ParseCensusKeyUnionMode("bogus"); err == nil {
		t.Error("an unrecognised value must be refused, not silently defaulted")
	}
}

// Task 4 (01.3-11, D-03): an EMPTY focus is eligible unconditionally — the
// zero value every caller except a scoped CensusJSON run gets, and it must
// never accidentally filter anything.
func TestEntityCensusEligibleWithNoFocusAcceptsEveryClass(t *testing.T) {
	c := newCensusCollector(censusKeyUnionAdaptive)
	for _, class := range []string{
		"CDOTA_Unit_Hero_Pudge", "CDOTA_Item_BlinkDagger", "CBodyComponentDCG",
	} {
		if !c.entityCensusEligible(class) {
			t.Errorf("%s: an unset focus must accept every class", class)
		}
	}
}

// A non-empty focus defers to censusMatches — the SAME rule CensusEntities'
// depth section already filters its PRINTED output by, so a scoped
// exhaustive collection and a scoped text dump agree on what "matches"
// means.
func TestEntityCensusEligibleWithFocusDefersToCensusMatches(t *testing.T) {
	c := newCensusCollector(censusKeyUnionAdaptive)
	c.focus = "CDOTA_Unit_Hero_"
	if !c.entityCensusEligible("CDOTA_Unit_Hero_Pudge") {
		t.Error("a hero class must be eligible under the hero-prefix focus")
	}
	if c.entityCensusEligible("CDOTA_Item_BlinkDagger") {
		t.Error("an item class must NOT be eligible under the hero-prefix focus")
	}
	if c.entityCensusEligible("CBodyComponentDCG") {
		t.Error("an engine class must NOT be eligible under the hero-prefix focus")
	}
}

// Task 4 (01.7-04, D-23): the entity census widening's alternate matching
// mode — a "list:" prefix selects EXACT membership in a comma-separated
// set, never a substring/prefix match. Purely ADDITIVE: see
// TestCensusMatchesDefaultBranchUnchangedByListMode below for the pin that
// censusMatches(class, "") still returns exactly the three original
// conditions.
func TestCensusMatchesListModeIsExactMembershipNotSubstring(t *testing.T) {
	list := "list:CDOTA_Unit_Courier,CDOTA_Unit_Roshan"
	if !censusMatches("CDOTA_Unit_Courier", list) {
		t.Error("an exact member of the list must match")
	}
	if !censusMatches("CDOTA_Unit_Roshan", list) {
		t.Error("the second exact member of the list must also match")
	}
	if censusMatches("CDOTA_Unit_CourierExtra", list) {
		t.Error("list mode must be EXACT membership, never a substring/prefix match")
	}
	if censusMatches("CDOTA_Unit_Fountain", list) {
		t.Error("a class outside the list must not match")
	}
}

// The default branch (focus == "") is byte-identical to before this task —
// the three original conditions, verbatim (the acceptance criterion this
// pins: `git diff` must show the default branch unchanged).
func TestCensusMatchesDefaultBranchUnchangedByListMode(t *testing.T) {
	for _, class := range []string{
		"CDOTA_Unit_Hero_Pudge", "CDOTA_PlayerResource", "CDOTAGamerulesProxy",
	} {
		if !censusMatches(class, "") {
			t.Errorf("%s should still be in the default focus", class)
		}
	}
	if censusMatches("CDOTA_Item_BlinkDagger", "") {
		t.Error("default focus should stay narrow")
	}
	// A "list:" value naming a hero must NOT leak into the default branch —
	// the two branches are mutually exclusive on focus == "" vs focus != "".
	if censusMatches("CDOTA_Item_BlinkDagger", "list:CDOTA_Unit_Hero_Pudge") {
		t.Error("list mode must not fall back to the default three conditions")
	}
}

// The skip happens BEFORE observeEntity runs — a focused collector's
// byClass map must never gain an entry for a class the focus refused, which
// is the whole point of scoping an exhaustive pass (Map() is never called
// on a refused class's entities at all).
func TestEntityCensusEligibleGatesObservationWhenFocused(t *testing.T) {
	c := newCensusCollector(censusKeyUnionExhaustive)
	c.focus = "CDOTA_Unit_Hero_"
	observe := func(class string) {
		if !c.entityCensusEligible(class) {
			return
		}
		c.observeEntity(class, 1, func() map[string]any {
			return map[string]any{"m_iHealth": int32(600)}
		})
	}
	observe("CDOTA_Unit_Hero_Pudge")
	observe("CDOTA_Item_BlinkDagger")
	if _, seen := c.byClass["CDOTA_Unit_Hero_Pudge"]; !seen {
		t.Error("the focused class must be observed")
	}
	if _, seen := c.byClass["CDOTA_Item_BlinkDagger"]; seen {
		t.Error("a class the focus refused must never reach observeEntity")
	}
}
