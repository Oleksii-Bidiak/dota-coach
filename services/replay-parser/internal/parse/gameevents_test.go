package parse

import (
	"encoding/json"
	"math"
	"testing"

	"github.com/dotabuff/manta/dota"
)

// gameEventListT builds a CMsgSource1LegacyGameEventList carrying exactly
// one descriptor — eventID/name/keys, in declared order — the shape
// onGameEventList reads.
func gameEventListT(eventID int32, name string, keys ...gameEventKeyRecord) *dota.CMsgSource1LegacyGameEventList {
	keyTs := make([]*dota.CMsgSource1LegacyGameEventListKeyT, len(keys))
	for i, k := range keys {
		keyTs[i] = &dota.CMsgSource1LegacyGameEventListKeyT{
			Type: i32p(k.wireType),
			Name: strp(k.name),
		}
	}
	return &dota.CMsgSource1LegacyGameEventList{
		Descriptors: []*dota.CMsgSource1LegacyGameEventListDescriptorT{
			{Eventid: i32p(eventID), Name: strp(name), Keys: keyTs},
		},
	}
}

// gameEventFire builds a CMsgSource1LegacyGameEvent fire carrying eventID
// and the given VALUES (positional, no names — a fire never carries a key
// name, only the descriptor does), each an int32-typed key_t (val_long) for
// simplicity; wireType-specific behaviour is exercised separately below.
func gameEventFire(eventID int32, values ...int32) *dota.CMsgSource1LegacyGameEvent {
	keys := make([]*dota.CMsgSource1LegacyGameEventKeyT, len(values))
	for i, v := range values {
		keys[i] = &dota.CMsgSource1LegacyGameEventKeyT{ValLong: i32p(v)}
	}
	return &dota.CMsgSource1LegacyGameEvent{
		Eventid: i32p(eventID),
		Keys:    keys,
	}
}

// TestGameEventKnownDescriptorProducesNamedRow is the core case: a fire
// whose id resolves through the descriptor table produces ONE row, and its
// keys carry the DECLARED names — not the fire's own (nonexistent) names.
//
// Also pins the CR-01 two-phase contract: `onGameEvent` takes the raw tick
// and the pause-adjusted effective ticks — never a timeSeconds/clockSeconds
// pair supplied by the caller — and BUFFERS rather than emits; the row only
// reaches `rows` after `resolveGameEvents`/`flushGameEvents` run, the same
// split `resolveGoldLostSteps`/`resolveItemPurchases` already use.
func TestGameEventKnownDescriptorProducesNamedRow(t *testing.T) {
	var rows []GameEvent
	c := newGameEventCollector(func(e GameEvent) error {
		rows = append(rows, e)
		return nil
	})
	list := gameEventListT(94, "dota_chase_hero",
		gameEventKeyRecord{name: "target1playerid", wireType: 3},
		gameEventKeyRecord{name: "target2playerid", wireType: 3},
	)
	if err := c.onGameEventList(list); err != nil {
		t.Fatalf("onGameEventList: %v", err)
	}
	fire := gameEventFire(94, 5, 7)
	x := &extractor{} // startTime 0, unpaused — tick 375 == 12.5s, effectiveTicks 375
	const tick int32 = 375
	if err := c.onGameEvent(fire, tick, x.effectiveTicksAt(tick)); err != nil {
		t.Fatalf("onGameEvent: %v", err)
	}
	if len(rows) != 0 {
		t.Fatalf("onGameEvent emitted %d row(s) before resolveGameEvents ran — "+
			"CR-01 requires the two-phase split to defer EMISSION, not just the "+
			"clock math", len(rows))
	}
	resolveGameEvents(c.events, x.clockFromTicks, x.startTime)
	if err := flushGameEvents(c.events, c.emit); err != nil {
		t.Fatalf("flushGameEvents: %v", err)
	}
	if len(rows) != 1 {
		t.Fatalf("got %d rows, want 1: %+v", len(rows), rows)
	}
	row := rows[0]
	if row.Name != "dota_chase_hero" {
		t.Errorf("Name = %q, want dota_chase_hero", row.Name)
	}
	if row.TimeSeconds != 12.5 || row.ClockSeconds != 12 {
		t.Errorf("clock = (%v, %v), want (12.5, 12) — resolved from tick %d against startTime 0", row.TimeSeconds, row.ClockSeconds, tick)
	}
	if len(row.Keys) != 2 {
		t.Fatalf("got %d keys, want 2: %+v", len(row.Keys), row.Keys)
	}
	if v, ok := row.Keys["target1playerid"]; !ok || v.Value != int32(5) {
		t.Errorf("target1playerid = %+v, want 5", row.Keys["target1playerid"])
	}
	if v, ok := row.Keys["target2playerid"]; !ok || v.Value != int32(7) {
		t.Errorf("target2playerid = %+v, want 7", row.Keys["target2playerid"])
	}
	if c.mismatched != 0 {
		t.Errorf("mismatched = %d, want 0", c.mismatched)
	}
}

