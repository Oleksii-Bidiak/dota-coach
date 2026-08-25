package parse

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"reflect"
	"time"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
)

/**
 * censusCollector is what ONE pass over a replay saw, shared by all three
 * census entry points so they cannot disagree with each other.
 *
 * The two text renderers and the JSON one answer the same question in
 * different formats. Collecting twice would be two implementations of one
 * census — the drift `contract.json` exists to stop — and a census that
 * contradicts itself is worse than no census, because both halves look
 * authoritative.
 */
type censusCollector struct {
	byClass map[string]*classCensus
	/** combat log entry type → how many entries of that type. */
	entries map[string]int
	/** entry type → field → how many entries of that type SET the field. */
	setCount map[string]map[string]int
	/** entry type → field → the first value seen, rendered. */
	sample map[string]map[string]string
	// mode is Task 2's addition (01.3-11, D-03): which of the three
	// predicates observeEntity samples entities under. Set once at
	// construction; censusKeyUnionAdaptive is the shipped default every
	// existing caller passes.
	mode censusKeyUnionMode
	// focus is Task 4's addition (01.3-11, D-03) — an OPTIONAL class-name
	// filter, unset ("") for every EXISTING caller and therefore a
	// zero-cost, behavior-preserving field: `newCensusCollector`'s
	// signature and every one of its existing call sites (including every
	// test) are UNCHANGED. Set directly on the struct by `CensusJSON`
	// alone, which is the one caller that can be asked to scope an
	// EXHAUSTIVE pass — CensusJSON's own doc comment states the fallback
	// this field exists to implement: "if the exhaustive pass on one
	// replay does not finish inside a wall clock the operator is willing
	// to spend, re-run it scoped ... to the CDOTA-prefixed classes". Uses
	// `censusMatches`'s own matching rule (census.go) — the same one
	// `CensusEntities`'s depth section already filters by — so a scoped
	// exhaustive run and a scoped text dump agree on what "matches" means.
	focus string
}

func newCensusCollector(mode censusKeyUnionMode) *censusCollector {
	return &censusCollector{
		byClass:  map[string]*classCensus{},
		entries:  map[string]int{},
		setCount: map[string]map[string]int{},
		sample:   map[string]map[string]string{},
		mode:     mode,
	}
}

/**
 * entityCensusEligible reports whether `class` should be observed under
 * this collector's own focus filter (Task 4, 01.3-11, D-03) — split out of
 * `onEntity` so the skip decision is testable without a `*manta.Entity`,
 * the same reasoning `observeEntity`'s own extraction (Task 1) already
 * follows. `c.focus == ""` (every caller except a scoped `CensusJSON` run)
 * is eligible unconditionally — an unset focus must never accidentally
 * filter anything.
 */
func (c *censusCollector) entityCensusEligible(class string) bool {
	return c.focus == "" || censusMatches(class, c.focus)
}

/**
 * onEntity is a manta-facing SHIM (Task 1, 01.3-11) — the counting logic
 * lives in observeEntity below, which is reachable from a test with a
 * literal map and no manta entity anywhere. `e.Map` is passed as a METHOD
 * VALUE, not its result: the map is allocated only when observeEntity's own
 * sampling decision says this update is actually sampled.
 *
 * Task 4 (01.3-11, D-03): a non-empty `c.focus` skips every class
 * `entityCensusEligible` refuses, BEFORE `observeEntity` runs — the one
 * place an exhaustive pass's own cost (`Map()` on every update of every
 * entity) can be bounded to the classes an operator actually asked about.
 * `c.focus` is "" for every caller except a `CensusJSON` run explicitly
 * given one, so this check is a no-op everywhere else.
 */
func (c *censusCollector) onEntity(e *manta.Entity, _ manta.EntityOp) error {
	class := e.GetClassName()
	if !c.entityCensusEligible(class) {
		return nil
	}
	c.observeEntity(class, e.GetIndex(), e.Map)
	return nil
}

