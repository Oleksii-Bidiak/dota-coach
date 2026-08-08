package parse

import (
	"errors"
	"testing"

	"github.com/dotabuff/manta"
)

// newClock builds an extractor with only the clock inputs set. manta.Parser
// exposes NetTick as a plain exported field, so the whole clock is reachable
// from a test without a .dem — which matters, because the replay that proved
// it works expires and this arithmetic does not.
func newClock(netTick uint32, startTime float64) *extractor {
	return &extractor{
		parser:      &manta.Parser{NetTick: netTick},
		startTime:   startTime,
		lastEmitted: -1,
	}
}

// The exact measurement the constant's comment records (2026-08-04): at the
// first post-horn gamerules update NetTick was 6804 and m_flGameStartTime
// 226.80, and 6804/30 = 226.80 exactly. Second 0 of match clock IS the horn,
// which is what makes our samples comparable with STRATZ playback at all.
func TestMatchClockIsZeroAtTheHorn(t *testing.T) {
	if got := newClock(6804, 226.80).matchClock(); got != 0 {
		t.Errorf("clock at the horn = %d, want 0", got)
	}
}

func TestMatchClockCountsSecondsFromTheHorn(t *testing.T) {
	cases := []struct {
		name    string
		netTick uint32
		want    int
	}{
		{"one second after", 6804 + ticksPerSecond, 1},
		{"ten minutes after", 6804 + 600*ticksPerSecond, 600},
		// Sub-second ticks floor DOWN, never round: a sample belongs to the
		// second it started in, which is the convention measured to match
		// STRATZ's own sampling phase (P50 0.81 against 1.26 for mid-second).
		{"half a second after", 6804 + ticksPerSecond/2, 0},
		{"just before the next second", 6804 + ticksPerSecond - 1, 0},
		// Pre-horn ticks go negative rather than clamping. maybeEmit drops
		// them via startTime, not here — keeping the clock honest means the
		// dump modes can still show what happened before the horn.
		{"before the horn", 6804 - 10*ticksPerSecond, -10},
	}
	for _, test := range cases {
		t.Run(test.name, func(t *testing.T) {
			if got := newClock(test.netTick, 226.80).matchClock(); got != test.want {
				t.Errorf("clock = %d, want %d", got, test.want)
			}
		})
	}
}

// Game time freezes during a pause while NetTick keeps running. This is one of
// the two branches SPEC-0037 §D marks UNVALIDATED because no banked match
// could source it — so the arithmetic is pinned here even though no replay
// ever exercised it.
func TestMatchClockFreezesInsideALivePause(t *testing.T) {
	paused := newClock(6804+600*ticksPerSecond, 226.80)
	paused.paused = true
	paused.pauseStartTick = int64(6804 + 300*ticksPerSecond)

	if got := paused.matchClock(); got != 300 {
		t.Errorf("clock inside a pause = %d, want it pinned to 300", got)
	}
}

// After the pause ends the accumulated ticks are subtracted for the rest of
// the match: wall time moved, match time did not.
func TestMatchClockSubtractsAccumulatedPauseAfterItEnds(t *testing.T) {
	const pausedSeconds = 120
	resumed := newClock(6804+600*ticksPerSecond, 226.80)
	resumed.pausedTicks = pausedSeconds * ticksPerSecond

	if got := resumed.matchClock(); got != 600-pausedSeconds {
		t.Errorf("clock after a %ds pause = %d, want %d", pausedSeconds, got, 600-pausedSeconds)
	}
}

// The regression these tests were written for, stated on its own so a revert
// is visible. Doing the arithmetic in seconds subtracts two rounded decimals:
// 15804/30 is 526.79999999999995 and startTime is 226.80000000000001, so the
// difference falls a hair under 300 and math.Floor reported 299. Every tick
// here is an exact multiple of a second past the horn, which is precisely
// where the old form failed and where the horn measurement (6804 → 0) did not.
func TestMatchClockIsExactOnSecondBoundaries(t *testing.T) {
	for second := 1; second <= 3600; second++ {
		netTick := uint32(6804 + second*ticksPerSecond)
		if got := newClock(netTick, 226.80).matchClock(); got != second {
			t.Fatalf("clock at second %d (NetTick %d) = %d — the seconds-based "+
				"subtraction is back", second, netTick, got)
		}
	}
}

