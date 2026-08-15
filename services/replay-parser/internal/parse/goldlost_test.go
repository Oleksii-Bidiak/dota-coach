package parse

import (
	"fmt"
	"testing"
)

// SPEC-0067 §A. The distinctions under test are the three the spec says a
// reader will otherwise be bitten by: a first reading is a BASELINE and not a
// step, a `from` of 0 is a real reading, and the clock is resolved against the
// FINAL `startTime` rather than whatever was known when the step happened.
//
// The fixtures drive `onEntity`, not `readGoldLost`, so what is proven is that
// the stream is CONNECTED — a reader nobody calls passes its own unit test
// happily, which this repo has shipped exactly once (`deps.replays` undefined
// on a live request).

// dataTeam names the gold-lost counter by index on ONE team entity. The class
// is a parameter because the seating — which team's index 0 is whose slot — is
// the hypothesis these tests pin.
func dataTeam(class string, gold map[int]int32) fakeEntity {
	props := map[string]any{}
	for index, value := range gold {
		props[fmt.Sprintf("m_vecDataTeam.%04d.m_iGoldLostToDeath", index)] = value
	}
	return fakeEntity{class: class, index: 7, props: props}
}

// collectGoldLost runs the same resolve-then-flush the extractor runs, so the
// clock conversion is inside the assertion rather than beside it.
func collectGoldLost(t *testing.T, x *extractor) []GoldLostStep {
	t.Helper()
	resolveGoldLostSteps(x.goldLost, &x.heroID, x.clockFromTicks, x.startTime)
	var rows []GoldLostStep
	if err := flushGoldLostSteps(x.goldLost, func(g GoldLostStep) error {
		rows = append(rows, g)
		return nil
	}); err != nil {
		t.Fatalf("flushGoldLostSteps: %v", err)
	}
	return rows
}

// The first reading of a counter is a baseline. Emitting it as a step would
// invent one death per player per match — and on a replay joined mid-stream it
// would invent a step the size of the whole game.
func TestTheFirstReadingIsABaselineAndNotAStep(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(dataTeam(dataRadiantClass, map[int]int32{0: 400}))

	if rows := collectGoldLost(t, match.x); len(rows) != 0 {
		t.Fatalf("got %d step(s) from a single reading, want 0: %+v", len(rows), rows)
	}
}

// A step carries the two readings verbatim, and `from: 0` survives — the first
// gold a player loses, they lose from nothing.
func TestAZeroFromIsARealReading(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 0})).
		at(30).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 213}))

	rows := collectGoldLost(t, match.x)
	if len(rows) != 1 {
		t.Fatalf("got %d step(s), want 1: %+v", len(rows), rows)
	}
	if rows[0].From != 0 || rows[0].To != 213 {
		t.Errorf("step = from %d to %d, want from 0 to 213", rows[0].From, rows[0].To)
	}
	if rows[0].ClockSeconds != 30 {
		t.Errorf("clock = %d, want 30", rows[0].ClockSeconds)
	}
}

// Every increase is its own step. Collapsing two deaths into one delta is the
// failure the «bank the steps, not the deltas» rule exists against.
func TestEveryIncreaseIsItsOwnStep(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 100})).
		at(60).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 250})).
		at(120).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 700}))

	rows := collectGoldLost(t, match.x)
	if len(rows) != 2 {
		t.Fatalf("got %d step(s), want 2: %+v", len(rows), rows)
	}
	if rows[0].From != 100 || rows[0].To != 250 || rows[0].ClockSeconds != 60 {
		t.Errorf("first step = %+v", rows[0])
	}
	if rows[1].From != 250 || rows[1].To != 700 || rows[1].ClockSeconds != 120 {
		t.Errorf("second step = %+v", rows[1])
	}
}

// A counter that does not move emits nothing, however many updates arrive. The
// entity updates 21–25k times a match and a player dies a few dozen times, so
// this is the overwhelmingly common case.
func TestAFlatCounterEmitsNothing(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 300}))
	for second := 1; second <= 5; second++ {
		match.at(second).send(dataTeam(dataRadiantClass, map[int]int32{0: 300}))
	}

	if rows := collectGoldLost(t, match.x); len(rows) != 0 {
		t.Fatalf("got %d step(s) from a flat counter, want 0: %+v", len(rows), rows)
	}
}

// A counter that goes DOWN re-baselines and emits nothing.
//
// It should be impossible — the field is a monotonic total — which is exactly
// why it is pinned: this is the one edge the doc comment claims and nothing
// else exercises, and it is the one where a `>` flipped to `>=` or a `<` would
// corrupt the pairing rate silently rather than loudly. A negative step would
// be a fabricated death; a step emitted from the LOWER base afterwards would
// overstate what the next death cost. Neither happens.
func TestACounterThatDecreasesIsANewBaselineNotANegativeStep(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 500})).
		at(10).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 200}))

	if rows := collectGoldLost(t, match.x); len(rows) != 0 {
		t.Fatalf("a decrease emitted %d step(s), want 0: %+v", len(rows), rows)
	}

	// And the re-baseline is real: the next rise is measured from 200, not from
	// the 500 the counter used to hold.
	match.at(20).send(dataTeam(dataRadiantClass, map[int]int32{0: 260}))

	rows := collectGoldLost(t, match.x)
	if len(rows) != 1 {
		t.Fatalf("got %d step(s) after the re-baseline, want 1: %+v", len(rows), rows)
	}
	if rows[0].From != 200 || rows[0].To != 260 {
		t.Errorf("step = from %d to %d, want from 200 to 260 — the stale high "+
			"reading was used as the base", rows[0].From, rows[0].To)
	}
}

