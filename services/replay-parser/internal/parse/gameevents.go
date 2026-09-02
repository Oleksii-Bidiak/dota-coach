package parse

import (
	"encoding/json"

	"github.com/dotabuff/manta/dota"
)

/**
 * gameevents.go — the PRODUCTION game-events decoder (Phase 1.5, 01.5-04,
 * D-02): a dynamic key→value extraction over 364 event NAMES declared at
 * runtime by the replay's own `CMsgSource1LegacyGameEventList` descriptor
 * table, not by a compiled proto. Nothing in this repo did that before this
 * file — `messagecensus.go`'s `gameEventCensus` proves the mechanism and
 * counts fires, but reads no VALUE off a fire; this file is the first
 * decoder that does.
 *
 * **Registers directly on the parser's own callbacks**
 * (`c.OnCMsgSource1LegacyGameEventList`, `c.OnCMsgSource1LegacyGameEvent`),
 * coexisting with the census's own registration on the SAME two callbacks —
 * manta appends handlers to a slice (`messagecensus.go`'s own comment on
 * this exact point), so both fire, in the order registered, when both are
 * active. This is the SECOND registration of these two callbacks in this
 * repo, deliberate and safe.
 *
 * **Two ways a dynamic zip can lie, and both are refused rather than
 * banked:**
 *
 *   - An event id this pass saw no descriptor for is skipped — never
 *     counted under a synthetic key. The census's own `gameEventCensus.onGameEvent`
 *     already returns nil rather than inventing a name; this decoder
 *     inherits that exactly.
 *   - A fire whose carried VALUE count disagrees with the descriptor's
 *     declared KEY count is skipped and COUNTED (`mismatched`) rather than
 *     zipped short — a truncated zip would bank values under the WRONG
 *     names, which is the worst available failure because it looks exactly
 *     like data.
 *
 * **The wire type stays an integer.** `GameEventValue.WireType` carries the
 * DESCRIPTOR's own declared type code for this key — never manta's own
 * unexported event/type NAME LABEL tables (`game_event.go`), which
 * `messagecensus.go`'s own doc comment already forbids reading. This
 * decoder never calls manta's own `GameEvent` wrapper struct or any of its
 * naming methods at all — the two proto callbacks are read directly, the
 * same way `messagecensus.go` already does.
 *
 * **Interprets nothing.** A key's VALUE is read straight off whichever of
 * the wire's seven typed pointer fields the replay populated
 * (`CMsgSource1LegacyGameEventKeyT`'s own `ValString`/`ValFloat`/`ValLong`/
 * `ValShort`/`ValByte`/`ValBool`/`ValUint64`) — never dispatched on the type
 * CODE, which would require re-deriving manta's own unexported
 * string/float/long/short/byte/bool/uint64 numbering
 * (`game_event.go`'s `gameEventTypeString`..`gameEventTypeUint64`
 * constants). Checking which pointer is non-nil is both simpler and more
 * defensible: it reads what the wire actually set, rather than trusting a
 * second, undocumented number to say the same thing.
 */

// GameEventValue is one game-event key's value, decoded from whichever of
// the wire's seven typed pointer fields the replay populated. WireType
// carries the DESCRIPTOR's own declared type code for this key (see this
// file's own package header for why it is read from the descriptor rather
// than re-derived from the value's own Go type) and is kept for provenance,
// but is DROPPED at JSON marshal: MarshalJSON emits the bare scalar Value
// alone, which is what lets the dynamic key bag reach `z.record` on the TS
// side as a plain value rather than a wrapped object.
type GameEventValue struct {
	WireType int32
	// Exactly one of: string, float32, int32, bool, uint64 — or nil when
	// the wire populated none of the seven (an empty/absent key, banked as
	// JSON null rather than guessed).
	Value any
}

// MarshalJSON emits the bare scalar — never {"wireType":...,"value":...} —
// so a fired event's Keys map serialises as {"keyName": <scalar>, ...},
// the shape `z.record` on the TS side expects.
func (v GameEventValue) MarshalJSON() ([]byte, error) {
	return json.Marshal(v.Value)
}

// newGameEventValue reads whichever of key's seven typed pointers the wire
// populated — see this file's own package header for why presence, not the
// type code, is what is dispatched on.
func newGameEventValue(wireType int32, key *dota.CMsgSource1LegacyGameEventKeyT) GameEventValue {
	switch {
	case key.ValString != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValString()}
	case key.ValFloat != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValFloat()}
	case key.ValLong != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValLong()}
	case key.ValShort != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValShort()}
	case key.ValByte != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValByte()}
	case key.ValBool != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValBool()}
	case key.ValUint64 != nil:
		return GameEventValue{WireType: wireType, Value: key.GetValUint64()}
	default:
		return GameEventValue{WireType: wireType, Value: nil}
	}
}

// GameEvent is one CMsgSource1LegacyGameEvent fire, resolved to a NAMED key
// bag via the replay's own descriptor table. Keys is a dynamic bag by
// necessity — this repo has no compiled proto naming the 364 declared event
// shapes, so the key SET is declared by the REPLAY at runtime, never by a
// Go struct field list.
type GameEvent struct {
	TimeSeconds  float64                   `json:"timeSeconds"`
	ClockSeconds int                       `json:"clockSeconds"`
	Name         string                    `json:"name"`
	Keys         map[string]GameEventValue `json:"keys"`

	// Working state, never on the wire — the same two-phase split SPEC-0042
	// §A introduced for item purchases and every other per-event stream in
	// this package (CR-01, 01.5 review): `rawTick` is the fire's own
	// `server_tick`, and `effectiveTicks` is that tick's pause-adjusted
	// form, captured LIVE at fire time via `x.effectiveTicksAt` — the pause
	// state itself is only ever correct in the moment. Both are banked here
	// and converted to TimeSeconds/ClockSeconds by `resolveGameEvents`,
	// AFTER `parser.Start()` returns, against the FINAL `startTime`:
	// `m_flGameStartTime` reads 0 until the horn, so converting inline at
	// fire time silently subtracts zero from every pre-horn fire.
	rawTick        int32
	effectiveTicks int64
}

