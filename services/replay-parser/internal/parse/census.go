package parse

import (
	"fmt"
	"io"
	"reflect"
	"sort"
	"strings"

	"github.com/dotabuff/manta"
)

/**
 * CensusEntities — what a `.dem` actually carries, as opposed to what we read.
 *
 * `Dump` answers a different question and answers it well: do the five
 * properties the extractor relies on still exist under those names in this
 * build. It filters by needle and stops at the first sighting of each class, so
 * it can only ever confirm what somebody already thought to ask for.
 *
 * Nothing has ever asked the open question. The consequence is measurable: the
 * combat log carries 19 entry types and the parser reads 3, and the two largest
 * unread ones (DAMAGE ~28k/match, the MODIFIER family ~16k) appear in no spec,
 * no backlog line and no inventory — not because they were rejected, but
 * because no list of them existed. This is that list, for the entity half.
 */

/**
 * Sample a class's property map once per this many updates for that class.
 *
 * Not a threshold about the game and it owes no fire rate: it is a cost knob.
 * `OnEntity` fires on every property change of every entity — millions per
 * match — and `e.Map()` allocates the whole map each call. A hero takes ~25k
 * updates, so this yields ~50 samples spread across the match, which is what
 * matters: the union of keys is what we are after, and a first-sighting census
 * would miss most of it. `Dump` shows why — at a hero entity's first update
 * `m_nSelectedHeroID` is still 0.
 */
const censusSampleEvery = 500

/**
 * Bound how many distinct rendered values one property's signature (D-08,
 * Task 1 01.3-11) may hold before the census marks it OVERFLOWED rather than
 * listing it.
 *
 * Not a threshold about the game and it owes no fire rate: it is a COST
 * KNOB, in `censusSampleEvery`'s own register. It bounds the size of the
 * generated artifact rather than judging the game, and it is the reason an
 * overflow is MARKED rather than hidden. 32 buys a small enum or a handful
 * of team/state values surviving whole, while a coordinate or a handle
 * overflows almost immediately — which is itself the useful fact: an
 * overflow marks a property as high-cardinality rather than silently
 * truncating its list into something that looks complete and is not.
 */
const censusValueSetCap = 32

type classCensus struct {
	entities map[int32]bool
	updates  int
	/** key → the LAST value seen, rendered with its wire type. */
	keys map[string]string
	// props and samples are Task 1's addition (D-08, 01.3-11): the per-
	// property statistical signature, and how many times THIS class was
	// actually sampled (as opposed to `updates`, which counts every OnEntity
	// call regardless of whether that update was sampled). `ofSamples` on
	// every property row below is `samples`, never `updates` — the two are
	// different denominators and only one of them is the count of times a
	// property's map was actually read.
	props   map[string]*propertySignature
	samples int

	// Task 2 (01.3-11). keysSampled/keysAdaptive are SIMULATED unions: what
	// the sampled/adaptive predicates would each have unioned, evaluated
	// over the SAME update stream. Populated only when the collector's mode
	// is censusKeyUnionExhaustive (every update is already snapshotted, so
	// simulating the other two predicates costs no extra replay read). In
	// censusKeyUnionSampled/Adaptive mode these stay nil — an UNMEASURED
	// union, never a zero one — and `keys`/`props` above are what that
	// mode's OWN sampling decision governs directly.
	keysSampled  map[string]bool
	keysAdaptive map[string]bool
	// adaptiveQuiet/adaptiveDense are the adaptive predicate's own state,
	// shared by the two contexts it can run in: driving the census
	// directly (mode = censusKeyUnionAdaptive) or SIMULATED for measurement
	// inside an exhaustive pass. Dense while the key set is still growing;
	// after censusAdaptiveQuietUpdates consecutive adaptive samples add
	// nothing new, it decays to censusSampleEvery's own interval — and a
	// later sample that DOES add a key re-densifies it.
	adaptiveQuiet int
	adaptiveDense bool
}