// The seating hypothesis, pinned so a change to it is a visible diff rather
// than a silent re-attribution of every step in the corpus.
func TestDireIndicesLandOnTheSecondHalfOfTheRoster(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam(dataDireClass, map[int]int32{0: 0, 4: 0})).
		at(10).
		send(dataTeam(dataDireClass, map[int]int32{0: 90, 4: 40}))

	rows := collectGoldLost(t, match.x)
	if len(rows) != 2 {
		t.Fatalf("got %d step(s), want 2: %+v", len(rows), rows)
	}
	if rows[0].Slot != direSlotBase || rows[1].Slot != direSlotBase+4 {
		t.Errorf("slots = %d and %d, want %d and %d",
			rows[0].Slot, rows[1].Slot, direSlotBase, direSlotBase+4)
	}
}

// A slot the wire never names produces no row at all — absent is not zero, the
// same rule the rank stream turns on.
func TestASlotMissingFromTheWireProducesNoRow(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam(dataRadiantClass, map[int]int32{2: 0})).
		at(10).
		send(dataTeam(dataRadiantClass, map[int]int32{2: 55}))

	rows := collectGoldLost(t, match.x)
	if len(rows) != 1 {
		t.Fatalf("got %d step(s), want 1: %+v", len(rows), rows)
	}
	if rows[0].Slot != 2 {
		t.Errorf("slot = %d, want 2 — the four slots the wire never named must not appear", rows[0].Slot)
	}
}

// The other three `CDOTA_Data*` classes reach the same case and must be
// declined. Measured on 8916184747: `CDOTA_DataCustomTeam` (8 entities) and
// `CDOTA_DataSpectator` carry no `m_vecDataTeam` key at all — but a class that
// grew one later would otherwise be read as a team, so the refusal is pinned
// rather than left to the wire's good manners.
func TestOnlyTheTwoTeamClassesAreRead(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(dataTeam("CDOTA_DataCustomTeam", map[int]int32{0: 0})).
		at(10).
		send(dataTeam("CDOTA_DataCustomTeam", map[int]int32{0: 999})).
		send(dataTeam("CDOTA_DataSpectator", map[int]int32{0: 999}))

	if rows := collectGoldLost(t, match.x); len(rows) != 0 {
		t.Fatalf("got %d step(s) from a non-team class, want 0: %+v", len(rows), rows)
	}
}

// A `CDOTA_Data*` entity must not reach the ownership collector — that is what
// the new switch case takes away, and the spec required it be pinned rather
// than waved through. Measured first: none of the four classes carries
// `m_hOwnerNPC` or `m_hOwnerEntity`, so nothing is lost; this test is what
// keeps that true.
func TestADataEntityNeverReachesTheOwnershipCensus(t *testing.T) {
	match := newScriptedMatch(t)
	owned := dataTeam(dataRadiantClass, map[int]int32{0: 10})
	// An owner handle the collector WOULD accept, so the assertion is about the
	// switch and not about the entity happening to be uninteresting.
	owned.props["m_hOwnerNPC"] = uint32(40)
	match.send(gameRules()).send(owned)

	if len(match.x.ownership.units) != 0 {
		t.Fatalf("the ownership census observed %d unit(s) of a CDOTA_Data entity",
			len(match.x.ownership.units))
	}
}

// The clock is resolved at FLUSH, against the final `startTime`. A step that
// happened before the horn — the strategy window — must keep its negative
// clock, which is exactly what reading the clock inline would destroy: at step
// time `m_flGameStartTime` is still 0 and the subtraction is a no-op.
func TestTheClockIsResolvedAgainstTheFinalStartTime(t *testing.T) {
	match := newScriptedMatch(t)
	// No gamerules yet: startTime is 0 while these steps happen.
	match.x.parser.NetTick = uint32(hornTick - 12*ticksPerSecond)
	match.send(dataTeam(dataRadiantClass, map[int]int32{0: 0})).
		send(dataTeam(dataRadiantClass, map[int]int32{0: 30})).
		send(gameRules())

	rows := collectGoldLost(t, match.x)
	if len(rows) != 1 {
		t.Fatalf("got %d step(s), want 1: %+v", len(rows), rows)
	}
	if rows[0].ClockSeconds != -12 {
		t.Errorf("clock = %d, want -12 — the horn offset was applied with a stale startTime",
			rows[0].ClockSeconds)
	}
}
