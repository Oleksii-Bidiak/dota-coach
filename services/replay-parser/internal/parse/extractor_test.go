package parse

import (
	"strings"
	"testing"

	"github.com/dotabuff/manta"
)

// A scripted match, which is what this file is for.
//
// Until the `entity` seam existed the whole extractor — hero identity,
// ownership, the grid transform, the §D refusal — could only be exercised by
// running a real `.dem`. That is not a durable test: a replay dies inside 57
// days and cannot be re-requested (ADR-0013), so the parser's evidence had an
// expiry date while the code did not. These fixtures are the same events as
// committed data.
//
// Every property name and every width below is the one the production code
// reads, so a rename in Valve's schema still has to be discovered against a
// real replay — this proves the LOGIC, not the schema. That division is
// deliberate and is why the fixtures use float32 where the wire does.

type fakeEntity struct {
	class  string
	index  int32
	serial int32
	props  map[string]any
}

func (f fakeEntity) Get(name string) any { return f.props[name] }
func (f fakeEntity) GetString(name string) (string, bool) {
	value, ok := f.props[name].(string)
	return value, ok
}
func (f fakeEntity) GetClassName() string { return f.class }
func (f fakeEntity) GetIndex() int32      { return f.index }
func (f fakeEntity) GetSerial() int32     { return f.serial }

// The measured horn of the probe match (NetTick 6804 == m_flGameStartTime
// 226.80), reused so the fixtures and the clock tests speak the same numbers.
const (
	hornTick      = 6804
	hornStartTime = 226.80
)

type scriptedMatch struct {
	t         *testing.T
	x         *extractor
	samples   []Sample
	resources []ResourceSample
}

func newScriptedMatch(t *testing.T) *scriptedMatch {
	t.Helper()
	match := &scriptedMatch{t: t, x: &extractor{
		parser:      &manta.Parser{NetTick: hornTick},
		lastEmitted: -1,
		ownership:   newOwnershipCollector(),
	}}
	for i := range match.x.selectedIndex {
		match.x.selectedIndex[i] = -1
	}
	match.x.emit = func(s Sample) error {
		match.samples = append(match.samples, s)
		return nil
	}
	// Collected rather than left nil, and that is not tidiness: `maybeEmit`
	// calls this the moment a fixture's hero update carries a resource
	// property, so a nil here would turn the next test that adds `m_iHealth`
	// to `hero()` into a panic in production code that is fine.
	match.x.emitResource = func(s ResourceSample) error {
		match.resources = append(match.resources, s)
		return nil
	}
	return match
}

// at moves the match clock to a whole second past the horn.
func (m *scriptedMatch) at(second int) *scriptedMatch {
	m.x.parser.NetTick = uint32(hornTick + second*ticksPerSecond)
	return m
}

func (m *scriptedMatch) send(e entity) *scriptedMatch {
	m.t.Helper()
	if err := m.x.onEntity(e); err != nil {
		m.t.Fatalf("onEntity: %v", err)
	}
	return m
}

func gameRules() fakeEntity {
	return fakeEntity{class: "CDOTAGamerulesProxy", index: 1, props: map[string]any{
		"m_pGameRules.m_flGameStartTime": float32(hornStartTime),
	}}
}

// playerResource names heroes by slot: slot -> (heroId, hero entity handle).
func playerResource(slots map[int]struct{ heroID, handle uint32 }) fakeEntity {
	props := map[string]any{}
	for slot, value := range slots {
		props[slotKey(slot, "m_nSelectedHeroID")] = int32(value.heroID)
		props[slotKey(slot, "m_hSelectedHero")] = value.handle
	}
	return fakeEntity{class: "CDOTA_PlayerResource", index: 2, props: props}
}

func slotKey(slot int, field string) string {
	return "m_vecPlayerTeamData." + [...]string{
		"0000", "0001", "0002", "0003", "0004", "0005", "0006", "0007", "0008", "0009",
	}[slot] + "." + field
}

func hero(class string, index int32, cellX, cellY uint32, vecX, vecY float32) fakeEntity {
	return fakeEntity{class: class, index: index, props: map[string]any{
		"m_iTeamNum":              uint32(2),
		"CBodyComponent.m_cellX":  cellX,
		"CBodyComponent.m_cellY":  cellY,
		"CBodyComponent.m_vecX":   vecX,
		"CBodyComponent.m_vecY":   vecY,
		"m_lifeState":             uint32(0),
		"m_hReplicatingOtherHero": nil,
	}}
}