// --- maybeEmit ---------------------------------------------------------------

func aliveAt(x, y float64) heroTrack {
	return heroTrack{x: x, y: y, alive: true, seen: true}
}

func collect(t *testing.T, x *extractor) []Sample {
	t.Helper()
	var got []Sample
	x.emit = func(s Sample) error {
		got = append(got, s)
		return nil
	}
	if err := x.maybeEmit(); err != nil {
		t.Fatalf("maybeEmit: %v", err)
	}
	return got
}

// Pre-horn samples are dropped, and the reason is NOT that STRATZ starts at
// the horn — it carries samples from −89 s. It is a deliberate asymmetry whose
// cost was measured (flip rate 4.66% vs 4.58% trimmed). This test pins the
// behaviour so the asymmetry stays a decision rather than an accident.
func TestMaybeEmitDropsEverythingBeforeTheHorn(t *testing.T) {
	x := newClock(6000, 0) // startTime 0 == the horn has not happened
	x.heroID[0] = 14
	x.track[0] = aliveAt(120, 130)

	if got := collect(t, x); len(got) != 0 {
		t.Errorf("emitted %d samples before the horn, want none", len(got))
	}
}

func TestMaybeEmitOneSamplePerAliveHeroPerSecond(t *testing.T) {
	x := newClock(6804, 226.80)
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)
	x.heroID[1], x.track[1] = 8, aliveAt(70, 180)

	got := collect(t, x)
	want := []Sample{
		{TimeSeconds: 0, HeroID: 14, X: 120, Y: 130},
		{TimeSeconds: 0, HeroID: 8, X: 70, Y: 180},
	}
	if len(got) != len(want) {
		t.Fatalf("emitted %d samples, want %d: %+v", len(got), len(want), got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("sample %d = %+v, want %+v", i, got[i], want[i])
		}
	}
}

// Ordering is a contract, not an accident: the diff harness and the alignment
// in creepAlignment.ts both read these streams as ordered. Ascending time
// first, player-slot order within a second.
func TestMaybeEmitOrdersByTimeThenSlot(t *testing.T) {
	x := newClock(6804+2*ticksPerSecond, 226.80)
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)
	x.heroID[3], x.track[3] = 8, aliveAt(70, 180)

	got := collect(t, x)
	if len(got) != 6 {
		t.Fatalf("emitted %d samples, want 6 (3 seconds × 2 heroes): %+v", len(got), got)
	}
	for i, want := range []Sample{
		{TimeSeconds: 0, HeroID: 14, X: 120, Y: 130},
		{TimeSeconds: 0, HeroID: 8, X: 70, Y: 180},
		{TimeSeconds: 1, HeroID: 14, X: 120, Y: 130},
		{TimeSeconds: 1, HeroID: 8, X: 70, Y: 180},
		{TimeSeconds: 2, HeroID: 14, X: 120, Y: 130},
		{TimeSeconds: 2, HeroID: 8, X: 70, Y: 180},
	} {
		if got[i] != want {
			t.Errorf("sample %d = %+v, want %+v", i, got[i], want)
		}
	}
}

// A clock that jumps forward emits every second it crossed, repeating the last
// known position. That repetition is what makes our stream comparable to
// STRATZ's per-second one; skipping to the newest second would leave holes the
// region finders read as absence.
func TestMaybeEmitFillsEverySecondTheClockCrossed(t *testing.T) {
	x := newClock(6804+5*ticksPerSecond, 226.80)
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)

	got := collect(t, x)
	if len(got) != 6 {
		t.Fatalf("emitted %d samples, want 6 (seconds 0..5): %+v", len(got), got)
	}
	for i, sample := range got {
		if sample.TimeSeconds != i {
			t.Errorf("sample %d carries second %d", i, sample.TimeSeconds)
		}
	}
}