// TestGameEventUnknownIDProducesNoRows pins the T-01.5-04D mitigation: an
// event id this pass saw no descriptor for is skipped, never counted under
// a synthetic key — the census's own onGameEvent already does this, and the
// production decoder inherits it exactly.
func TestGameEventUnknownIDProducesNoRows(t *testing.T) {
	var rows []GameEvent
	c := newGameEventCollector(func(e GameEvent) error {
		rows = append(rows, e)
		return nil
	})
	// No onGameEventList call at all — nothing is declared.
	fire := gameEventFire(999, 1)
	if err := c.onGameEvent(fire, 0, 0); err != nil {
		t.Fatalf("onGameEvent: %v", err)
	}
	if len(c.events) != 0 {
		t.Fatalf("got %d buffered events, want 0 (unknown id): %+v", len(c.events), c.events)
	}
	if len(rows) != 0 {
		t.Fatalf("got %d rows, want 0 (unknown id): %+v", len(rows), rows)
	}
	if c.mismatched != 0 {
		t.Errorf("mismatched = %d, want 0 — an unknown id is not a mismatch", c.mismatched)
	}
}

// TestGameEventLengthMismatchProducesNoRowsAndCountsIt pins the T-01.5-04B
// mitigation: a declared/carried length disagreement emits NOTHING and is
// COUNTED — a truncated zip would bank values under the wrong names, which
// looks exactly like data, the worst available failure.
func TestGameEventLengthMismatchProducesNoRowsAndCountsIt(t *testing.T) {
	var rows []GameEvent
	c := newGameEventCollector(func(e GameEvent) error {
		rows = append(rows, e)
		return nil
	})
	list := gameEventListT(1, "two_key_event",
		gameEventKeyRecord{name: "a", wireType: 3},
		gameEventKeyRecord{name: "b", wireType: 3},
	)
	if err := c.onGameEventList(list); err != nil {
		t.Fatalf("onGameEventList: %v", err)
	}
	// The fire carries only ONE value against two declared keys.
	fire := gameEventFire(1, 42)
	if err := c.onGameEvent(fire, 0, 0); err != nil {
		t.Fatalf("onGameEvent: %v", err)
	}
	if len(c.events) != 0 {
		t.Fatalf("got %d buffered events, want 0 (length mismatch must buffer nothing): %+v", len(c.events), c.events)
	}
	if len(rows) != 0 {
		t.Fatalf("got %d rows, want 0 (length mismatch must emit nothing): %+v", len(rows), rows)
	}
	if c.mismatched != 1 {
		t.Errorf("mismatched = %d, want 1", c.mismatched)
	}
}

