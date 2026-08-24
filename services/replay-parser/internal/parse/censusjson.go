package parse

import (
	"encoding/json"
	"fmt"
	"io"
	"reflect"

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
}

func newCensusCollector() *censusCollector {
	return &censusCollector{
		byClass:  map[string]*classCensus{},
		entries:  map[string]int{},
		setCount: map[string]map[string]int{},
		sample:   map[string]map[string]string{},
	}
}

/**
 * onEntity is a manta-facing SHIM (Task 1, 01.3-11) — the counting logic
 * lives in observeEntity below, which is reachable from a test with a
 * literal map and no manta entity anywhere. `e.Map` is passed as a METHOD
 * VALUE, not its result: the map is allocated only when observeEntity's own
 * sampling decision says this update is actually sampled.
 */
func (c *censusCollector) onEntity(e *manta.Entity, _ manta.EntityOp) error {
	c.observeEntity(e.GetClassName(), e.GetIndex(), e.Map)
	return nil
}

/**
 * observeEntity is the testable core onEntity shims to (Task 1, 01.3-11). It
 * holds every counter this plan touches: the entity set, the update count,
 * the sampling decision, the key union (`census.keys`, last value seen per
 * key), `census.samples` (how many times the map was actually sampled —
 * the `ofSamples` denominator every property row's signature carries, never
 * `updates`), and one `props[key].observe(value)` per key of the snapshot.
 *
 * Sampling rather than reading every update is a cost knob, not a
 * judgement — see censusSampleEvery. The union of keys is what a census is
 * after, and the first update of a class is always sampled so a class
 * quieter than the sampling interval is described rather than merely
 * counted.
 */
func (c *censusCollector) observeEntity(
	class string, index int32, snapshot func() map[string]any,
) {
	census, seen := c.byClass[class]
	if !seen {
		census = &classCensus{
			entities: map[int32]bool{},
			keys:     map[string]string{},
			props:    map[string]*propertySignature{},
		}
		c.byClass[class] = census
	}
	census.entities[index] = true
	census.updates++
	if census.updates != 1 && census.updates%censusSampleEvery != 0 {
		return
	}
	census.samples++
	for key, value := range snapshot() {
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
	PresentOn        int      `json:"presentOn"`
	OfSamples        int      `json:"ofSamples"`
	Sample           string   `json:"sample"`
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
 */
func BuildCensusDocument(
	collector *censusCollector, replay, container string, gameBuild uint32,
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

	for class, census := range collector.byClass {
		document.Entities[class] = censusClassJSON{
			Entities: len(census.entities),
			Updates:  census.updates,
			Keys:     census.keys,
		}
	}

	document.Declared = censusDeclaredJSON{
		Manta:  MantaVersion(),
		Types:  DeclaredCombatLogTypes(),
		Fields: DeclaredCombatLogFields(),
	}

	return document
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
 */
func CensusJSON(r io.Reader, w io.Writer, replay, container string) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}

	collector := newCensusCollector()
	parser.OnEntity(collector.onEntity)
	parser.Callbacks.OnCMsgDOTACombatLogEntry(collector.onCombatLogEntry)
	if err := parser.Start(); err != nil {
		return err
	}

	// Read AFTER Start() returns — manta fills p.GameBuild from
	// CSVCMsg_ServerInfo DURING the pass (class.go:48-63); reading it earlier
	// yields 0 on every replay.
	document := BuildCensusDocument(collector, replay, container, parser.GameBuild)
	return WriteCensusDocument(w, document)
}
