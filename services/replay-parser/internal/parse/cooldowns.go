package parse

import (
	"fmt"
	"io"
	"sort"
	"strconv"
	"strings"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
)

// DumpCooldowns prints, for one replay, every CHANGE of the cooldown state of
// every ability and item entity — and interprets none of it.
//
// It exists to answer a question nobody has measured: `m_fCooldown` and
// `m_flCooldownLength` sit on 344 of the 348 `CDOTA_Ability_*`/`CDOTA_Item_*`
// classes in `docs/generated/replay-schema.json`, and their names read exactly
// like the answer to «was it up?». Whether the first is seconds REMAINING, an
// absolute ready-TIME, or seconds ELAPSED since the last use is unread. This
// repo has twice taken a field for the thing its name suggested and been wrong
// (`value` on a death entry is not gold — 1.1% agreement; `is_target_hero` is
// false on a purchase whose target IS the buyer), so the dump deliberately
// stops at «here is what the wire said, tick by tick» and leaves every verdict
// to `apps/api/src/scripts/cooldownRefereeProbe.ts`, which reads it against the
// bars pre-registered in `docs/specs/0080-availability-layer.md` §A.
//
// **One line per CHANGE, never one line per update.** The item and ability
// entities of the probe match take 394,674 updates between them; printing each
// one is millions of lines across a corpus and would make the probe
// unrunnable. The filter is keyed by `identity(e)` — the `(index << 32) |
// serial` pairing `ownership.go` already owns — and NOT by index, because
// Source 2 recycles an index the moment an entity dies. An index-keyed table
// would silently continue a destroyed item's row under its successor, which is
// exactly the misattribution `identity` was written for.
//
// **No name is resolved into an interpretation here.** The class goes out as
// the wire spells it, plus the raw `m_pEntity.m_nameStringTableIndex` integer,
// plus a trailer resolving that integer against every string table the replay
// carries — Valve's own name table, not a table anybody typed. Turning a class
// into a datafeed key by hand is banned (ADR-0015, SPEC-0035) and `items.go`
// already rejects the entity-value route for item naming for the same reason;
// what the join is worth is a MEASUREMENT, and it is taken at the read edge
// against the combat log's own purchase and use keys.
//
// The `tick` column is the PAUSE-ADJUSTED tick (`NetTick` minus
// `m_nTotalPausedTicks`), the same quantity `ItemPurchase` banks, and the
// trailer states the horn so a reader converts it exactly the way
// `goldlost.go` does: `seconds = tick/30 − gameStartTime`. Emitting a
// pre-converted clock is impossible — the horn is not published until it
// sounds, and cooldown state moves before it.
func DumpCooldowns(r io.Reader, w io.Writer, focus string) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}

	// Table names are not discoverable through manta's public API — the
	// registry is unexported and LookupStringByIndex takes a name. Collecting
	// them from the creation messages is what lets the trailer ask every table
	// rather than guess one, the way DumpUnits settled the unit-name question.
	tables := []string{}
	parser.Callbacks.OnCSVCMsg_CreateStringTable(
		func(m *dota.CSVCMsg_CreateStringTable) error {
			tables = append(tables, m.GetName())
			return nil
		})

	dump := newCooldownDump(w, focus)
	var startTime float64
	var pausedTicks int64

	parser.OnEntity(func(e *manta.Entity, _ manta.EntityOp) error {
		if e.GetClassName() == "CDOTAGamerulesProxy" {
			// The same two properties `cacheGameRules` reads, and read here for
			// the same reason: a tick without the horn and the pause accounting
			// is not convertible to match clock, and the probe's post-use bars
			// are stated in match seconds.
			if v, ok := getFloat(e, "m_pGameRules.m_flGameStartTime"); ok {
				startTime = v
			}
			if v, ok := getInt(e, "m_pGameRules.m_nTotalPausedTicks"); ok {
				pausedTicks = v
			}
			return nil
		}
		return dump.observe(e, int64(parser.NetTick)-pausedTicks)
	})

	dump.writeHeader()
	if err := parser.Start(); err != nil {
		return err
	}
	dump.writeTrailer(parser, tables, startTime)
	return nil
}

// cooldownAbsent is what an absent property prints.
//
// It is a token and never a zero, because «the wire said 0» and «the wire said
// nothing» are different answers and the whole probe turns on telling them
// apart: `m_iPlayerOwnerID` is present on 174 of the 348 classes — items carry
// it, abilities do not — so a 0 there would invent an owner for every ability
// in the dump.
const cooldownAbsent = "absent"

// cooldownColumns is the header, in emission order. Column 0 is the tick and
// column 1 is the class, which the probe and the plan's verify both index by
// position.
var cooldownColumns = []string{
	"tick",
	"class",
	"identity",
	"m_fCooldown",
	"m_flCooldownLength",
	"m_iLevel",
	"m_iPlayerOwnerID",
	"m_bFrozenCooldown",
	"m_bInIndefiniteCooldown",
	"m_iManaCost",
	"m_pEntity.m_nameStringTableIndex",
}