// TestGameEventWireTypePreservedAsInteger pins the T-01.5-04C-adjacent
// requirement stated in this file's own package header: WireType carries
// the descriptor's own declared type CODE, verbatim, never translated to a
// name.
func TestGameEventWireTypePreservedAsInteger(t *testing.T) {
	var rows []GameEvent
	c := newGameEventCollector(func(e GameEvent) error {
		rows = append(rows, e)
		return nil
	})
	list := gameEventListT(1, "one_key_event", gameEventKeyRecord{name: "k", wireType: 3})
	if err := c.onGameEventList(list); err != nil {
		t.Fatalf("onGameEventList: %v", err)
	}
	if err := c.onGameEvent(gameEventFire(1, 9), 0, 0); err != nil {
		t.Fatalf("onGameEvent: %v", err)
	}
	x := &extractor{}
	resolveGameEvents(c.events, x.clockFromTicks, x.startTime)
	if err := flushGameEvents(c.events, c.emit); err != nil {
		t.Fatalf("flushGameEvents: %v", err)
	}
	if len(rows) != 1 {
		t.Fatalf("got %d rows, want 1", len(rows))
	}
	if got := rows[0].Keys["k"].WireType; got != 3 {
		t.Errorf("WireType = %d, want 3 (the descriptor's own declared code, untranslated)", got)
	}
}

// TestGameEventPreHornFireResolvesAgainstTheFinalStartTime is CR-01's
// regression case (01.5 review, WR-01): a game event that fires BEFORE
// `m_flGameStartTime` is known must still resolve to the correct time once
// the parse is over, against the FINAL startTime — never the live value (0)
// the old inline computation read at fire time.
//
// Drives `onGameEvent` the same way `positions.go`'s registration closure
// does (`gameEvents.onGameEvent(m, tick, x.effectiveTicksAt(tick))`): the
// raw tick and the LIVE pause-adjusted effective ticks are captured
// immediately, with `x.startTime` still 0 for the first fire — exactly the
// ordering a real replay's strategy-window fires hit. `resolveGameEvents`
// then runs once, at the very end, against the startTime the horn
// eventually set — the same point Extract's own tail calls it from.
func TestGameEventPreHornFireResolvesAgainstTheFinalStartTime(t *testing.T) {
	var rows []GameEvent
	c := newGameEventCollector(func(e GameEvent) error {
		rows = append(rows, e)
		return nil
	})
	list := gameEventListT(1, "dota_courier_lost", gameEventKeyRecord{name: "team", wireType: 3})
	if err := c.onGameEventList(list); err != nil {
		t.Fatalf("onGameEventList: %v", err)
	}

	x := &extractor{} // startTime 0 — the horn has not sounded yet
	fire := func(tick int32) error {
		return c.onGameEvent(gameEventFire(1, 2), tick, x.effectiveTicksAt(tick))
	}

	// A strategy-window fire, one second before the horn. x.startTime is
	// still 0 here — exactly what `m_flGameStartTime` reads on the wire
	// until the horn (positions.go's own `startTime` field comment).
	const preHornTick int32 = hornTick - ticksPerSecond
	if err := fire(preHornTick); err != nil {
		t.Fatalf("onGameEvent (pre-horn): %v", err)
	}

	// The horn sounds. `cacheGameRules` sets this from the wire in
	// production; set directly here so the assertions below are exact —
	// the entity decode itself is covered by
	// TestAScriptedMatchProducesGriddedSamples (extractor_test.go).
	x.startTime = hornStartTime

	// A post-horn fire, 300 s later — the same round number
	// positions_test.go's own exact-second-boundary regression test
	// already verifies `clockFromTicks` against.
	const postHornTick int32 = hornTick + 300*ticksPerSecond
	if err := fire(postHornTick); err != nil {
		t.Fatalf("onGameEvent (post-horn): %v", err)
	}

	if len(rows) != 0 {
		t.Fatalf("onGameEvent emitted %d row(s) before resolveGameEvents ran — "+
			"CR-01 requires the two-phase split to defer EMISSION, not just the "+
			"clock math", len(rows))
	}

	// Deferred, as Extract's own tail defers it: run ONCE, after both
	// fires, against the now-final startTime.
	resolveGameEvents(c.events, x.clockFromTicks, x.startTime)
	if err := flushGameEvents(c.events, c.emit); err != nil {
		t.Fatalf("flushGameEvents: %v", err)
	}

	if len(rows) != 2 {
		t.Fatalf("got %d rows, want 2: %+v", len(rows), rows)
	}
	preHorn, postHorn := rows[0], rows[1]

	// CR-01: the old inline computation read x.startTime AT FIRE TIME — 0,
	// since the horn had not sounded — and would have banked
	// preHorn.TimeSeconds = 6774/30 − 0 = 225.8, a time almost four minutes
	// INTO the match for a fire that happened one second BEFORE the horn.
	// Resolving against the final startTime (226.8) gives the correct −1.
	//
	// TimeSeconds is compared with a tiny epsilon, not `!=`: it is a plain
	// `tick/ticksPerSecond - startTime` subtraction of two decimals that do
	// not represent exactly in float64 — the identical imprecision
	// `matchClock`'s own doc comment (positions.go) already measured for
	// this same startTime, at this same 300s boundary, on the arithmetic
	// this fix intentionally left unchanged (CR-01: "only the TIMING of the
	// conversion changes, not the arithmetic"). ClockSeconds has no such
	// tolerance — `clockFromTicks` does the equivalent conversion in whole
	// ticks for exactly this reason.
	const epsilon = 1e-9
	if math.Abs(preHorn.TimeSeconds-(-1)) > epsilon || preHorn.ClockSeconds != -1 {
		t.Errorf("pre-horn event resolved to (%v, %v), want (-1, -1) against the "+
			"final startTime %v — a game event fired before the horn was published "+
			"banked the wrong time", preHorn.TimeSeconds, preHorn.ClockSeconds, x.startTime)
	}
	if math.Abs(postHorn.TimeSeconds-300) > epsilon || postHorn.ClockSeconds != 300 {
		t.Errorf("post-horn event resolved to (%v, %v), want (300, 300)",
			postHorn.TimeSeconds, postHorn.ClockSeconds)
	}
}