// gameEventCollector resolves game-event fires into named key bags. Its
// state is independent of `messagecensus.go`'s `gameEventCensus` — the two
// coexist on the same two callbacks (see this file's package header) but
// share no memory, because the census is opt-in inventory tooling and this
// collector is the production stream. Reuses `gameEventDeclaration`/
// `gameEventKeyRecord` (`messagecensus.go`) rather than a second, parallel
// type pair — the shape is identical and a second copy could drift.
type gameEventCollector struct {
	declared map[string]*gameEventDeclaration
	byID     map[int32]string
	emit     func(GameEvent) error
	// mismatched counts fires refused for a declared/carried key-count
	// disagreement (see this file's package header) — read by tests
	// directly; not itself emitted anywhere yet, since nothing downstream
	// asks for it.
	mismatched int
	// events buffers every resolved fire, RAW — CR-01: emission itself must
	// wait for resolveGameEvents/flushGameEvents, run from Extract's tail
	// once startTime is final, on the same terms as `x.goldLost`/
	// `creeps.itemPurchases` elsewhere in this package.
	events []GameEvent
}

func newGameEventCollector(emit func(GameEvent) error) *gameEventCollector {
	return &gameEventCollector{
		declared: map[string]*gameEventDeclaration{},
		byID:     map[int32]string{},
		emit:     emit,
	}
}

// onGameEventList mirrors `messagecensus.go`'s `gameEventCensus.onGameEventList`
// exactly — the SAME descriptor table, read a second time because this
// collector's state is independent of the census's own.
func (g *gameEventCollector) onGameEventList(m *dota.CMsgSource1LegacyGameEventList) error {
	for _, d := range m.GetDescriptors() {
		name := d.GetName()
		keys := make([]gameEventKeyRecord, 0, len(d.GetKeys()))
		for _, k := range d.GetKeys() {
			keys = append(keys, gameEventKeyRecord{name: k.GetName(), wireType: k.GetType()})
		}
		g.declared[name] = &gameEventDeclaration{eventID: d.GetEventid(), keys: keys}
		g.byID[d.GetEventid()] = name
	}
	return nil
}

// onGameEvent resolves one fire against the descriptor table and zips its
// positional values against the declared key names. tick and effectiveTicks
// are supplied by the CALLER (Extract, off the replay's own clock — see
// `positions.go`'s registration of this collector) rather than converted to
// a time here, which is what keeps this method testable with arbitrary
// ticks and no replay clock at all. The resolved row is BUFFERED, never
// emitted directly (CR-01, 01.5 review): converting tick -> time needs the
// FINAL `startTime`, which is not known until `parser.Start()` returns, so
// emission itself waits for `resolveGameEvents`/`flushGameEvents`.
func (g *gameEventCollector) onGameEvent(
	m *dota.CMsgSource1LegacyGameEvent, tick int32, effectiveTicks int64,
) error {
	name, ok := g.byID[m.GetEventid()]
	if !ok {
		// An event id this pass saw no descriptor for — skip, never a
		// synthetic name (this file's own package header).
		return nil
	}
	decl := g.declared[name]
	fired := m.GetKeys()
	if len(fired) != len(decl.keys) {
		// A truncated zip would bank values under the WRONG names, which
		// looks exactly like data — refuse and count it rather than guess.
		g.mismatched++
		return nil
	}
	keys := make(map[string]GameEventValue, len(decl.keys))
	for i, k := range decl.keys {
		keys[k.name] = newGameEventValue(k.wireType, fired[i])
	}
	g.events = append(g.events, GameEvent{
		Name:           name,
		Keys:           keys,
		rawTick:        tick,
		effectiveTicks: effectiveTicks,
	})
	return nil
}

// resolveGameEvents fills TimeSeconds/ClockSeconds once the parse is over,
// on the exact two-phase shape `resolveGoldLostSteps`/`resolveItemPurchases`
// already use (CR-01, 01.5 review): `startTime` is only final now, so a
// fire banked from the pre-horn strategy window converts correctly instead
// of silently subtracting zero.
//
// The arithmetic is unchanged from the original (buggy) inline computation
// — `tick/ticksPerSecond - startTime` for TimeSeconds, `clock(effectiveTicks)`
// for ClockSeconds — only the TIMING moved. effectiveTicks is NOT
// recomputed here: it was captured live, at fire time, because the pause
// state it depends on (`x.paused`/`x.pausedTicks`) is a running total that
// is only correct in the moment a fire happens, unlike startTime, which is
// set once and stays fixed for the rest of the match.
func resolveGameEvents(events []GameEvent, clock func(effectiveTicks int64) int, startTime float64) {
	for i := range events {
		events[i].TimeSeconds = float64(events[i].rawTick)/ticksPerSecond - startTime
		events[i].ClockSeconds = clock(events[i].effectiveTicks)
	}
}

// flushGameEvents emits the resolved events in fire order.
func flushGameEvents(events []GameEvent, emit func(GameEvent) error) error {
	for _, e := range events {
		if err := emit(e); err != nil {
			return err
		}
	}
	return nil
}
