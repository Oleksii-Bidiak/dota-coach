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
func CensusEntities(r io.Reader, w io.Writer, focus string) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}

	// Collection lives in censusCollector so this renderer and the JSON one
	// describe the same replay the same way; see its TSDoc for why sampling,
	// and why the first update of a class is always taken.
	collector := newCensusCollector()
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
	// already been bitten by once.
	collector := newCensusCollector()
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
	if focus != "" {
		return strings.Contains(
			strings.ToLower(class), strings.ToLower(focus))
	}
	return strings.HasPrefix(class, "CDOTA_Unit_Hero_") ||
		class == "CDOTA_PlayerResource" ||
		class == "CDOTAGamerulesProxy"
}

func censusFocusLabel(focus string) string {
	if focus == "" {
		return "hero | CDOTA_PlayerResource | CDOTAGamerulesProxy"
	}
	return focus
}