/**
 * observeEntity is the testable core onEntity shims to (Task 1/2, 01.3-11).
 * It holds every counter this plan touches: the entity set, the update
 * count, the sampling decision (one of three predicates, keyed by
 * `c.mode`), the key union (`census.keys`, last value seen per key),
 * `census.samples` (how many times the map was actually sampled — the
 * `ofSamples` denominator every property row's signature carries, never
 * `updates`), and one `props[key].observe(value)` per key of each sampled
 * snapshot.
 *
 * The three predicates are evaluated against the SAME `census.updates`
 * counter so the three unions they produce are comparable by construction
 * (D-03):
 *
 *   - censusKeyUnionSampled: TODAY's rule, unchanged — the collector's OWN
 *     `keys`/`props` are gated on it directly, and no simulation runs.
 *   - censusKeyUnionAdaptive: the shipped default — dense while the class
 *     keeps surprising us, decaying to the sampled interval once quiet.
 *     Also gates `keys`/`props` directly; `keysSampled`/`keysAdaptive` stay
 *     nil (unmeasured, not zero).
 *   - censusKeyUnionExhaustive: `keys`/`props` are fed on EVERY update (a
 *     MEASUREMENT mode, not a routine one), and the other two predicates
 *     are SIMULATED over the same stream into `keysSampled`/`keysAdaptive`
 *     — one pass yields three exactly comparable counts.
 */
func (c *censusCollector) observeEntity(
	class string, index int32, snapshot func() map[string]any,
) {
	census, seen := c.byClass[class]
	if !seen {
		census = &classCensus{
			entities:     map[int32]bool{},
			keys:         map[string]string{},
			props:        map[string]*propertySignature{},
			keysSampled:  map[string]bool{},
			keysAdaptive: map[string]bool{},
		}
		c.byClass[class] = census
	}
	census.entities[index] = true
	census.updates++
	sampledNow := sampledPredicate(census.updates)

	switch c.mode {
	case censusKeyUnionSampled:
		if !sampledNow {
			return
		}
		census.samples++
		observeSnapshotInto(census, snapshot())

	case censusKeyUnionAdaptive:
		if !adaptiveShouldSample(census, sampledNow) {
			return
		}
		census.samples++
		snap := snapshot()
		grew := unionGrew(census.keysAdaptive, snap)
		observeSnapshotInto(census, snap)
		adaptiveObserveResult(census, grew)

	case censusKeyUnionExhaustive:
		census.samples++
		snap := snapshot()
		observeSnapshotInto(census, snap)
		if sampledNow {
			for key := range snap {
				census.keysSampled[key] = true
			}
		}
		if adaptiveShouldSample(census, sampledNow) {
			grew := unionGrew(census.keysAdaptive, snap)
			adaptiveObserveResult(census, grew)
		}
	}
}

// observeSnapshotInto folds one sampled snapshot into the class's key union
// (last value seen), its per-property signature, and the sample count. The
// LAST-value-seen semantics of `keys` are unchanged from before Task 1/2.
func observeSnapshotInto(census *classCensus, snap map[string]any) {
	for key, value := range snap {
		census.keys[key] = fmt.Sprintf("%v (%T)", value, value)
		prop, known := census.props[key]
		if !known {
			prop = newPropertySignature()
			census.props[key] = prop
		}
		prop.observe(value)
	}
}

/**
 * KeyUnionNotNestedError is returned by verifyKeyUnionNesting (Task 2,
 * 01.3-11) when a run's own three simulated unions violate `sampled ⊆
 * adaptive ⊆ exhaustive`. This is a BUG in the predicates, not a fact about
 * the replay — a measurement whose two halves are not nested is measuring
 * its own predicates, and must not be reported as a finding about the game.
 */
type KeyUnionNotNestedError struct {
	Class string
	Key   string
	// Leg names which nesting failed: "sampled-in-adaptive" or
	// "adaptive-in-exhaustive".
	Leg string
}

func (e *KeyUnionNotNestedError) Error() string {
	return fmt.Sprintf(
		"key union not nested: class %s key %s failed %s — the predicates disagree with each other",
		e.Class, e.Key, e.Leg)
}

