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
	t          *testing.T
	x          *extractor
	samples    []Sample
	resources  []ResourceSample
	ownedUnits []OwnedUnitSample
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
	// SPEC-0086 Task 2 (01.3-09). Collected on emitResource's own terms and
	// for its own stated reason: a nil here would turn the next fixture that
	// owns a unit into a panic in production code that is fine.
	match.x.emitOwnedUnit = func(s OwnedUnitSample) error {
		match.ownedUnits = append(match.ownedUnits, s)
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

// remove drives a DELETION from a fixture — `retire`, then `maybeEmit` on
// retire's own terms, mirroring positions.go's real wiring: `x.onEntity(e)`
// runs first in production and is not repeated here, since every existing
// caller of `remove` has already `send`-ed the entity it is now deleting.
func (m *scriptedMatch) remove(e entity) *scriptedMatch {
	m.t.Helper()
	m.x.ownership.retire(e)
	if err := m.x.maybeEmit(); err != nil {
		m.t.Fatalf("maybeEmit after remove: %v", err)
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

// --- SPEC-0086 Task 2 (01.3-09): the live-ownership view --------------------

// ownedUnitFixture builds a generic hero-owned non-hero entity, on ward()'s
// own shape, with the two extra knobs the live view reads: `hasLifeState`
// (whether m_lifeState is present on this update at all) and `lifeState`
// (its value when it is) — the `resourcesSeen` discipline made explicit.
func ownedUnitFixture(index, serial int32, owner uint32, class, label string, hasLifeState bool, lifeState uint32) fakeEntity {
	props := map[string]any{
		"m_hOwnerNPC":   owner,
		"m_szUnitLabel": label,
		"m_iTeamNum":    uint32(2),
	}
	if hasLifeState {
		props["m_lifeState"] = lifeState
	}
	return fakeEntity{class: class, index: index, serial: serial, props: props}
}

// twoHeroMatch sets up a match with two named, alive, seen heroes, ready for
// ownership fixtures to be sent against.
func twoHeroMatch(t *testing.T, heroAEntity, heroBEntity int32) *scriptedMatch {
	t.Helper()
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(playerResource(map[int]struct{ heroID, handle uint32 }{
			0: {heroID: 14, handle: uint32(heroAEntity)},
			1: {heroID: 26, handle: uint32(heroBEntity)},
		})).
		send(hero("CDOTA_Unit_Hero_Pudge", heroAEntity, 128, 128, 0, 0)).
		send(hero("CDOTA_Unit_Hero_Lion", heroBEntity, 128, 128, 0, 0))
	return match
}

func aggregateOwners(owned []OwnedUnit) map[int32]bool {
	owners := map[int32]bool{}
	for _, u := range owned {
		owners[u.OwnerHeroID] = true
	}
	return owners
}

// A unit whose owner handle CHANGES moves in the live view: counted for the
// NEW owner and no longer for the old, from the second the change is
// observed — while the AGGREGATE keeps counting it for BOTH, because that is
// what the aggregate has always meant. This is also the test that matters
// most: the aggregate must not regress silently under the live-view
// bookkeeping.
func TestALiveUnitMovesWhenItsOwnerChangesAndTheAggregateCountsBoth(t *testing.T) {
	const heroA, heroB int32 = 40, 41
	match := twoHeroMatch(t, heroA, heroB)

	creep := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "enchanted_creep", false, 0)
	match.send(creep)
	if got := match.x.ownership.ownedAt(heroA); len(got) != 1 {
		t.Fatalf("owner A owns %d live units, want 1: %+v", len(got), got)
	}
	if got := match.x.ownership.ownedAt(heroB); len(got) != 0 {
		t.Fatalf("owner B already owns %d live units before the switch", len(got))
	}

	creep.props["m_hOwnerNPC"] = uint32(heroB)
	match.send(creep)

	if got := match.x.ownership.ownedAt(heroA); len(got) != 0 {
		t.Fatalf("owner A still owns %d live units after the switch: %+v", len(got), got)
	}
	if got := match.x.ownership.ownedAt(heroB); len(got) != 1 {
		t.Fatalf("owner B owns %d live units, want 1: %+v", len(got), got)
	}

	owned := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)
	owners := aggregateOwners(owned)
	if !owners[14] || !owners[26] {
		t.Fatalf("aggregate lost an owner after the live view moved the unit: %+v", owned)
	}
}

// `retire` (the EntityOpDeleted path) drops an identity from the live view
// ONLY — the aggregate still counts it, because a unit leaving the match for
// good does not retroactively un-happen its aggregate membership.
func TestRetireDropsFromTheLiveViewOnlyAndTheAggregateIsUnchanged(t *testing.T) {
	const heroA int32 = 40
	match := twoHeroMatch(t, heroA, 41)
	creep := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0)
	match.send(creep)
	before := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)

	match.remove(creep)

	if got := match.x.ownership.ownedAt(heroA); len(got) != 0 {
		t.Errorf("retire did not drop the unit from the live view: %+v", got)
	}
	after := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)
	if !aggregateOwners(after)[14] || len(before) != len(after) {
		t.Errorf("retire changed the aggregate: before %+v, after %+v", before, after)
	}
}

