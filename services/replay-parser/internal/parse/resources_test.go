package parse

import (
	"testing"

	"github.com/dotabuff/manta"
)

// The Phase 1.1 Tier A stream, and above all PITFALL 3 — settled by
// measurement rather than by assumption.
//
// `onHero` returns early when an update carries no
// `CBodyComponent.m_cellX`/`m_cellY` («position not in this update»). That gate
// was written for a position-only extractor and was never exercised against a
// use case where a NON-position field is the one that matters on a tick. If
// Source 2 ever sends a resource-only delta for a hero entity, reads placed
// BELOW that gate would be silently skipped — and the failure would arrive as
// staleness, not as a crash: health that updates at a lower apparent rate than
// position, on a corpus nobody can re-parse once the replay expires.
//
// The reads therefore sit ABOVE the gate, and these tests are what pins them
// there. Case (b) is the one that fails the moment somebody moves them back.
//
// **No `go test` result from this file is claimed as local proof.** Smart App
// Control blocks `go test` and `gofmt` on the operator machine
// non-deterministically (`services/replay-parser/README.md` § Tests); the unit
// gate is CI's `go` job on `ubuntu-latest`. `go build` and `go vet` are the
// local sample and do run.

const resourceHeroEntity = 40

// newResourceExtractor gives slot 0 a resolved hero entity, so `onHero` can be
// driven directly without replaying a `CDOTA_PlayerResource` update first.
func newResourceExtractor(t *testing.T) *extractor {
	t.Helper()
	x := &extractor{
		parser:      &manta.Parser{NetTick: hornTick},
		startTime:   hornStartTime,
		lastEmitted: -1,
		ownership:   newOwnershipCollector(),
		emit:        func(Sample) error { return nil },
	}
	for i := range x.selectedIndex {
		x.selectedIndex[i] = -1
	}
	x.selectedIndex[0] = resourceHeroEntity
	x.heroID[0] = 14
	return x
}

// heroUpdate builds one `CDOTA_Unit_Hero_*` entity update carrying exactly the
// properties named — which is the whole point: an update that omits a property
// is how a partial delta is expressed, and `fakeEntity.Get` answers nil for it
// exactly as manta does.
func heroUpdate(props map[string]any) fakeEntity {
	return fakeEntity{
		class: "CDOTA_Unit_Hero_Pudge",
		index: resourceHeroEntity,
		props: props,
	}
}

// A full update: position, life state and all four resource properties, the
// shape the wire is believed to send most of the time.
func fullHeroUpdate() fakeEntity {
	return heroUpdate(map[string]any{
		"m_iTeamNum":             uint32(2),
		"CBodyComponent.m_cellX": uint32(128),
		"CBodyComponent.m_cellY": uint32(128),
		"CBodyComponent.m_vecX":  float32(64),
		"CBodyComponent.m_vecY":  float32(0),
		"m_lifeState":            uint32(0),
		"m_iHealth":              int32(1200),
		"m_iMaxHealth":           int32(2200),
		"m_flMana":               float32(300.5),
		"m_flMaxMana":            float32(825),
		// Phase 1.1 swing two. `m_iHeroFacetKey` is given as a genuine `uint64`
		// because that is what the wire type is — a fixture of `int32` would
		// agree with a read that had used `getInt` and truncated.
		"m_iCurrentLevel":  int32(7),
		"m_iCurrentXP":     int32(3620),
		"m_iAbilityPoints": int32(1),
		"m_iHeroFacetKey":  uint64(60129542144),
		// Plan 04 (01.3-04). Genuine `float32` values, MEASURED on
		// CDOTA_Unit_Hero_Broodmother in docs/generated/replay-schema.json —
		// a fixture typed float64 would agree with a read that used the wrong
		// coercion. `-1` is deliberate, in the SPEC-0050 `slot: 10` tradition:
		// no meaning is claimed for it, and no bound may ever delete it.
		"m_flPhysicalArmorValue":     float32(-1),
		"m_flMagicalResistanceValue": float32(25),
	})
}