// verifyKeyUnionNesting checks sampled ⊆ adaptive ⊆ exhaustive per class,
// and is a no-op outside censusKeyUnionExhaustive mode — the other two
// modes never populate keysSampled/keysAdaptive, so there is nothing to
// check. Deterministic class/key iteration order via units.go's sortedKeys
// so a failure names the SAME offender on every run over the same replay.
func (c *censusCollector) verifyKeyUnionNesting() error {
	if c.mode != censusKeyUnionExhaustive {
		return nil
	}
	for _, class := range sortedKeys(c.byClass) {
		census := c.byClass[class]
		for _, key := range sortedKeys(census.keysSampled) {
			if !census.keysAdaptive[key] {
				return &KeyUnionNotNestedError{Class: class, Key: key, Leg: "sampled-in-adaptive"}
			}
		}
		for _, key := range sortedKeys(census.keysAdaptive) {
			if _, ok := census.keys[key]; !ok {
				return &KeyUnionNotNestedError{Class: class, Key: key, Leg: "adaptive-in-exhaustive"}
			}
		}
	}
	return nil
}

/**
 * onCombatLogEntry records which fields the wire populates per entry type.
 *
 * `CMsgDOTACombatLogEntry` uses POINTER fields, so "set on the wire" is exactly
 * "not nil" — with exactly ONE exception, `AssistPlayers []int32`
 * (`assist_players`), the single repeated field among the message's 82
 * tagged fields (Task 2, 01.3-10). A pointer-only loop is structurally blind
 * to it — not because Valve never sends it, but because our own reflection
 * never looked, which is why it sat in D-17's never-observed list for a
 * reason that was ours rather than Valve's. A non-nil, non-empty slice
 * counts as SET on the same terms a non-nil pointer would; nil or empty does
 * not. No other field in this struct has a non-pointer, non-scalar shape,
 * so this is the one and only extra branch this loop needs.
 *
 * A field set to zero counts as SET, deliberately: a zero somebody wrote is
 * a different fact from a field nobody sent, and this parser has been
 * bitten by exactly that distinction.
 */
func (c *censusCollector) onCombatLogEntry(m *dota.CMsgDOTACombatLogEntry) error {
	kind := m.GetType().String()
	c.entries[kind]++
	if c.setCount[kind] == nil {
		c.setCount[kind] = map[string]int{}
		c.sample[kind] = map[string]string{}
	}
	value := reflect.ValueOf(m).Elem()
	for i := 0; i < value.NumField(); i++ {
		field := value.Type().Field(i)
		if !field.IsExported() {
			continue
		}
		fieldValue := value.Field(i)
		switch fieldValue.Kind() {
		case reflect.Ptr:
			if fieldValue.IsNil() {
				continue
			}
			name := protoName(field)
			c.setCount[kind][name]++
			if _, seen := c.sample[kind][name]; !seen {
				c.sample[kind][name] = fmt.Sprintf("%v", fieldValue.Elem().Interface())
			}
		case reflect.Slice:
			// assist_players — see the function comment above.
			if fieldValue.Len() == 0 {
				continue
			}
			name := protoName(field)
			c.setCount[kind][name]++
			if _, seen := c.sample[kind][name]; !seen {
				c.sample[kind][name] = fmt.Sprintf("%v", fieldValue.Interface())
			}
		}
	}
	return nil
}

/** One combat-log field: how many entries of its type carried it, and one value. */
type censusFieldJSON struct {
	SetOn  int    `json:"setOn"`
	Sample string `json:"sample"`
}

/**
 * censusPropertySignatureJSON is one entity property's D-08 statistical
 * signature (Task 1, 01.3-11) — built by renderPropertySignature
 * (censussignature.go) from a propertySignature accumulator.
 *
 * `PresentOn`/`OfSamples` are the fill-rate PAIR; no percentage is ever
 * precomputed into this type (`rate()`, possession.go:721, is what a human
 * renderer calls). `ValueSet` (rendered through sortedCounts, never a bare
 * map) and `DistinctAtLeast` are MUTUALLY EXCLUSIVE — an overflowed
 * property carries the latter and omits the former, so a truncated list can
 * never be mistaken for a complete one. `Min`/`Max` are emitted only when
 * every observed value parsed as numeric; otherwise both are nil and
 * `RangeUnavailable` names the reason.
 *
 * Interprets nothing: a bounded value set is a value set and is never
 * called an enum; a numeric range is a range and is never called a unit —
 * this parser has twice read a field as the thing its name suggested and
 * been wrong (`value` on a death entry is not gold at 1.1% agreement;
 * `is_target_hero` is false on a purchase whose target IS the buying hero).
 */