// Dead heroes emit nothing — mirroring STRATZ, which pauses its own capture on
// death. The diff's dead-window rule leans on both sides doing this, so a
// regression here would look like a positional error rather than a clock one.
func TestMaybeEmitSkipsHeroesThatCannotBePlaced(t *testing.T) {
	dead := aliveAt(120, 130)
	dead.alive = false
	unseen := aliveAt(120, 130)
	unseen.seen = false

	cases := map[string]struct {
		heroID int32
		track  heroTrack
	}{
		"dead":            {14, dead},
		"never seen":      {14, unseen},
		"no hero in slot": {0, aliveAt(120, 130)},
		"negative heroID": {-1, aliveAt(120, 130)},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			x := newClock(6804, 226.80)
			x.heroID[0], x.track[0] = test.heroID, test.track
			if got := collect(t, x); len(got) != 0 {
				t.Errorf("emitted %d samples, want none: %+v", len(got), got)
			}
		})
	}
}

// A corrupt NetTick used to be an unbounded write loop: one line per hero per
// second from lastEmitted to target, where target came straight from a uint32
// nothing checked. The disk budget is enforced BEFORE a download and never
// during a parse, so nothing else in the system would have stopped it.
func TestMaybeEmitRefusesAnInsaneClockRatherThanFillingTheDisk(t *testing.T) {
	x := newClock(^uint32(0), 226.80) // the corrupt tick: 2^32 − 1
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)
	emitted := 0
	x.emit = func(Sample) error { emitted++; return nil }

	err := x.maybeEmit()

	if err == nil {
		t.Fatal("a clock past the ceiling was accepted — the write loop is unbounded again")
	}
	if emitted != 0 {
		t.Errorf("emitted %d samples before refusing, want 0", emitted)
	}
}

// The ceiling must not refuse a long real match. Five hours is already longer
// than any game in the corpus and well past any professional record.
func TestMaybeEmitAcceptsAMatchLongerThanAnyRealOne(t *testing.T) {
	const fiveHours = 5 * 60 * 60
	x := newClock(uint32(6804+fiveHours*ticksPerSecond), 226.80)
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)
	x.lastEmitted = fiveHours - 1
	x.emit = func(Sample) error { return nil }

	if err := x.maybeEmit(); err != nil {
		t.Fatalf("a %d s match was refused: %v", fiveHours, err)
	}
}

// The sink's error is the caller's error. It is how a full disk stops a parse
// instead of producing a silently short positions file that would then be
// banked as a complete one.
func TestMaybeEmitPropagatesTheSinkError(t *testing.T) {
	sinkFull := errors.New("no space left on device")
	x := newClock(6804+5*ticksPerSecond, 226.80)
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)
	x.emit = func(Sample) error { return sinkFull }

	if err := x.maybeEmit(); !errors.Is(err, sinkFull) {
		t.Fatalf("maybeEmit error = %v, want %v", err, sinkFull)
	}
}

// Emission never repeats a second it already wrote, whatever order the entity
// updates arrive in. maybeEmit runs on EVERY entity update — thousands per
// second — so without this the positions file would be one duplicate per
// update rather than one sample per second.
func TestMaybeEmitIsIdempotentWithinOneSecond(t *testing.T) {
	x := newClock(6804, 226.80)
	x.heroID[0], x.track[0] = 14, aliveAt(120, 130)

	var count int
	x.emit = func(Sample) error { count++; return nil }
	for i := 0; i < 50; i++ {
		if err := x.maybeEmit(); err != nil {
			t.Fatalf("maybeEmit: %v", err)
		}
	}
	if count != 1 {
		t.Errorf("50 entity updates inside one second emitted %d samples, want 1", count)
	}
}