// (a) The ordinary case: one update carrying both kinds of field records both.
func TestOnHeroRecordsPositionAndResourcesFromOneUpdate(t *testing.T) {
	x := newResourceExtractor(t)

	x.onHero(fullHeroUpdate())

	got := x.track[0]
	if !got.seen || !got.resourcesSeen {
		t.Fatalf("seen = %v, resourcesSeen = %v, want both true", got.seen, got.resourcesSeen)
	}
	// grid = cell + vec/128 − 1, the measured +127 origin.
	if got.x != 127.5 || got.y != 127 {
		t.Errorf("position = (%v, %v), want (127.5, 127)", got.x, got.y)
	}
	if got.health != 1200 || got.maxHealth != 2200 {
		t.Errorf("health = %d/%d, want 1200/2200", got.health, got.maxHealth)
	}
	if got.mana != 300.5 || got.maxMana != 825 {
		t.Errorf("mana = %v/%v, want 300.5/825", got.mana, got.maxMana)
	}
	if got.level != 7 || got.xp != 3620 || got.abilityPoints != 1 {
		t.Errorf("level investment = %d/%d/%d, want 7/3620/1",
			got.level, got.xp, got.abilityPoints)
	}
	if got.facetKey != "60129542144" {
		t.Errorf("facetKey = %q, want %q — a uint64 read through the wrong "+
			"coercion loses digits silently", got.facetKey, "60129542144")
	}
	if got.physicalArmor != -1 || got.magicalResistance != 25 {
		t.Errorf("armour/resistance = %v/%v, want -1/25", got.physicalArmor, got.magicalResistance)
	}
}

// (b) PITFALL 3 itself. A hero update carrying the resource properties and NO
// `CBodyComponent.m_cellX`/`m_cellY` still updates the cached resources.
//
// This is the regression the early-return would otherwise cause, and it is the
// entire reason the reads sit above it. Move them below and this test fails
// while every other test in the package still passes — which is precisely the
// shape of failure the research warned would otherwise be invisible.
func TestOnHeroRecordsResourcesOnAPositionQuietUpdate(t *testing.T) {
	x := newResourceExtractor(t)
	x.onHero(fullHeroUpdate())

	// The delta: health and mana moved, nothing about position was sent.
	x.onHero(heroUpdate(map[string]any{
		"m_iHealth": int32(340),
		"m_flMana":  float32(12),
	}))

	got := x.track[0]
	if got.health != 340 {
		t.Errorf("health = %d after a position-quiet update, want 340 — the "+
			"resource read is below the position early-return again", got.health)
	}
	if got.mana != 12 {
		t.Errorf("mana = %v after a position-quiet update, want 12", got.mana)
	}
	// The maxima were absent from THIS update, so they keep their last real
	// reading rather than being overwritten with a zero.
	if got.maxHealth != 2200 || got.maxMana != 825 {
		t.Errorf("maxima = %d/%v, want 2200/825 — an absent property overwrote "+
			"a real observation", got.maxHealth, got.maxMana)
	}
	// And the position is untouched, which is what the early-return is FOR.
	if got.x != 127.5 || got.y != 127 {
		t.Errorf("position = (%v, %v), want the cached (127.5, 127)", got.x, got.y)
	}
}

// (b2) The same pitfall, one field group over, and it is NOT redundant with
// (b): a level-up is the archetypal position-quiet update. Experience arrives
// when a creep dies, not when the hero moves, so reads placed below the
// position gate would drop precisely the ticks where the level CHANGED and
// keep every tick where it did not — a stream that is stale exactly at the
// instants it is about.
//
// Case (b) would still pass with the level reads below the gate, because it
// only sends health and mana. This one is what fails.
func TestOnHeroRecordsLevelInvestmentOnAPositionQuietUpdate(t *testing.T) {
	x := newResourceExtractor(t)
	x.onHero(fullHeroUpdate())

	// A level-up: the level, the experience and the freshly-earned point moved,
	// nothing about position was sent.
	x.onHero(heroUpdate(map[string]any{
		"m_iCurrentLevel":  int32(8),
		"m_iCurrentXP":     int32(4400),
		"m_iAbilityPoints": int32(2),
	}))

	got := x.track[0]
	if got.level != 8 || got.xp != 4400 || got.abilityPoints != 2 {
		t.Errorf("level investment = %d/%d/%d after a position-quiet update, "+
			"want 8/4400/2 — the level read is below the position early-return",
			got.level, got.xp, got.abilityPoints)
	}
	// Absent from THIS update, so it keeps its last real reading rather than
	// being overwritten with an empty string.
	if got.facetKey != "60129542144" {
		t.Errorf("facetKey = %q, want the cached %q — an absent property "+
			"overwrote a real observation", got.facetKey, "60129542144")
	}
	if got.x != 127.5 || got.y != 127 {
		t.Errorf("position = (%v, %v), want the cached (127.5, 127)", got.x, got.y)
	}
}