type censusPropertySignatureJSON struct {
	PresentOn int    `json:"presentOn"`
	OfSamples int    `json:"ofSamples"`
	Sample    string `json:"sample"`
	/**
	 * SignatureMode (Task 2, 01.3-11) names which predicate produced
	 * `PresentOn`/`OfSamples` on THIS row — "sampled", "adaptive" or
	 * "exhaustive". A fill rate over 50 samples and one over 25,000 are
	 * different quantities wearing one name: a drift comparison across a
	 * mode change is VOID, and a consumer must refuse to compare two rows
	 * whose SignatureMode differs rather than silently diffing them.
	 */
	SignatureMode    string   `json:"signatureMode"`
	ValueSet         []string `json:"valueSet,omitempty"`
	DistinctAtLeast  int      `json:"distinctAtLeast,omitempty"`
	Min              *float64 `json:"min,omitempty"`
	Max              *float64 `json:"max,omitempty"`
	RangeUnavailable string   `json:"rangeUnavailable,omitempty"`
}

/** One combat-log entry type and every field the wire populated on it. */
type censusLogTypeJSON struct {
	Entries int                        `json:"entries"`
	Fields  map[string]censusFieldJSON `json:"fields"`
}

/** One entity class and every property key ever sampled on it. */
type censusClassJSON struct {
	Entities int `json:"entities"`
	Updates  int `json:"updates"`
	/** property name → the last value seen, rendered with its wire type. */
	Keys map[string]string `json:"keys"`
	/**
	 * Properties is Task 1/2's addition (D-08, 01.3-11): every sampled
	 * property's statistical signature, keyed by property name. Populated
	 * from `census.props`, which accumulates under WHICHEVER predicate
	 * `census.samples` (the `ofSamples` denominator) also counts —
	 * `SignatureMode` on each entry names which one.
	 */
	Properties map[string]censusPropertySignatureJSON `json:"properties"`
	/**
	 * KeysSampled/KeysAdaptive (Task 2, 01.3-11) are the SIMULATED per-class
	 * key-NAME unions, sorted — populated ONLY when this document's
	 * `sampling.mode` is "exhaustive" (every update was already
	 * snapshotted, so simulating the other two predicates costs no extra
	 * replay read). Omitted (nil) in the other two modes: an UNMEASURED
	 * union, never an empty one. In "exhaustive" mode `Keys`'s own key set
	 * IS the exhaustive union for this class, so no third list is needed.
	 */
	KeysSampled  []string `json:"keysSampled,omitempty"`
	KeysAdaptive []string `json:"keysAdaptive,omitempty"`
}

/**
 * censusDeclaredJSON is the `declared` column of the census (Task 2, 01.3-10,
 * D-01) — a property of the PINNED LIBRARY, never of the replay, which is
 * why it is recomputed on every run and never merged the way `observed`
 * data is (apps/api/src/corpus/inventoryMerge.ts).
 */
type censusDeclaredJSON struct {
	/** The vendored manta version this section was reflected out of. */
	Manta string `json:"manta"`
	/** Every DOTA_COMBATLOG_* name the pinned manta declares (today: 45). */
	Types []string `json:"types"`
	/** Every wire name of CMsgDOTACombatLogEntry's tagged fields (today: 82). */
	Fields []string `json:"fields"`
}

/**
 * CensusDocument is the whole artifact. Generated; never hand-edited.
 *
 * Exported (Task 1, 01.3-10, D-10): both census entry points — the standalone
 * `--census-json` dump and the folded `--census-out` pass inside `Extract` —
 * build and return the SAME value through `BuildCensusDocument`, so the two
 * cannot describe one replay two ways. Its docstring keeps every paragraph the
 * unexported `censusDocumentJSON` it replaces had; only the name changed.
 */