// The whole pipeline in one fixture: the horn arrives, PlayerResource names two
// heroes and the entities they own, both move, and two seconds of samples come
// out on the STRATZ grid. Before the seam this required a 56 MB download.
func TestAScriptedMatchProducesGriddedSamples(t *testing.T) {
	const pudgeEntity, lionEntity = 40, 41
	match := newScriptedMatch(t)
	// Strategy phase first, horn second — the order a replay actually has.
	// PlayerResource and the hero entities exist well before 0:00 and emission
	// is gated on startTime, so nothing comes out until the horn sets it.
	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: pudgeEntity},
		1: {heroID: 26, handle: lionEntity},
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 64, 0)).
		send(hero("CDOTA_Unit_Hero_Lion", lionEntity, 70, 180, 0, 0)).
		send(gameRules()).
		at(1).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 129, 128, 0, 0))

	// grid = cell + vec/128 − 1, the measured +127 origin.
	want := []Sample{
		{TimeSeconds: 0, HeroID: 14, X: 127.5, Y: 127},
		{TimeSeconds: 0, HeroID: 26, X: 69, Y: 179},
		{TimeSeconds: 1, HeroID: 14, X: 128, Y: 127},
		{TimeSeconds: 1, HeroID: 26, X: 69, Y: 179},
	}
	if len(match.samples) != len(want) {
		t.Fatalf("got %d samples, want %d: %+v", len(match.samples), len(want), match.samples)
	}
	for i := range want {
		if match.samples[i] != want[i] {
			t.Errorf("sample %d = %+v, want %+v", i, match.samples[i], want[i])
		}
	}
}

// A gap, pinned rather than fixed, and found by writing the fixture above.
//
// maybeEmit advances `lastEmitted` for every second it crosses whether or not
// anything was emitted, so a horn that arrives before ANY hero entity has been
// seen consumes second 0 and the match starts at second 1. Real replays do not
// reach it — hero entities and PlayerResource update continuously through the
// strategy phase, thousands of times before 0:00, so the tracks are always
// populated by the time m_flGameStartTime lands.
//
// It is pinned because the reason it is safe lives in the REPLAY, not in the
// code: nothing here would notice if that stopped being true, and the symptom
// would be one missing second at the start of every match — far too small to
// see in an agreement percentage, and exactly the size of the 1-second errors
// this parser has already produced once (see matchClock).
func TestTheHornBeforeAnyHeroCostsSecondZero(t *testing.T) {
	const pudgeEntity = 40
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(playerResource(map[int]struct{ heroID, handle uint32 }{
			0: {heroID: 14, handle: pudgeEntity},
		})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0))

	if len(match.samples) != 0 {
		t.Fatalf("got %d samples, want 0 — the gap this test documents is gone, "+
			"which is an improvement: delete it and say so", len(match.samples))
	}
	if match.x.lastEmitted != 0 {
		t.Errorf("lastEmitted = %d, want 0 — second 0 was consumed by the horn",
			match.x.lastEmitted)
	}
}

// The illusion case ADR-0016's calibration match could not source cleanly.
// An illusion carries the hero's class and its own entity index, so only the
// PlayerResource handle tells them apart — and if it did not, an illusion's
// position would be emitted as the hero's, which is unfalsifiable downstream.
func TestAnIllusionNeverMovesTheHero(t *testing.T) {
	const pudgeEntity, illusionEntity = 40, 77
	match := newScriptedMatch(t)
	illusion := hero("CDOTA_Unit_Hero_Pudge", illusionEntity, 60, 60, 0, 0)
	illusion.props["m_hReplicatingOtherHeroModel"] = uint32(pudgeEntity)

	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: pudgeEntity},
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(gameRules()).
		send(illusion)

	if len(match.samples) != 1 {
		t.Fatalf("got %d samples, want 1: %+v", len(match.samples), match.samples)
	}
	if match.samples[0].X != 127 || match.samples[0].Y != 127 {
		t.Errorf("hero sits at (%v, %v) — the illusion at cell 60 moved it",
			match.samples[0].X, match.samples[0].Y)
	}
	if match.x.fallbackSamples != 0 {
		t.Errorf("an illusion reached the unvalidated fallback %d time(s)",
			match.x.fallbackSamples)
	}
}