// (b3) A level of 1 and an ability-point count of 0 are REAL readings, and they
// are the pair every hero carries at 0:00 — so they are exactly what a
// `.positive()`, an `omitempty` or a falsy check would each delete on its own.
//
// The second half is the one that would otherwise be invisible: the four level
// reads must NOT set `resourcesSeen`. If they did, a level-only update on a
// hero whose health the wire has never shown would emit a row reading
// `health: 0, maxHealth: 0` — a hero standing at zero health with a zero
// maximum, which is a fabricated observation of the exact kind `resources.go`
// says this stream never produces.
func TestOnHeroTreatsLevelOneAndZeroPointsAsRealAndNeverCreatesARow(t *testing.T) {
	x := newResourceExtractor(t)

	x.onHero(heroUpdate(map[string]any{
		"m_iCurrentLevel":  int32(1),
		"m_iCurrentXP":     int32(0),
		"m_iAbilityPoints": int32(0),
		"m_iHeroFacetKey":  uint64(528280977408),
	}))

	got := x.track[0]
	if got.level != 1 {
		t.Errorf("level = %d, want 1 — a level of 1 is a real reading", got.level)
	}
	if got.facetKey != "528280977408" {
		t.Errorf("facetKey = %q, want %q", got.facetKey, "528280977408")
	}
	if got.resourcesSeen {
		t.Error("a level-only update set resourcesSeen — the row gate now lets " +
			"a hero with no observed health emit health: 0, maxHealth: 0")
	}
}

// (b4) Plan 04 (01.3-04), the same pitfall one field group over again: an
// update carrying ONLY the two mitigation floats, with no cell and no health,
// still updates the cached armour and resistance. Reads placed below the
// position gate would drop precisely the ticks that carry an armour or
// resistance delta with nothing else attached.
func TestOnHeroRecordsArmorAndResistanceOnAPositionQuietUpdate(t *testing.T) {
	x := newResourceExtractor(t)
	x.onHero(fullHeroUpdate())

	// The delta: armour and resistance moved, nothing about position or health
	// was sent.
	x.onHero(heroUpdate(map[string]any{
		"m_flPhysicalArmorValue":     float32(4.5),
		"m_flMagicalResistanceValue": float32(30),
	}))

	got := x.track[0]
	if got.physicalArmor != 4.5 {
		t.Errorf("physicalArmor = %v after a position-quiet update, want 4.5 — "+
			"the read is below the position early-return again", got.physicalArmor)
	}
	if got.magicalResistance != 30 {
		t.Errorf("magicalResistance = %v after a position-quiet update, want 30",
			got.magicalResistance)
	}
	// Health and the position are untouched — the delta carried neither.
	if got.health != 1200 || got.maxHealth != 2200 {
		t.Errorf("health = %d/%d, want the cached 1200/2200", got.health, got.maxHealth)
	}
	if got.x != 127.5 || got.y != 127 {
		t.Errorf("position = (%v, %v), want the cached (127.5, 127)", got.x, got.y)
	}
}