// An ORDINARY update — what an `EntityOpLeft` without `EntityOpDeleted` looks
// like from `observe`'s own perspective, since `observe` is never told which
// op fired — does NOT retire a live unit. Only `retire` (wired to
// `EntityOpDeleted` in positions.go) and the two branches inside `observe`
// itself (a wire-dead unit, an invalidated owner handle) ever remove one.
func TestAnOrdinaryUpdateDoesNotRetireALiveUnit(t *testing.T) {
	const heroA int32 = 40
	match := twoHeroMatch(t, heroA, 41)
	creep := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0)
	match.send(creep)
	match.send(creep) // the same update again — no op-flag ever reaches observe

	if got := match.x.ownership.ownedAt(heroA); len(got) != 1 {
		t.Fatalf("an ordinary repeat update changed live ownership: %+v", got)
	}
}

// An owner handle that stops resolving — invalid on THIS update, having been
// valid before — retires the identity from the live view only. The aggregate
// already counted it under its last valid owner and is unaffected.
func TestAnInvalidatedOwnerHandleRetiresFromTheLiveViewOnly(t *testing.T) {
	const heroA int32 = 40
	match := twoHeroMatch(t, heroA, 41)
	creep := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0)
	match.send(creep)
	before := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)

	invalidated := creep
	invalidated.props = map[string]any{
		"m_hOwnerNPC": uint32(invalidHandle),
		"m_iTeamNum":  uint32(2),
	}
	match.send(invalidated)

	if got := match.x.ownership.ownedAt(heroA); len(got) != 0 {
		t.Errorf("an invalidated owner handle left the unit live: %+v", got)
	}
	after := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)
	if !aggregateOwners(after)[14] || len(before) != len(after) {
		t.Errorf("invalidating the owner handle changed the aggregate: before %+v, after %+v", before, after)
	}
}

// A unit the wire has SHOWN dead (m_lifeState != 0) is dropped from the live
// view. The aggregate already counted it — deliberately: it belonged to this
// owner at some point in the match, which is what the aggregate has always
// meant, and death does not un-happen that.
func TestAWireObservedDeadUnitIsDroppedFromTheLiveView(t *testing.T) {
	const heroA int32 = 40
	match := twoHeroMatch(t, heroA, 41)
	creep := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0)
	match.send(creep)
	before := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)

	dead := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", true, 1)
	match.send(dead)

	if got := match.x.ownership.ownedAt(heroA); len(got) != 0 {
		t.Errorf("a wire-dead unit stayed live: %+v", got)
	}
	after := match.x.ownership.resolve(match.x.selectedIndex, match.x.heroID)
	if !aggregateOwners(after)[14] || len(before) != len(after) {
		t.Errorf("a death changed the aggregate: before %+v, after %+v", before, after)
	}
}

// A unit whose `m_lifeState` the wire has NEVER shown is counted — absence is
// not death, and inventing a death is the mistake this repo does not make.
func TestANeverObservedLifeStateStaysLive(t *testing.T) {
	const heroA int32 = 40
	match := twoHeroMatch(t, heroA, 41)
	// hasLifeState=false on every send — the wire never carries the property.
	creep := ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0)
	match.send(creep).send(creep).send(creep)

	if got := match.x.ownership.ownedAt(heroA); len(got) != 1 {
		t.Errorf("a unit with no observed life state was dropped: %+v", got)
	}
}