// A hero entity seen BEFORE PlayerResource resolves through m_iPlayerID, which
// illusions and clones share. SPEC-0037 §D makes Extract refuse the whole match
// when this happens, so the counter is the trigger for that refusal — and this
// is the only place it is ever exercised, because a replay that reaches it
// would be a replay we refuse to parse.
func TestAHeroBeforePlayerResourceCountsAsUnvalidated(t *testing.T) {
	match := newScriptedMatch(t)
	early := hero("CDOTA_Unit_Hero_Pudge", 40, 128, 128, 0, 0)
	early.props["m_iPlayerID"] = int32(0)

	match.send(gameRules()).send(early)

	if match.x.fallbackSamples == 0 {
		t.Fatal("the m_iPlayerID fallback was taken but not counted — Extract " +
			"would ship samples it has no way to trust")
	}
}

// PlayerResource hands out a full Source 2 handle; only its low 14 bits are the
// entity index. `handleIndexMask` is one of the two constants in this module
// with no measurement behind it (the other is `invalidHandle`), so its
// behaviour is at least pinned: a handle with serial bits set must still find
// its hero.
func TestSelectedHeroHandleIsMaskedToAnEntityIndex(t *testing.T) {
	const pudgeEntity = 40
	const handleWithSerialBits = pudgeEntity | (7 << 14)
	match := newScriptedMatch(t)
	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: handleWithSerialBits},
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(gameRules())

	if len(match.samples) != 1 {
		t.Fatalf("got %d samples, want 1 — the handle did not mask to entity %d: %+v",
			len(match.samples), pudgeEntity, match.samples)
	}
	if match.x.fallbackSamples != 0 {
		t.Errorf("resolved through the unvalidated fallback %d time(s)",
			match.x.fallbackSamples)
	}
}

// The two constants this module asserts without measuring, made falsifiable.
//
// A wrong mask does not throw and does not trip the §D counter — it silently
// drops every hero and writes an EMPTY positions file with exit 0, which is a
// valid shape the store banks and the detectors read as "nobody moved". This
// simulates it by naming a handle no entity carries.
func TestAHandleThatDecodesToNoEntityRefusesTheMatch(t *testing.T) {
	const pudgeEntity = 40
	match := newScriptedMatch(t)
	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: 9999}, // decodes to an index nothing uses
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(gameRules())

	if len(match.samples) != 0 {
		t.Fatalf("got %d samples from a hero that was never matched", len(match.samples))
	}
	if match.x.fallbackSamples != 0 {
		t.Fatal("the §D counter fired — this test no longer simulates the silent case")
	}
	err := match.x.verifyHandleDecoding()
	if err == nil {
		t.Fatal("an empty position stream passed as a successful parse")
	}
	if !strings.Contains(err.Error(), "handleIndexMask") {
		t.Errorf("refusal = %q, want it to name the constant that failed", err)
	}
}

func TestAWorkingHandleDecodePassesTheCheck(t *testing.T) {
	const pudgeEntity = 40
	match := newScriptedMatch(t)
	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: pudgeEntity},
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(gameRules())

	if err := match.x.verifyHandleDecoding(); err != nil {
		t.Fatalf("a sound decode was refused: %v", err)
	}
}

// A replay whose PlayerResource named nobody has nothing to check, and must
// not be refused on that basis — the dump modes parse such streams on purpose.
func TestTheHandleCheckStaysSilentWhenNoHeroWasNamed(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules())

	if err := match.x.verifyHandleDecoding(); err != nil {
		t.Fatalf("a match with no named heroes was refused: %v", err)
	}
}

// `invalidHandle` is Source 2's "no entity". A slot carrying it has not picked
// yet, and registering index 16777215&0x3fff would claim a real entity index
// for a hero nobody selected.
func TestAnInvalidSelectedHeroHandleClaimsNoSlot(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(playerResource(map[int]struct{ heroID, handle uint32 }{
			0: {heroID: 14, handle: invalidHandle},
		}))

	if got := match.x.selectedIndex[0]; got != -1 {
		t.Errorf("slot 0 claimed entity index %d from an invalid handle", got)
	}
}