// (b5) The prohibition made executable: an update carrying ONLY the two
// mitigation floats on a hero whose health the wire has never shown must NOT
// set `resourcesSeen` — otherwise the parser would emit a row reading
// `health: 0, maxHealth: 0`, a fabricated observation of exactly the kind
// `resources.go` says this stream never produces.
func TestOnHeroArmorOnlyUpdateNeverCreatesARow(t *testing.T) {
	x := newResourceExtractor(t)

	x.onHero(heroUpdate(map[string]any{
		"m_flPhysicalArmorValue":     float32(-1),
		"m_flMagicalResistanceValue": float32(25),
	}))

	got := x.track[0]
	if got.physicalArmor != -1 || got.magicalResistance != 25 {
		t.Errorf("armour/resistance = %v/%v, want -1/25", got.physicalArmor, got.magicalResistance)
	}
	if got.resourcesSeen {
		t.Error("an armour/resistance-only update set resourcesSeen — the row " +
			"gate now lets a hero with no observed health emit health: 0, maxHealth: 0")
	}
}

// (c) The mirror, and the guard on the other half of the same edit: a hero
// update carrying position and NO resource properties leaves the cached
// resource values intact rather than zeroing them.
//
// The way this breaks is a one-word change — assigning `x.track[p]` as a whole
// struct literal in the position branch, which is what the code did before this
// stream existed. Every field the literal does not name silently resets.
func TestOnHeroKeepsCachedResourcesThroughAPositionOnlyUpdate(t *testing.T) {
	x := newResourceExtractor(t)
	x.onHero(fullHeroUpdate())

	x.onHero(heroUpdate(map[string]any{
		"m_iTeamNum":             uint32(2),
		"CBodyComponent.m_cellX": uint32(129),
		"CBodyComponent.m_cellY": uint32(128),
		"CBodyComponent.m_vecX":  float32(0),
		"CBodyComponent.m_vecY":  float32(0),
		"m_lifeState":            uint32(0),
	}))

	got := x.track[0]
	if got.x != 128 {
		t.Fatalf("position x = %v, want 128 — the update under test did not land", got.x)
	}
	if got.health != 1200 || got.maxHealth != 2200 {
		t.Errorf("health = %d/%d after a position-only update, want the cached "+
			"1200/2200 — a whole-struct assignment is resetting the resources",
			got.health, got.maxHealth)
	}
	if got.mana != 300.5 || got.maxMana != 825 {
		t.Errorf("mana = %v/%v after a position-only update, want the cached "+
			"300.5/825", got.mana, got.maxMana)
	}
	if !got.resourcesSeen {
		t.Error("resourcesSeen was reset by a position-only update — the stream " +
			"would go silent for this slot for the rest of the match")
	}
}

func collectResources(t *testing.T, x *extractor) []ResourceSample {
	t.Helper()
	var got []ResourceSample
	x.emit = func(Sample) error { return nil }
	x.emitResource = func(s ResourceSample) error {
		got = append(got, s)
		return nil
	}
	if err := x.maybeEmit(); err != nil {
		t.Fatalf("maybeEmit: %v", err)
	}
	return got
}

func aliveWithResources(x, y float64) heroTrack {
	track := aliveAt(x, y)
	track.health, track.maxHealth = 1200, 2200
	track.mana, track.maxMana = 300.5, 825
	track.resourcesSeen = true
	// Phase 1.1 swing two, on the shared fixture so every emission test below
	// carries the level columns rather than agreeing with an emitter that
	// silently dropped them. The facet key is a real one from the parse of
	// 8916184747 and it is 12 digits: a `float64` round-trip would survive it,
	// which is why the assertion in (d) compares the STRING.
	track.level, track.xp, track.abilityPoints = 7, 3620, 1
	track.facetKey = "60129542144"
	// Plan 04 (01.3-04), on the same shared-fixture logic: every emission test
	// below carries the two mitigation floats rather than agreeing with an
	// emitter that silently dropped them. The MEASURED pair from
	// CDOTA_Unit_Hero_Broodmother.
	track.physicalArmor, track.magicalResistance = -1, 25
	return track
}