// TestGameEventValueMarshalsAsBareScalar pins GameEventValue's own contract
// (this file's package header): the wireType is dropped at JSON marshal, so
// a fired event's Keys map serialises as {"k": <scalar>}, never
// {"k": {"wireType":3,"value":9}} — the shape z.record on the TS side
// expects.
func TestGameEventValueMarshalsAsBareScalar(t *testing.T) {
	v := GameEventValue{WireType: 3, Value: int32(9)}
	b, err := json.Marshal(v)
	if err != nil {
		t.Fatalf("Marshal: %v", err)
	}
	if string(b) != "9" {
		t.Errorf("marshaled = %s, want the bare scalar 9 (no wireType wrapper)", b)
	}
}

// TestGameEventNilEmitterRegistersNothing is the pay-nothing-if-not-asked
// case, on MessageSinks's own «a caller that did not ask pays nothing»
// discipline (TestMatchMetadataNilEmitterRegistersNothing's own precedent).
// A nil EmitGameEvent must never be dereferenced, and withDefaults() must
// not turn an unset field into a request Extract mistakes for one.
func TestGameEventNilEmitterRegistersNothing(t *testing.T) {
	var sinks MessageSinks
	requested := sinks.EmitGameEvent != nil
	if requested {
		t.Fatalf("a zero-value MessageSinks reads as requested — a caller that never set EmitGameEvent must not")
	}

	defaulted := sinks.withDefaults()
	if defaulted.EmitGameEvent == nil {
		t.Fatalf("withDefaults() left EmitGameEvent nil — Extract would nil-panic on a real event")
	}
	if err := defaulted.EmitGameEvent(GameEvent{}); err != nil {
		t.Errorf("the defaulted no-op emitter returned an error: %v", err)
	}
}