// An update that carries no cell keeps the last known position rather than
// dropping the hero from the stream. Position updates are not networked every
// tick, so treating a cell-less update as "gone" would punch holes in a stream
// the region finders read as absence.
func TestAnUpdateWithoutACellKeepsTheLastKnownPosition(t *testing.T) {
	const pudgeEntity = 40
	match := newScriptedMatch(t)
	cellless := fakeEntity{class: "CDOTA_Unit_Hero_Pudge", index: pudgeEntity,
		props: map[string]any{"m_iTeamNum": uint32(2)}}

	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: pudgeEntity},
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(gameRules()).
		at(1).
		send(cellless)

	if len(match.samples) != 2 {
		t.Fatalf("got %d samples, want 2: %+v", len(match.samples), match.samples)
	}
	if match.samples[1].X != 127 || match.samples[1].Y != 127 {
		t.Errorf("second 1 = (%v, %v), want the last known (127, 127)",
			match.samples[1].X, match.samples[1].Y)
	}
}

// A dead hero stops emitting and starts again on respawn, which is what makes
// our stream comparable with STRATZ's (it pauses its own capture on death) and
// is the rule the diff's dead-window exclusion leans on.
func TestADeadHeroStopsEmittingAndResumesOnRespawn(t *testing.T) {
	const pudgeEntity = 40
	match := newScriptedMatch(t)
	dead := hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)
	dead.props["m_lifeState"] = uint32(1)

	match.send(playerResource(map[int]struct{ heroID, handle uint32 }{
		0: {heroID: 14, handle: pudgeEntity},
	})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(gameRules()).
		at(1).send(dead).
		at(2).send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0))

	seconds := make([]int, 0, len(match.samples))
	for _, sample := range match.samples {
		seconds = append(seconds, sample.TimeSeconds)
	}
	if len(seconds) != 2 || seconds[0] != 0 || seconds[1] != 2 {
		t.Errorf("emitted seconds %v, want [0 2] — second 1 was spent dead", seconds)
	}
}

// The ownership census runs off the same callback, on every non-hero entity.
// Serial matters: Source 2 recycles entity indices, and a ward recast at the
// same index has to count as a second unit — counting by index alone reported
// one instance for twenty.
func TestOwnershipCountsRecycledIndicesAsDistinctUnits(t *testing.T) {
	const pudgeEntity = 40
	ward := func(serial int32) fakeEntity {
		return fakeEntity{class: "CDOTA_BaseNPC_Creature", index: 90, serial: serial,
			props: map[string]any{
				"m_hOwnerNPC":   uint32(pudgeEntity),
				"m_szUnitLabel": "ward",
				"m_iTeamNum":    uint32(2),
			}}
	}
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(playerResource(map[int]struct{ heroID, handle uint32 }{
			0: {heroID: 14, handle: pudgeEntity},
		})).
		send(hero("CDOTA_Unit_Hero_Pudge", pudgeEntity, 128, 128, 0, 0)).
		send(ward(1)).send(ward(1)).send(ward(2))

	owned := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)
	if len(owned) != 1 {
		t.Fatalf("resolved %d owned classes, want 1: %+v", len(owned), owned)
	}
	if owned[0].OwnerHeroID != 14 {
		t.Errorf("owner = hero %d, want 14", owned[0].OwnerHeroID)
	}
	if owned[0].Instances != 2 {
		t.Errorf("instances = %d, want 2 (one index, two serials)", owned[0].Instances)
	}
	if owned[0].Label != "ward" {
		t.Errorf("label = %q, want %q", owned[0].Label, "ward")
	}
}

// A unit owned by something that is not one of the ten heroes falls out of the
// census. A courier's m_hOwnerEntity points at the player controller, which is
// why widening the handle lookup to both fields stayed safe.
func TestOwnershipDropsUnitsOwnedByANonHero(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(playerResource(map[int]struct{ heroID, handle uint32 }{
			0: {heroID: 14, handle: 40},
		})).
		send(hero("CDOTA_Unit_Hero_Pudge", 40, 128, 128, 0, 0)).
		send(fakeEntity{class: "CDOTA_Unit_Courier", index: 91, serial: 1,
			props: map[string]any{"m_hOwnerEntity": uint32(999)}})

	if owned := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID); len(owned) != 0 {
		t.Errorf("resolved %d owned classes from a non-hero owner, want 0: %+v",
			len(owned), owned)
	}
}