// (d) The absence-over-fabrication contract at the emission edge: a slot whose
// resources the wire never showed emits NO ROW, rather than a row of zeroes
// that would read downstream as a hero standing at 0 health with 0 maximum.
//
// The second half is the anti-vacuity one and it is not decoration: the first
// assertion passes just as well against an emitter that was never wired up at
// all.
func TestMaybeEmitSkipsASlotWhoseResourcesWereNeverObserved(t *testing.T) {
	unobserved := newClock(hornTick, hornStartTime)
	unobserved.heroID[0], unobserved.track[0] = 14, aliveAt(120, 130)

	if got := collectResources(t, unobserved); len(got) != 0 {
		t.Errorf("emitted %d resource rows for a slot with no observed "+
			"resources, want none: %+v", len(got), got)
	}

	observed := newClock(hornTick, hornStartTime)
	observed.heroID[0], observed.track[0] = 14, aliveWithResources(120, 130)

	got := collectResources(t, observed)
	want := []ResourceSample{
		{
			TimeSeconds: 0, HeroID: 14,
			Health: 1200, MaxHealth: 2200, Mana: 300.5, MaxMana: 825,
			Level: 7, XP: 3620, AbilityPoints: 1, FacetKey: "60129542144",
			PhysicalArmor: -1, MagicalResistance: 25,
		},
	}
	if len(got) != 1 || got[0] != want[0] {
		t.Errorf("emitted %+v, want %+v", got, want)
	}
	// Stated separately from the struct comparison above, because that
	// comparison would still pass if BOTH sides were the zero value — which is
	// exactly what happens when the emit site forgets to carry a field. This
	// asserts the digits arrived, not merely that the two sides agree.
	if got[0].FacetKey != "60129542144" {
		t.Errorf("emitted facetKey %q, want %q — the emit site is not carrying "+
			"the field, or a coercion lost digits", got[0].FacetKey, "60129542144")
	}
}

// (e) The corpse-rejection contract, pinned on THIS stream rather than only on
// the positions — the same case table `TestMaybeEmitSkipsHeroesThatCannotBePlaced`
// carries, with resources observed on every one so nothing passes because the
// row was skipped for the other reason.
//
// This is what the `contract.json` `$comment` means by «corpse rejection is
// free by construction»: the rows share one guard, so a consumer never has to
// re-derive a staleness rule for resources.
func TestMaybeEmitSkipsResourceRowsForHeroesThatCannotBePlaced(t *testing.T) {
	dead := aliveWithResources(120, 130)
	dead.alive = false
	unseen := aliveWithResources(120, 130)
	unseen.seen = false

	cases := map[string]struct {
		heroID int32
		track  heroTrack
	}{
		"dead":            {14, dead},
		"never seen":      {14, unseen},
		"no hero in slot": {0, aliveWithResources(120, 130)},
		"negative heroID": {-1, aliveWithResources(120, 130)},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			x := newClock(hornTick, hornStartTime)
			x.heroID[0], x.track[0] = test.heroID, test.track
			if got := collectResources(t, x); len(got) != 0 {
				t.Errorf("emitted %d resource rows, want none: %+v", len(got), got)
			}
		})
	}
}

// (f) The cadence claim the `contract.json` `$comment` makes, as an assertion
// rather than as prose: the two streams come out of ONE loop, so a match in
// which every alive hero has been observed produces exactly as many resource
// rows as positional ones. Measured on a real replay in the same task
// (8916184747: 25,778 against 25,778); pinned here so it survives the replay.
func TestResourceRowsRideTheSameCadenceAsPositions(t *testing.T) {
	x := newClock(hornTick+3*ticksPerSecond, hornStartTime)
	x.heroID[0], x.track[0] = 14, aliveWithResources(120, 130)
	x.heroID[1], x.track[1] = 8, aliveWithResources(70, 180)

	var positions []Sample
	var resources []ResourceSample
	x.emit = func(s Sample) error {
		positions = append(positions, s)
		return nil
	}
	x.emitResource = func(s ResourceSample) error {
		resources = append(resources, s)
		return nil
	}
	if err := x.maybeEmit(); err != nil {
		t.Fatalf("maybeEmit: %v", err)
	}

	if len(positions) != 8 || len(resources) != 8 {
		t.Fatalf("positions %d, resources %d, want 8 each (4 seconds × 2 heroes)",
			len(positions), len(resources))
	}
	for i := range positions {
		if positions[i].TimeSeconds != resources[i].TimeSeconds ||
			positions[i].HeroID != resources[i].HeroID {
			t.Errorf("row %d: position %+v against resource %+v — the two streams "+
				"are no longer aligned second-for-second", i, positions[i], resources[i])
		}
	}
}