type CensusDocument struct {
	Comment   []string                     `json:"$comment"`
	Source    censusSourceJSON             `json:"source"`
	Declared  censusDeclaredJSON           `json:"declared"`
	CombatLog map[string]censusLogTypeJSON `json:"combatLog"`
	Entities  map[string]censusClassJSON   `json:"entities"`
	// Sampling is Task 2's addition (01.3-11, D-03) — the sampling-step
	// measurement, absent from a document built before this task existed.
	Sampling censusSamplingJSON `json:"sampling"`
	/**
	 * Messages is Task 2's addition (01.3-12, D-04) — layer 3, nil unless
	 * THIS run was asked to include it (see CensusJSON's includeMessages
	 * parameter). Registering 282 message callbacks costs an unmarshal-plus-
	 * reflect on every net message in the replay, which nothing on the
	 * Extract production path may pay for data this phase banks nothing
	 * from — see cmd/replay-parser/main.go's --census-messages flag, the
	 * one opt-in door.
	 */
	Messages *censusMessagesJSON `json:"messages,omitempty"`
}

/**
 * censusKeyUnionCountsJSON carries the three TOTAL (deduplicated property
 * NAME, summed across every class this run touched) key-union counts.
 * Task 2, 01.3-11, D-03: a pointer field is nil — never 0 — for a union
 * this run's mode did not measure, so a caller can never read an
 * unmeasured union as a zero one.
 */
type censusKeyUnionCountsJSON struct {
	Sampled    *int `json:"sampled"`
	Adaptive   *int `json:"adaptive"`
	Exhaustive *int `json:"exhaustive"`
}

/**
 * censusSamplingJSON is Task 2's sampling-step measurement (01.3-11, D-03):
 * how much of the declared-vs-observed gap for entity properties was
 * `censusSampleEvery`'s own cost knob, answered with a number rather than
 * deferred to taste. `Scope` is the focus substring this run was narrowed
 * to, or the literal "all classes" — so a scoped number can never be quoted
 * as a whole-replay one.
 */
type censusSamplingJSON struct {
	CensusSampleEvery int                      `json:"censusSampleEvery"`
	Mode              string                   `json:"mode"`
	KeyUnion          censusKeyUnionCountsJSON `json:"keyUnion"`
	Scope             string                   `json:"scope"`
	ElapsedSeconds    float64                  `json:"elapsedSeconds"`
	Replay            string                   `json:"replay"`
}

/** Which replay produced this, so a stale artifact is visible rather than silent. */
type censusSourceJSON struct {
	Replay    string `json:"replay"`
	Container string `json:"container"`
	/**
	 * GameBuild (Task 1, 01.3-10, D-02). manta fills `p.GameBuild` from
	 * `CSVCMsg_ServerInfo` DURING the pass (`class.go:48-63`), so this is read
	 * only AFTER `parser.Start()` returns — reading it earlier yields 0 on
	 * every replay. A 0 is written as 0, never defaulted or guessed: the
	 * accumulating inventory (Plan 10,
	 * `apps/api/src/corpus/inventoryMerge.ts`) refuses to merge a zero-keyed
	 * observation by design, because a wrong key is worse than a missing one.
	 */
	GameBuild uint32 `json:"gameBuild"`
}

/**
 * BuildCensusDocument folds `collector`'s two maps into the typed document —
 * the body `CensusJSON` used to run inline, now shared with `Extract`'s
 * folded pass (Task 1, 01.3-10, D-10) so the two entry points cannot describe
 * one replay two ways. `gameBuild` must be read from `parser.GameBuild` AFTER
 * `parser.Start()` has returned; see `censusSourceJSON.GameBuild`.
 *
 * `scope` and `elapsedSeconds` are Task 2's addition (01.3-11, D-03) — the
 * focus this run was narrowed to (or "all classes") and the wall clock of
 * this ONE pass, both folded into the `sampling` block below.
 */
