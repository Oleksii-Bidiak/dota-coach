package parse

import (
	"fmt"
	"io"
	"reflect"
	"sort"
	"strings"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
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

type classCensus struct {
	entities map[int32]bool
	updates  int
	/** key → the LAST value seen, rendered with its wire type. */
	keys map[string]string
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

	byClass := map[string]*classCensus{}
	parser.OnEntity(func(e *manta.Entity, _ manta.EntityOp) error {
		class := e.GetClassName()
		census, seen := byClass[class]
		if !seen {
			census = &classCensus{
				entities: map[int32]bool{},
				keys:     map[string]string{},
			}
			byClass[class] = census
		}
		census.entities[e.GetIndex()] = true
		census.updates++
		// The first update of a class is always sampled — a class with fewer
		// than `censusSampleEvery` updates would otherwise be counted and never
		// described, which is the silent gap this whole census exists against.
		if census.updates != 1 && census.updates%censusSampleEvery != 0 {
			return nil
		}
		for key, value := range e.Map() {
			census.keys[key] = fmt.Sprintf("%v (%T)", value, value)
		}
		return nil
	})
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

	entries := map[string]int{}
	setCount := map[string]map[string]int{}
	sample := map[string]map[string]string{}

	parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			kind := m.GetType().String()
			entries[kind]++
			if setCount[kind] == nil {
				setCount[kind] = map[string]int{}
				sample[kind] = map[string]string{}
			}
			value := reflect.ValueOf(m).Elem()
			for i := 0; i < value.NumField(); i++ {
				field := value.Type().Field(i)
				if !field.IsExported() || value.Field(i).Kind() != reflect.Ptr {
					continue
				}
				if value.Field(i).IsNil() {
					continue
				}
				name := protoName(field)
				setCount[kind][name]++
				if _, seen := sample[kind][name]; !seen {
					sample[kind][name] = fmt.Sprintf("%v",
						value.Field(i).Elem().Interface())
				}
			}
			return nil
		})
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