/**
 * censusKeyUnionMode selects which predicate(s) an entity census pass
 * samples under (Task 2, 01.3-11, D-03) — the instrument that measures how
 * much of the declared-vs-observed gap is `censusSampleEvery`'s own cost,
 * never Valve's and never manta's.
 */
type censusKeyUnionMode int

const (
	// censusKeyUnionSampled is TODAY's rule, unchanged: `updates == 1 ||
	// updates%censusSampleEvery == 0`. The default for every caller that
	// predates this task (Task 2's own constructor default is Adaptive, not
	// this one — see newCensusCollector).
	censusKeyUnionSampled censusKeyUnionMode = iota
	// censusKeyUnionAdaptive samples densely while a class's key set is
	// still growing and decays to the sampled interval once it has been
	// quiet for censusAdaptiveQuietUpdates samples. The shipped default.
	censusKeyUnionAdaptive
	// censusKeyUnionExhaustive samples every update. A MEASUREMENT mode,
	// never a routine one: `Map()` on every entity update is millions of
	// allocations per match. Simulates the other two predicates over the
	// SAME pass so all three unions come from one read of the stream.
	censusKeyUnionExhaustive
)

func (m censusKeyUnionMode) String() string {
	switch m {
	case censusKeyUnionSampled:
		return "sampled"
	case censusKeyUnionAdaptive:
		return "adaptive"
	case censusKeyUnionExhaustive:
		return "exhaustive"
	default:
		return "unknown"
	}
}

/**
 * ParseCensusKeyUnionMode is the exported door into the otherwise-
 * unexported censusKeyUnionMode (Task 2, 01.3-11) — cmd/replay-parser's
 * `--census-key-union` flag calls this rather than the CLI layer holding
 * its own copy of the three mode strings. An unrecognised value is REFUSED
 * with a named error rather than silently falling back to the default; a
 * flag that quietly accepts a typo is worse than one that fails loudly.
 */
func ParseCensusKeyUnionMode(value string) (censusKeyUnionMode, error) {
	switch value {
	case "sampled":
		return censusKeyUnionSampled, nil
	case "adaptive":
		return censusKeyUnionAdaptive, nil
	case "exhaustive":
		return censusKeyUnionExhaustive, nil
	default:
		return 0, fmt.Errorf(
			"unrecognised --census-key-union value %q (want sampled, adaptive or exhaustive)",
			value)
	}
}

/**
 * censusAdaptiveQuietUpdates bounds how many consecutive adaptive samples
 * may add NOTHING new before a class decays from dense sampling back to
 * censusSampleEvery's interval.
 *
 * A COST KNOB, in censusSampleEvery's own register — it owes no fire rate
 * and is not a threshold about the game. It trades dense sampling until a
 * class stops surprising us against a bounded worst case (censusSampleEvery
 * itself) when a class never stops growing.
 */
const censusAdaptiveQuietUpdates = 200

// sampledPredicate is TODAY's rule, unchanged and never edited by Task 2:
// the first update of a class is always sampled so a class quieter than the
// sampling interval is described rather than merely counted.
func sampledPredicate(updates int) bool {
	return updates == 1 || updates%censusSampleEvery == 0
}

// adaptiveShouldSample decides whether THIS update should be sampled under
// the adaptive predicate: true while the class is DENSE (still surprising
// us), otherwise the sampled predicate as a floor — a decayed class is
// never silent for longer than censusSampleEvery already allows.
func adaptiveShouldSample(census *classCensus, sampledNow bool) bool {
	if census.adaptiveDense {
		return true
	}
	return sampledNow
}

// adaptiveObserveResult folds one adaptive sample's outcome — whether it
// added a NEW key to the adaptive union — into the dense/quiet state.
// Called ONLY when adaptiveShouldSample said yes for this update.
func adaptiveObserveResult(census *classCensus, grew bool) {
	if grew {
		census.adaptiveQuiet = 0
		census.adaptiveDense = true
		return
	}
	census.adaptiveQuiet++
	if census.adaptiveQuiet >= censusAdaptiveQuietUpdates {
		census.adaptiveDense = false
	}
}