func BuildCensusDocument(
	collector *censusCollector, replay, container string, gameBuild uint32,
	scope string, elapsedSeconds float64,
) CensusDocument {
	document := CensusDocument{
		Comment: []string{
			"GENERATED by `replay-parser <file> --census-json` or by the folded",
			"`--census-out` pass inside `Extract`. Never hand-edited. Both entry",
			"points build this same document through BuildCensusDocument, so they",
			"cannot describe one replay two ways.",
			"",
			"This is the inventory of what ONE replay carries on the wire. The rule",
			"it exists to enforce: a field that is not in this file does not exist,",
			"and the honest answer to `is there a field for X` is `not in the dump`.",
			"",
			"Nothing here is given a MEANING. `setOn` counts entries of that type",
			"carrying the field at all; a field set on SOME entries is the",
			"interesting case. `sample` is the first value seen, not a definition.",
			"",
			"Entity keys are sampled, not exhaustive per update (see",
			"censusSampleEvery) — the union of key NAMES is the point, and a class",
			"is always sampled on its first update so quiet classes are described.",
			"",
			"`source.gameBuild` keys the accumulated inventory this document feeds",
			"(docs/generated/replay-inventory-combatlog.json); 0 means the build",
			"could not be determined and is written as 0 rather than guessed.",
			"",
			"`declared` is a property of the pinned LIBRARY, not of this replay —",
			"it is recomputed on every run and never merged the way `observed`",
			"data is.",
		},
		Source: censusSourceJSON{
			Replay:    replay,
			Container: container,
			GameBuild: gameBuild,
		},
		CombatLog: map[string]censusLogTypeJSON{},
		Entities:  map[string]censusClassJSON{},
	}

	for kind, count := range collector.entries {
		fields := map[string]censusFieldJSON{}
		for name, setOn := range collector.setCount[kind] {
			fields[name] = censusFieldJSON{
				SetOn:  setOn,
				Sample: collector.sample[kind][name],
			}
		}
		document.CombatLog[kind] = censusLogTypeJSON{
			Entries: count,
			Fields:  fields,
		}
	}

	// Task 2 (01.3-11, D-03): the total (deduplicated NAME, across every
	// class) key-union counts — nil for a union this run's mode did not
	// measure, per censusKeyUnionCountsJSON's own doc comment.
	sampledNames := map[string]struct{}{}
	adaptiveNames := map[string]struct{}{}
	exhaustiveNames := map[string]struct{}{}

	for class, census := range collector.byClass {
		entry := censusClassJSON{
			Entities:   len(census.entities),
			Updates:    census.updates,
			Keys:       census.keys,
			Properties: map[string]censusPropertySignatureJSON{},
		}
		for key, prop := range census.props {
			entry.Properties[key] = renderPropertySignature(prop, census.samples, collector.mode)
		}
		switch collector.mode {
		case censusKeyUnionSampled:
			for key := range census.keys {
				sampledNames[key] = struct{}{}
			}
		case censusKeyUnionAdaptive:
			for key := range census.keys {
				adaptiveNames[key] = struct{}{}
			}
		case censusKeyUnionExhaustive:
			entry.KeysSampled = sortedKeys(census.keysSampled)
			entry.KeysAdaptive = sortedKeys(census.keysAdaptive)
			for key := range census.keysSampled {
				sampledNames[key] = struct{}{}
			}
			for key := range census.keysAdaptive {
				adaptiveNames[key] = struct{}{}
			}
			for key := range census.keys {
				exhaustiveNames[key] = struct{}{}
			}
		}
		document.Entities[class] = entry
	}

	// declared.go's Declared() is the ONE exported derivation (Plan 13,
	// 01.3-13, D-07/D-09) — this is the single call site that populates the
	// census document's `declared` column, so a repo asking "what does the
	// proto declare" has exactly one answer.
	ds := Declared()
	document.Declared = censusDeclaredJSON{
		Manta:  ds.Manta,
		Types:  ds.Types,
		Fields: ds.Fields,
	}

	document.Sampling = censusSamplingJSON{
		CensusSampleEvery: censusSampleEvery,
		Mode:              collector.mode.String(),
		KeyUnion:          keyUnionCounts(collector.mode, sampledNames, adaptiveNames, exhaustiveNames),
		Scope:             samplingScopeLabel(scope),
		ElapsedSeconds:    elapsedSeconds,
		Replay:            replay,
	}

	return document
}

// samplingScopeLabel names the sampling block's scope — "all classes" when
// this run touched every class in the replay (CensusJSON collects
// unfiltered), or the literal focus substring when the caller narrowed it —
// so a scoped number can never be quoted as a whole-replay one.
func samplingScopeLabel(scope string) string {
	if scope == "" {
		return "all classes"
	}
	return scope
}