// A dead hero emits NO `OwnedUnitSample` rows at all, without any code in
// this stream testing for death — the outer corpse-rejection guard
// `maybeEmit` already applies to positions/resources/item-state is the only
// test, and this stream inherits it for free.
func TestADeadHeroEmitsNoOwnedUnitSamples(t *testing.T) {
	const heroA int32 = 40
	match := newScriptedMatch(t)
	match.send(gameRules()).
		send(playerResource(map[int]struct{ heroID, handle uint32 }{
			0: {heroID: 14, handle: uint32(heroA)},
		})).
		send(hero("CDOTA_Unit_Hero_Pudge", heroA, 128, 128, 0, 0)).
		send(ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0))

	// Second 1: hero still alive, creep still live -> a row must come out.
	match.at(1).send(ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "", false, 0))
	if len(match.ownedUnits) == 0 {
		t.Fatalf("no owned-unit sample emitted while the hero was alive and owned a live unit")
	}
	for _, s := range match.ownedUnits {
		if s.TimeSeconds != 1 {
			t.Fatalf("unexpected sample at second %d before the hero died: %+v", s.TimeSeconds, s)
		}
	}

	// Second 2: the hero dies. The creep is STILL live in the ownership
	// collector, but no sample may come out — the outer guard is the only
	// test this stream relies on.
	dead := hero("CDOTA_Unit_Hero_Pudge", heroA, 128, 128, 0, 0)
	dead.props["m_lifeState"] = uint32(1)
	match.at(2).send(dead)

	for _, s := range match.ownedUnits {
		if s.TimeSeconds == 2 {
			t.Fatalf("a dead hero emitted an owned-unit sample: %+v", s)
		}
	}
}

// A hero who owns nothing emits no row for that second — `ownedAt` returns
// nil and the emit loop is a no-op, never an empty marker row.
func TestAHeroWhoOwnsNothingEmitsNoRow(t *testing.T) {
	match := twoHeroMatch(t, 40, 41)
	if len(match.ownedUnits) != 0 {
		t.Fatalf("emitted %d owned-unit samples for heroes owning nothing: %+v",
			len(match.ownedUnits), match.ownedUnits)
	}
}

// Two parses of one replay must produce the same bytes: `ownedAt` sorts by
// class then identity, so two owned classes come out in a fixed order
// regardless of map iteration.
func TestOwnedAtOrdersDeterministicallyByClassThenIdentity(t *testing.T) {
	const heroA int32 = 40
	o := newOwnershipCollector()
	o.observe(ownedUnitFixture(91, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "b", false, 0))
	o.observe(ownedUnitFixture(90, 1, uint32(heroA), "CDOTA_BaseNPC_Creep_Neutral", "a", false, 0))
	o.observe(ownedUnitFixture(92, 1, uint32(heroA), "CDOTA_BaseNPC_Additive", "c", false, 0))

	got := o.ownedAt(heroA)
	if len(got) != 3 {
		t.Fatalf("got %d refs, want 3: %+v", len(got), got)
	}
	// "CDOTA_BaseNPC_Additive" sorts before "CDOTA_BaseNPC_Creep_Neutral";
	// within the Creep_Neutral pair, identity(index 90) sorts before identity
	// (index 91), since the index occupies the high bits.
	wantClasses := []string{"CDOTA_BaseNPC_Additive", "CDOTA_BaseNPC_Creep_Neutral", "CDOTA_BaseNPC_Creep_Neutral"}
	for i, want := range wantClasses {
		if got[i].Class != want {
			t.Errorf("ref %d class = %q, want %q (full: %+v)", i, got[i].Class, want, got)
		}
	}
	if got[1].UnitID >= got[2].UnitID {
		t.Errorf("within one class, identities are not ascending: %+v", got[1:])
	}

	// Deterministic across repeated calls, not just within one.
	got2 := o.ownedAt(heroA)
	for i := range got {
		if got[i] != got2[i] {
			t.Fatalf("ownedAt is not stable across calls: %+v vs %+v", got, got2)
		}
	}
}