// unionGrew reports whether snap carries any key not already in union, and
// adds every key of snap into union — the adaptive predicate's own growth
// test, real (mode = censusKeyUnionAdaptive) or simulated (mode =
// censusKeyUnionExhaustive).
func unionGrew(union map[string]bool, snap map[string]any) bool {
	grew := false
	for key := range snap {
		if !union[key] {
			grew = true
			union[key] = true
		}
	}
	return grew
}

// mapKeys returns m's keys, unordered — callers that need determinism sort
// afterward (sortedSet/sortedCounts, possession.go).
func mapKeys[K comparable, V any](m map[K]V) []K {
	keys := make([]K, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	return keys
}

/**
 * CensusEntities prints two things, in this order:
 *
 *  1. every entity class in the replay, with how many distinct entities and
 *     how many distinct property keys it carried — the breadth answer;
 *  2. every property key of the classes matching `focus` (or the three the
 *     extractor uses, when `focus` is empty) — the depth answer.
 *
 * It INTERPRETS NOTHING. Keys are printed with the value and the Go type as
 * manta delivered them, and no key is given a meaning here. That rule is not
 * caution for its own sake: this parser has twice read a field as the thing its
 * name suggested and been wrong — `value` on a death entry is not gold (1.1%
 * agreement), and `is_target_hero` is false on a purchase whose target IS the
 * hero. A census that guessed would manufacture exactly that mistake at scale.
 */
func CensusEntities(r io.Reader, w io.Writer, focus string, mode censusKeyUnionMode) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}

	// Collection lives in censusCollector so this renderer and the JSON one
	// describe the same replay the same way; see its TSDoc for why sampling,
	// and why the first update of a class is always taken.
	collector := newCensusCollector(mode)
	byClass := collector.byClass
	parser.OnEntity(collector.onEntity)
	if err := parser.Start(); err != nil {
		return err
	}

	classes := make([]string, 0, len(byClass))
	for class := range byClass {
		classes = append(classes, class)
	}
	sort.Strings(classes)

	fmt.Fprintln(w, "## entity classes in this replay")
	fmt.Fprintln(w, "   (entities = distinct entity indices; keys = distinct")
	fmt.Fprintln(w, "    property names ever seen on that class)")
	fmt.Fprintf(w, "  %-52s %9s %8s %8s\n",
		"class", "entities", "updates", "keys")
	for _, class := range classes {
		census := byClass[class]
		fmt.Fprintf(w, "  %-52s %9d %8d %8d\n",
			class, len(census.entities), census.updates, len(census.keys))
	}

	fmt.Fprintf(w, "\n## every property key, for classes matching %q\n",
		censusFocusLabel(focus))
	for _, class := range classes {
		if !censusMatches(class, focus) {
			continue
		}
		census := byClass[class]
		fmt.Fprintf(w, "\n### %s (%d entities, %d keys)\n",
			class, len(census.entities), len(census.keys))
		keys := make([]string, 0, len(census.keys))
		for key := range census.keys {
			keys = append(keys, key)
		}
		sort.Strings(keys)
		for _, key := range keys {
			fmt.Fprintf(w, "  %s = %s\n", key, census.keys[key])
		}
	}
	return nil
}

/**
 * CensusCombatLog answers the other half of the open question: for each combat
 * log entry TYPE, which fields does the wire actually populate?
 *
 * `DumpCombatLog` counts entries per type — which is how we know the log has 19
 * types and this parser reads 3. It cannot say what an unread type CONTAINS, so
 * "read DAMAGE" is a guess about which of 78 fields carry anything until this
 * runs.
 *
 * `CMsgDOTACombatLogEntry` uses POINTER fields, so "set on the wire" is exactly
 * "not nil" — no protobuf reflection needed and no defaulting to guess around.
 * A field that is set-but-zero counts as SET here, deliberately: a zero someone
 * wrote is a different fact from a field nobody sent, and this parser has been
 * bitten by exactly that distinction (`gold_reason` reads 0 on every death
 * entry because gold travels as its own type).
 *
 * It names no field's MEANING. `value` is the standing warning: it is the item
 * on a purchase, is not gold on a death, and agreeing with a name is not
 * evidence.
 */