// keyUnionCounts turns the three deduplicated-name sets into the nullable
// wire triple — only the set(s) this mode actually measures become
// non-nil pointers; the other(s) stay nil (unmeasured, never zero).
func keyUnionCounts(
	mode censusKeyUnionMode, sampledNames, adaptiveNames, exhaustiveNames map[string]struct{},
) censusKeyUnionCountsJSON {
	counts := censusKeyUnionCountsJSON{}
	switch mode {
	case censusKeyUnionSampled:
		n := len(sampledNames)
		counts.Sampled = &n
	case censusKeyUnionAdaptive:
		n := len(adaptiveNames)
		counts.Adaptive = &n
	case censusKeyUnionExhaustive:
		s, a, e := len(sampledNames), len(adaptiveNames), len(exhaustiveNames)
		counts.Sampled, counts.Adaptive, counts.Exhaustive = &s, &a, &e
	}
	return counts
}

/**
 * WriteCensusDocument encodes the document.
 *
 * Indented and map-keyed: `encoding/json` sorts map keys, so two runs over
 * the same replay produce a byte-identical file and a real change shows up as
 * a readable diff rather than a reordering.
 */
func WriteCensusDocument(w io.Writer, doc CensusDocument) error {
	encoder := json.NewEncoder(w)
	encoder.SetIndent("", "  ")
	return encoder.Encode(doc)
}

/**
 * CensusJSON writes the census as a machine-readable artifact.
 *
 * The text censuses answer a human reading them once. This one answers the
 * question that gets asked every session — "does the replay carry field X?" —
 * and it exists so that question is settled by `grep`, never by recall. A field
 * absent from this file is absent from the replay.
 *
 * It INTERPRETS NOTHING, for the same reason the text censuses do not: this
 * parser has twice read a field as the thing its name suggested and been wrong
 * (`value` on a death entry is not gold — 1.1% agreement on 1,415 aligned
 * events; `is_target_hero` is false on a purchase whose target IS the buying
 * hero). Names, counts and one sample value per field. No meanings.
 *
 * Both halves are collected in ONE pass, which is why the caller passes a
 * single reader: a replay stream cannot be read twice.
 *
 * The same document is now produced from inside `Extract` as well, through
 * `BuildCensusDocument` (Task 1, 01.3-10, D-10) — so a replay walked once
 * answers both questions it was ever asked, and the two entry points cannot
 * describe one replay two ways.
 *
 * `mode` is Task 2's addition (01.3-11, D-03): `censusKeyUnionExhaustive`
 * calls `Map()` on every entity update — millions per match, each
 * allocating — and is a MEASUREMENT mode, never one anything routine runs
 * in. `focus` is Task 4's addition (01.3-11, D-03) implementing the
 * fallback this function's own doc comment used to only describe without
 * wiring: if an exhaustive pass on one replay does not finish inside a
 * wall clock the operator is willing to spend, `focus` narrows COLLECTION
 * itself (not only what a text census PRINTS) to the classes
 * `censusMatches(class, focus)` selects — the CDOTA-prefixed hero classes
 * plus `CDOTA_PlayerResource`/`CDOTAGamerulesProxy` when `focus` is empty,
 * or any substring an operator names. `focus == ""` covers every class in
 * the replay exactly as before (`sampling.scope` is then "all classes");
 * this is the ONE new parameter this task adds to this function's
 * signature, and every other caller of `newCensusCollector` is unaffected
 * (`collector.focus` defaults to "" and nothing else sets it).
 *
 * `includeMessages` is Task 2's addition (01.3-12, D-04) — layer 3, opt-in
 * and OFF by default. When true, the 282 generated message-callback
 * registrations plus the two game-event registrations are wired onto the
 * SAME `parser.Start()` call this function already runs (D-10's "one read
 * of the stream", extended to a third layer); when false, nothing changes
 * from before this parameter existed. `cmd/replay-parser/main.go`'s
 * `--census-messages` flag is the one caller that ever passes true; the
 * folded `--census-out` path (`WithCensus`, positions.go) never does —
 * Extract's production path must not pay unmarshal-plus-reflect on every
 * net message in the replay for data this phase banks nothing from.
 */