// cooldownState is the last EMITTED spelling of the two watched values.
//
// Compared as the formatted strings rather than as floats, so a property that
// APPEARS or DISAPPEARS counts as a change — a float comparison would need a
// separate presence flag per field to say the same thing, and the token is
// already the honest representation of absence everywhere else in this file.
type cooldownState struct {
	cooldown string
	length   string
}

type cooldownDump struct {
	w      io.Writer
	focus  string
	states map[int64]cooldownState
	// class -> the distinct m_pEntity.m_nameStringTableIndex values seen on it,
	// resolved once at the end when the string tables are complete. Resolving
	// at update time would ask a table that is still filling.
	nameIndexes map[string]map[int64]bool
	// Every class that produced a row, counted apart from nameIndexes: a class
	// whose entities carry no name index belongs in the class count and not in
	// the resolution table, and folding the two would under-report the dump.
	classes map[string]bool
	rows    int
}

func newCooldownDump(w io.Writer, focus string) *cooldownDump {
	return &cooldownDump{
		w:           w,
		focus:       focus,
		states:      map[int64]cooldownState{},
		nameIndexes: map[string]map[int64]bool{},
		classes:     map[string]bool{},
	}
}

func (d *cooldownDump) writeHeader() {
	fmt.Fprintln(d.w, strings.Join(cooldownColumns, "\t"))
}

// observe records one entity update, writing a row only when this identity's
// cooldown or cooldown length differs from what was last written for it.
func (d *cooldownDump) observe(e entity, tick int64) error {
	class := e.GetClassName()
	if !strings.HasPrefix(class, "CDOTA_Item_") &&
		!strings.HasPrefix(class, "CDOTA_Ability_") {
		return nil
	}
	if d.focus != "" && !strings.Contains(class, d.focus) {
		return nil
	}
	cooldown := floatCell(e, "m_fCooldown")
	length := floatCell(e, "m_flCooldownLength")
	id := identity(e)
	if last, seen := d.states[id]; seen &&
		last.cooldown == cooldown && last.length == length {
		return nil
	}
	d.states[id] = cooldownState{cooldown: cooldown, length: length}

	if index, ok := getInt(e, "m_pEntity.m_nameStringTableIndex"); ok {
		seen, known := d.nameIndexes[class]
		if !known {
			seen = map[int64]bool{}
			d.nameIndexes[class] = seen
		}
		seen[index] = true
	}

	d.rows++
	d.classes[class] = true
	_, err := fmt.Fprintln(d.w, strings.Join([]string{
		strconv.FormatInt(tick, 10),
		class,
		strconv.FormatInt(id, 10),
		cooldown,
		length,
		intCell(e, "m_iLevel"),
		uintCell(e, "m_iPlayerOwnerID"),
		boolCell(e, "m_bFrozenCooldown"),
		boolCell(e, "m_bInIndefiniteCooldown"),
		intCell(e, "m_iManaCost"),
		intCell(e, "m_pEntity.m_nameStringTableIndex"),
	}, "\t"))
	return err
}

// nameResolver is the slice of manta.Parser the trailer needs, so the trailer
// can be exercised without a replay.
type nameResolver interface {
	LookupStringByIndex(table string, index int32) (string, bool)
}

// writeTrailer prints the run's own metadata on SPACE-separated `#` lines.
//
// Space-separated on purpose: the rows above are tab-separated, so a reader
// splitting on tabs sees a trailer line as one field and cannot mistake it for
// a class. The horn goes here rather than in a column because it is not known
// until it sounds, and rows written before it cannot be rewritten.
func (d *cooldownDump) writeTrailer(
	resolver nameResolver,
	tables []string,
	gameStartTime float64,
) {
	fmt.Fprintf(d.w, "# clock gameStartTime %s ticksPerSecond %d\n",
		strconv.FormatFloat(gameStartTime, 'f', 6, 64), ticksPerSecond)
	for _, class := range sortedKeys(d.nameIndexes) {
		indexes := make([]int64, 0, len(d.nameIndexes[class]))
		for index := range d.nameIndexes[class] {
			indexes = append(indexes, index)
		}
		sort.Slice(indexes, func(i, j int) bool { return indexes[i] < indexes[j] })
		for _, index := range indexes {
			for _, table := range tables {
				value, ok := resolver.LookupStringByIndex(table, int32(index))
				if !ok || value == "" {
					continue
				}
				fmt.Fprintf(d.w, "# name %s %d %s %q\n", class, index, table, value)
			}
		}
	}
	fmt.Fprintf(d.w, "# rows %d classes %d identities %d\n",
		d.rows, len(d.classes), len(d.states))
}

func floatCell(e entity, name string) string {
	value, ok := getFloat(e, name)
	if !ok {
		return cooldownAbsent
	}
	return strconv.FormatFloat(value, 'f', 6, 64)
}

func intCell(e entity, name string) string {
	value, ok := getInt(e, name)
	if !ok {
		return cooldownAbsent
	}
	return strconv.FormatInt(value, 10)
}

func uintCell(e entity, name string) string {
	value, ok := getUint(e, name)
	if !ok {
		return cooldownAbsent
	}
	return strconv.FormatUint(value, 10)
}

func boolCell(e entity, name string) string {
	value, ok := getBool(e, name)
	if !ok {
		return cooldownAbsent
	}
	return strconv.FormatBool(value)
}