func CensusCombatLog(r io.Reader, w io.Writer) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}

	// Same collector as the JSON census — one definition of "set on the wire",
	// which is the distinction (set-but-zero vs never sent) this parser has
	// already been bitten by once. The key-union mode is irrelevant here —
	// this function reads only the combat-log half of the collector — so it
	// passes the shipped default rather than growing a parameter nothing
	// downstream of it would use.
	collector := newCensusCollector(censusKeyUnionAdaptive)
	entries := collector.entries
	setCount := collector.setCount
	sample := collector.sample

	parser.Callbacks.OnCMsgDOTACombatLogEntry(collector.onCombatLogEntry)
	if err := parser.Start(); err != nil {
		return err
	}

	kinds := make([]string, 0, len(entries))
	for kind := range entries {
		kinds = append(kinds, kind)
	}
	sort.Slice(kinds, func(i, j int) bool {
		if entries[kinds[i]] != entries[kinds[j]] {
			return entries[kinds[i]] > entries[kinds[j]]
		}
		return kinds[i] < kinds[j]
	})

	fmt.Fprintln(w, "## combat log: which fields each TYPE populates")
	fmt.Fprintln(w, "   set = entries of that type carrying the field at all;")
	fmt.Fprintln(w, "   a field set on SOME entries is the interesting case.")
	for _, kind := range kinds {
		fmt.Fprintf(w, "\n### %s — %d entries\n", kind, entries[kind])
		fields := make([]string, 0, len(setCount[kind]))
		for name := range setCount[kind] {
			fields = append(fields, name)
		}
		sort.Slice(fields, func(i, j int) bool {
			a, b := setCount[kind][fields[i]], setCount[kind][fields[j]]
			if a != b {
				return a > b
			}
			return fields[i] < fields[j]
		})
		for _, name := range fields {
			fmt.Fprintf(w, "  %-28s set on %6d/%-6d  e.g. %s\n",
				name, setCount[kind][name], entries[kind], sample[kind][name])
		}
	}
	return nil
}

/** The WIRE name from the protobuf tag (`stun_duration`), not the Go one. */
func protoName(field reflect.StructField) string {
	for _, part := range strings.Split(field.Tag.Get("protobuf"), ",") {
		if name, found := strings.CutPrefix(part, "name="); found {
			return name
		}
	}
	return field.Name
}

/** The three the extractor already depends on, when the caller names none. */
func censusMatches(class, focus string) bool {
	if focus == "" {
		return strings.HasPrefix(class, "CDOTA_Unit_Hero_") ||
			class == "CDOTA_PlayerResource" ||
			class == "CDOTAGamerulesProxy"
	}
	// The entity census widening's alternate matching mode (01.7-04, D-23):
	// a "list:" prefix names EXACT class names, comma-separated, never a
	// substring — the mechanism a tier whose membership cannot be expressed
	// as one contiguous substring needs (e.g. "every CDOTA_Unit_ class this
	// artifact already names", which a plain "CDOTA_Unit_" substring would
	// also match against an unbounded future hero roster). Purely
	// ADDITIVE: the focus == "" branch above is untouched (see
	// census_test.go), and no EXISTING caller ever passes a value
	// beginning with "list:", so every other focus stays the plain
	// substring match below.
	if rest, ok := strings.CutPrefix(focus, "list:"); ok {
		return censusMatchesList(class, rest)
	}
	return strings.Contains(
		strings.ToLower(class), strings.ToLower(focus))
}

// censusMatchesList is censusMatches's "list:" branch, split out so it is
// testable on its own terms: EXACT membership in a comma-separated set,
// case-sensitive (class names are not user-typed here — they come from a
// prior census run's own output), never a prefix or substring match.
func censusMatchesList(class, csv string) bool {
	for _, name := range strings.Split(csv, ",") {
		if class == name {
			return true
		}
	}
	return false
}

func censusFocusLabel(focus string) string {
	if focus == "" {
		return "hero | CDOTA_PlayerResource | CDOTAGamerulesProxy"
	}
	return focus
}