func CensusJSON(
	r io.Reader, w io.Writer, replay, container string, mode censusKeyUnionMode,
	focus string, includeMessages bool,
) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}

	collector := newCensusCollector(mode)
	collector.focus = focus
	parser.OnEntity(collector.onEntity)
	parser.Callbacks.OnCMsgDOTACombatLogEntry(collector.onCombatLogEntry)

	var messages *messageCensus
	if includeMessages {
		messages = newMessageCensus(0) // 0 == uncapped, the shipped default
		registerMessageCensus(parser.Callbacks, messages)
	}

	started := time.Now()
	if err := parser.Start(); err != nil {
		return err
	}
	elapsed := time.Since(started).Seconds()

	// Task 2 (01.3-11): a measurement whose two halves are not nested is
	// measuring its own predicates, not the game, and must not be reported.
	if err := collector.verifyKeyUnionNesting(); err != nil {
		return err
	}

	// Read AFTER Start() returns — manta fills p.GameBuild from
	// CSVCMsg_ServerInfo DURING the pass (class.go:48-63); reading it earlier
	// yields 0 on every replay.
	document := BuildCensusDocument(collector, replay, container, parser.GameBuild, focus, elapsed)
	// Task 2 (01.3-12, D-04): attached AFTER BuildCensusDocument returns,
	// never as one of its parameters — BuildCensusDocument is shared with
	// positions.go's folded --census-out path, which must never carry
	// messages (Extract's production path sets includeMessages nowhere).
	if messages != nil {
		built := buildMessagesDocument(messages)
		document.Messages = &built
	}
	printSamplingReport(os.Stderr, document.Sampling, collector)
	return WriteCensusDocument(w, document)
}

/**
 * printSamplingReport is the stderr TEXT half of Task 2's sampling-step
 * measurement (01.3-11, D-03) — the JSON `sampling` block carries the same
 * numbers for a machine; this is for an operator reading the run live.
 * Printed to STDERR, never stdout: stdout carries the JSON and is piped
 * straight into a file by the generator (replaySchemaDump.ts and its
 * successors), so anything printed here must not land in that file.
 *
 * Per-class AND total, so the reader can see which classes drove the
 * total — the "272 hero properties" figure in circulation was never a
 * whole-replay number, and a report that only prints the total would
 * repeat that mistake in a different place. Shares are printed through
 * rate() (possession.go:721) wherever a proportion is stated, never as a
 * bare percentage.
 */
func printSamplingReport(w io.Writer, sampling censusSamplingJSON, collector *censusCollector) {
	fmt.Fprintf(w, "sampling: censusSampleEvery=%d mode=%s scope=%q elapsed=%.1fs replay=%s\n",
		sampling.CensusSampleEvery, sampling.Mode, sampling.Scope,
		sampling.ElapsedSeconds, sampling.Replay)
	fmt.Fprintf(w, "  key union (total, deduplicated names): sampled=%s adaptive=%s exhaustive=%s\n",
		keyUnionCountLabel(sampling.KeyUnion.Sampled),
		keyUnionCountLabel(sampling.KeyUnion.Adaptive),
		keyUnionCountLabel(sampling.KeyUnion.Exhaustive))
	if sampling.KeyUnion.Sampled != nil && sampling.KeyUnion.Exhaustive != nil {
		fmt.Fprintf(w, "  sampled found %s of exhaustive's total\n",
			rate(*sampling.KeyUnion.Sampled, *sampling.KeyUnion.Exhaustive))
	}
	if sampling.KeyUnion.Adaptive != nil && sampling.KeyUnion.Exhaustive != nil {
		fmt.Fprintf(w, "  adaptive found %s of exhaustive's total\n",
			rate(*sampling.KeyUnion.Adaptive, *sampling.KeyUnion.Exhaustive))
	}
	for _, class := range sortedKeys(collector.byClass) {
		census := collector.byClass[class]
		if collector.mode == censusKeyUnionExhaustive {
			fmt.Fprintf(w, "  %-52s exhaustive=%4d sampled-sim=%4d adaptive-sim=%4d\n",
				class, len(census.keys), len(census.keysSampled), len(census.keysAdaptive))
			continue
		}
		fmt.Fprintf(w, "  %-52s %s=%4d\n", class, sampling.Mode, len(census.keys))
	}
}

func keyUnionCountLabel(n *int) string {
	if n == nil {
		return "not measured"
	}
	return fmt.Sprintf("%d", *n)
}
