// Package parse extracts per-second hero position samples from a Source 2
// Dota 2 replay via dotabuff/manta (SPEC-0033 Stage 1).
//
// Post-match replay files only — no network, no game-client contact
// (fair-play invariant; the manta addition passed the Amber review before
// its first parse, recorded in the SPEC-0033 probe report).
package parse

import (
	"errors"
	"fmt"
	"io"
	"math"
	"sort"
	"strings"

	"github.com/dotabuff/manta"

	"dotacoach/replay-parser/internal/grid"
)

// Sample is one hero-second, already on the STRATZ playback grid — the
// exact shape SPEC-0033 pins: {timeSeconds, heroId, x, y}.
type Sample struct {
	TimeSeconds int     `json:"timeSeconds"`
	HeroID      int32   `json:"heroId"`
	X           float64 `json:"x"`
	Y           float64 `json:"y"`
}

const (
	playerSlots = 10
	// Source 2 "no entity" handle value: a REAL hero carries it in
	// m_hReplicatingOtherHeroModel; illusions carry the replicated
	// hero's handle instead.
	invalidHandle = 16777215
	// Low bits of a Source 2 entity handle are the entity index.
	handleIndexMask = 0x3fff
)

// Result carries what one parse learned that is neither a position sample nor
// a creep death — facts ABOUT the match rather than events in it.
type Result struct {
	OwnedUnits []OwnedUnit `json:"ownedUnits"`
}

type heroTrack struct {
	x, y  float64
	alive bool
	seen  bool
}

// Ticks per second of Dota's server clock. MEASURED on the probe replay
// (2026-08-04): at the first post-horn gamerules update, NetTick=6804 and
// m_flGameStartTime=226.80 — NetTick/30 = 226.80 exactly. This build no
// longer networks m_fGameTime at all (verified by --dump-clock); the clock
// is NetTick minus the pause accounting gamerules keeps in ticks.
const ticksPerSecond = 30

type extractor struct {
	parser *manta.Parser
	emit   func(Sample) error

	heroID        [playerSlots]int32
	selectedIndex [playerSlots]int32 // entity index of m_hSelectedHero; -1 until known
	heroClass     [playerSlots]string
	heroTeam      [playerSlots]uint32
	track         [playerSlots]heroTrack
	ownership     *ownershipCollector

	// Cached gamerules state — the clock inputs. Gamerules updates are no
	// longer guaranteed every tick (m_fGameTime is gone), so emission is
	// driven from EVERY entity update against parser.NetTick instead.
	startTime      float64 // m_flGameStartTime; 0 until the horn
	pausedTicks    int64   // m_nTotalPausedTicks
	pauseStartTick int64   // m_nPauseStartTick
	paused         bool    // m_bGamePaused

	lastEmitted int

	// Seconds attributed to a hero through the UNVALIDATED fallback in
	// slotFor. SPEC-0037 §D requires the parser to refuse rather than emit for
	// such a match: the fallback reads m_iPlayerID, which illusions and clones
	// also carry, so a sample resolved that way may belong to the wrong unit
	// and nothing downstream could tell.
	fallbackSamples int
}

// Extract streams the replay and calls emitSample once per ALIVE hero per
// integer second of match clock (0:00 = the horn, matching STRATZ playback
// time). Samples arrive in ascending time order; within one second, in
// player-slot order. Dead heroes emit nothing — mirroring STRATZ's
// pause-on-death, which is what the diff's dead-window rule (SPEC-0033
// Stage 1.4) leans on.
//
// emitCreepDeath receives the hero-credited unit deaths of the same match,
// after the samples, in combat-log order. Both streams come out of ONE manta
// pass on purpose: a second pass would double a per-match cost the acquisition
// loop pays 149 times.
//
// The Result is returned even when the error is non-nil: a withheld creep
// stream still leaves the ownership census true, and it is the evidence for
// WHY the stream was withheld.
func Extract(
	r io.Reader,
	emitSample func(Sample) error,
	emitCreepDeath func(CreepDeath) error,
) (Result, error) {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return Result{}, fmt.Errorf("manta: %w", err)
	}
	x := &extractor{
		parser:      parser,
		emit:        emitSample,
		lastEmitted: -1,
		ownership:   newOwnershipCollector(),
	}
	for i := range x.selectedIndex {
		x.selectedIndex[i] = -1
	}
	creeps := &creepCollector{parser: parser, clock: x}
	creeps.register()
	parser.OnEntity(x.onEntity)
	if err := parser.Start(); err != nil {
		return Result{}, err
	}
	result := Result{OwnedUnits: x.ownership.resolve(x.selectedIndex, x.heroID)}
	// SPEC-0037 §D: refuse the match rather than ship samples whose hero
	// attribution rests on a branch nothing has validated. Failing here is
	// deliberately worse for coverage and better for trust — a wrong position
	// silently attributed to the wrong unit is unfalsifiable downstream, while
	// a refused match is a visible gap the operator can act on.
	if x.fallbackSamples > 0 {
		return result, fmt.Errorf(
			"refusing to emit: %d sample(s) resolved a hero through the unvalidated "+
				"m_iPlayerID fallback (PlayerResource not yet seen). That field is shared "+
				"with illusions and clones, so the attribution cannot be trusted",
			x.fallbackSamples,
		)
	}
	creeps.probe(heroIDByName(x.heroClass, x.heroID))
	// Every killer the hero map could not place gets one more chance: it may be
	// a unit one of them owns — the bear that made 285 last hits under a name
	// PlayerResource never lists, or the summons that make up the 76
	// hero-matches measured to be missing 25+ last hits.
	creeps.attributeOwned(result.OwnedUnits, x.teamByHeroID())
	// Only a killer the LOG CALLS A HERO can withhold the stream. Everything
	// else left over is a creep that killed a creep — expected, silent, dropped
	// by flush. Reading this the other way is what would break now that the
	// collector buffers the whole match.
	if unresolved := creeps.unattributedHeroes(); len(unresolved) > 0 {
		// Same posture as the §D refusal above — an event credited to hero 0 is
		// a wrong attribution nothing downstream can catch, and the decode
		// table §F builds from these would inherit it — but scoped to the
		// stream it actually concerns.
		//
		// The samples are already emitted and correct: an unresolvable creep
		// ATTACKER says nothing about hero positions. Failing the whole match
		// here would discard the tier-3 positions this spec exists for, over a
		// stream that is a side effect of it, and on a match the acquisition
		// loop cannot get back once the replay expires.
		return result, fmt.Errorf("%w: %s", ErrCreepDeathsUnavailable,
			formatUnresolved(unresolved))
	}
	return result, creeps.flush(emitCreepDeath)
}

// teamByHeroID inverts the slot arrays for the owner lookup, skipping slots
// whose hero or team never arrived.
func (x *extractor) teamByHeroID() map[int32]uint32 {
	teams := make(map[int32]uint32, playerSlots)
	for p := 0; p < playerSlots; p++ {
		if x.heroID[p] > 0 && x.heroTeam[p] > 0 {
			teams[x.heroID[p]] = x.heroTeam[p]
		}
	}
	return teams
}

func (x *extractor) onEntity(e *manta.Entity, _ manta.EntityOp) error {
	class := e.GetClassName()
	switch {
	case class == "CDOTAGamerulesProxy":
		x.cacheGameRules(e)
	case class == "CDOTA_PlayerResource":
		x.onPlayerResource(e)
	case strings.HasPrefix(class, "CDOTA_Unit_Hero_"):
		x.onHero(e)
	default:
		// Every other entity is a candidate hero-owned unit. The collector
		// answers that in two property reads, so no class filter is needed —
		// and none is wanted: naming the classes that may be owned is exactly
		// the hardcoded knowledge `m_hOwnerNPC` makes unnecessary.
		x.ownership.observe(e)
	}
	// Every entity update advances the clock check: hero entities update
	// near-continuously, so per-second emission never stalls even when
	// gamerules stays quiet.
	return x.maybeEmit()
}

func (x *extractor) cacheGameRules(e *manta.Entity) {
	if v, ok := getFloat(e, "m_pGameRules.m_flGameStartTime"); ok {
		x.startTime = v
	}
	if v, ok := getInt(e, "m_pGameRules.m_nTotalPausedTicks"); ok {
		x.pausedTicks = v
	}
	if v, ok := getInt(e, "m_pGameRules.m_nPauseStartTick"); ok {
		x.pauseStartTick = v
	}
	if v, ok := getBool(e, "m_pGameRules.m_bGamePaused"); ok {
		x.paused = v
	}
}

func (x *extractor) onPlayerResource(e *manta.Entity) {
	for p := 0; p < playerSlots; p++ {
		if id, ok := getInt(e, fmt.Sprintf("m_vecPlayerTeamData.%04d.m_nSelectedHeroID", p)); ok && id > 0 {
			x.heroID[p] = int32(id)
		}
		if h, ok := getUint(e, fmt.Sprintf("m_vecPlayerTeamData.%04d.m_hSelectedHero", p)); ok && h != invalidHandle {
			x.selectedIndex[p] = int32(h & handleIndexMask)
		}
	}
}

func (x *extractor) onHero(e *manta.Entity) {
	p := x.slotFor(e)
	if p < 0 {
		return
	}
	// Recorded before the position check, which returns early on updates that
	// carry no cell: the class name is what ties this slot's heroId to the name
	// the combat log spells its kills with (heroIDByName), and the team is what
	// narrows an owned unit's attacker to one side's owners.
	x.heroClass[p] = e.GetClassName()
	if team, ok := getUint(e, "m_iTeamNum"); ok {
		x.heroTeam[p] = uint32(team)
	}
	cellX, okX := getUint(e, "CBodyComponent.m_cellX")
	cellY, okY := getUint(e, "CBodyComponent.m_cellY")
	if !okX || !okY {
		return // position not in this update — keep the last known one
	}
	vecX, _ := getFloat(e, "CBodyComponent.m_vecX")
	vecY, _ := getFloat(e, "CBodyComponent.m_vecY")
	life, _ := getUint(e, "m_lifeState")
	x.track[p] = heroTrack{
		x:     grid.FromCell(cellX, vecX),
		y:     grid.FromCell(cellY, vecY),
		alive: life == 0,
		seen:  true,
	}
}

// slotFor pins the REAL hero for a slot. Primary: the entity index
// PlayerResource says the player selected (m_hSelectedHero) — immune to
// illusions AND to clones sharing m_iPlayerID. Fallback (before
// PlayerResource is seen): m_iPlayerID on a non-illusion.
func (x *extractor) slotFor(e *manta.Entity) int {
	idx := e.GetIndex()
	for p := 0; p < playerSlots; p++ {
		if x.selectedIndex[p] == idx {
			return p
		}
	}
	if h, ok := getUint(e, "m_hReplicatingOtherHeroModel"); ok && h != invalidHandle {
		return -1 // an illusion
	}
	if p, ok := getInt(e, "m_iPlayerID"); ok && p >= 0 && p < playerSlots && x.selectedIndex[p] < 0 {
		// UNVALIDATED path — counted so Extract can refuse the whole match.
		// ADR-0016 never exercised it, and it cannot distinguish a hero from
		// its own illusions or clones, which share m_iPlayerID.
		x.fallbackSamples++
		return int(p)
	}
	return -1
}

// matchClock is the current second of MATCH clock (0:00 = the horn), the one
// definition both emitted streams use. Game time freezes during a pause while
// NetTick keeps running: subtract accumulated paused ticks, and inside a live
// pause pin the clock to the tick the pause began on.
func (x *extractor) matchClock() int {
	effectiveTicks := int64(x.parser.NetTick) - x.pausedTicks
	if x.paused {
		effectiveTicks = x.pauseStartTick - x.pausedTicks
	}
	return int(math.Floor(float64(effectiveTicks)/ticksPerSecond - x.startTime))
}

func (x *extractor) maybeEmit() error {
	if x.startTime <= 0 {
		// Pre-horn samples are dropped. The reason first written here — "STRATZ
		// playback time starts at the horn too" — is FALSE, measured 2026-08-05:
		// the vendor carries samples from −89 s, the strategy window before the
		// horn. So this is a real asymmetry, not a matching choice.
		//
		// The behaviour stays, because SPEC-0037 §E measured what it costs:
		// trimming both sources to the shared span moves the finding-flip rate
		// from 4.66% to 4.58%, and the gap explains 14 of 406 differing rotation
		// runs. Keeping it is a decision with a number behind it; the old comment
		// was a decision with a wrong fact behind it.
		return nil
	}
	// Second s is emitted the moment the clock crosses s — START-of-second
	// sampling. Measured on the probe match against mid-second (s+0.5):
	// start-of-second P50 0.81 / agreement 95.57%, mid-second P50 1.26 /
	// 94.65%, and the offset sweep turned asymmetric — STRATZ captures its
	// sample near the START of the labeled second, so this convention is
	// the measured match, not a guess.
	target := x.matchClock()
	for x.lastEmitted < target {
		x.lastEmitted++
		for p := 0; p < playerSlots; p++ {
			t := x.track[p]
			if !t.seen || !t.alive || x.heroID[p] <= 0 {
				continue
			}
			sample := Sample{
				TimeSeconds: x.lastEmitted,
				HeroID:      x.heroID[p],
				X:           t.x,
				Y:           t.y,
			}
			if err := x.emit(sample); err != nil {
				return err
			}
		}
	}
	return nil
}

// --- numeric coercion -------------------------------------------------------
// manta returns properties as whatever width the wire used, and widths move
// between game builds. Coercing here keeps the extractor honest about
// presence (ok=false only when the property is truly absent) without
// caring about representation.

func getUint(e *manta.Entity, name string) (uint64, bool) {
	switch v := e.Get(name).(type) {
	case uint64:
		return v, true
	case uint32:
		return uint64(v), true
	case int32:
		if v >= 0 {
			return uint64(v), true
		}
	case int64:
		if v >= 0 {
			return uint64(v), true
		}
	}
	return 0, false
}

func getInt(e *manta.Entity, name string) (int64, bool) {
	switch v := e.Get(name).(type) {
	case int64:
		return v, true
	case int32:
		return int64(v), true
	case uint32:
		return int64(v), true
	case uint64:
		if v <= math.MaxInt64 {
			return int64(v), true
		}
	}
	return 0, false
}

func getFloat(e *manta.Entity, name string) (float64, bool) {
	switch v := e.Get(name).(type) {
	case float32:
		return float64(v), true
	case float64:
		return v, true
	}
	return 0, false
}

func getBool(e *manta.Entity, name string) (bool, bool) {
	if v, ok := e.Get(name).(bool); ok {
		return v, true
	}
	return false, false
}

// --- dump mode ---------------------------------------------------------------

var errDumpDone = errors.New("dump complete")

// DumpClock settles where the game clock lives in THIS build — written when
// the first sighting of CDOTAGamerulesProxy carried m_flGameStartTime but no
// m_fGameTime. Cheap by construction: candidate paths are probed with
// e.Get() on gamerules updates only (a full e.Map() scan of every update
// runs for tens of minutes on a 100 MB demo — measured, killed). Once the
// horn has sounded (m_flGameStartTime > 0) it reports each candidate's
// value, plus a full one-time key dump of the gamerules entity so a renamed
// clock field is visible by eye, then stops.
func DumpClock(r io.Reader, w io.Writer) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}
	candidates := []string{
		"m_pGameRules.m_fGameTime",
		"m_pGameRules.m_flGameTime",
		"m_fGameTime",
		"m_flGameTime",
	}
	updates := 0
	parser.OnEntity(func(e *manta.Entity, _ manta.EntityOp) error {
		if e.GetClassName() != "CDOTAGamerulesProxy" {
			return nil
		}
		updates++
		start, ok := getFloat(e, "m_pGameRules.m_flGameStartTime")
		if !ok || start <= 0 {
			return nil // pre-horn — the clock question only matters after it
		}
		fmt.Fprintf(w, "gamerules update #%d, m_flGameStartTime=%.2f, NetTick=%d (NetTick/30=%.2f)\n",
			updates, start, parser.NetTick, float64(parser.NetTick)/30)
		for _, path := range candidates {
			if v, ok := getFloat(e, path); ok {
				fmt.Fprintf(w, "  %s = %.2f\n", path, v)
			} else {
				fmt.Fprintf(w, "  %s = ABSENT\n", path)
			}
		}
		fmt.Fprintln(w, "\nall gamerules keys at this update:")
		keys := make([]string, 0)
		for key, value := range e.Map() {
			keys = append(keys, fmt.Sprintf("  %s = %v (%T)", key, value, value))
		}
		sort.Strings(keys)
		for _, line := range keys {
			fmt.Fprintln(w, line)
		}
		return errDumpDone
	})
	err = parser.Start()
	if err != nil && errors.Is(err, errDumpDone) {
		return nil
	}
	if err == nil {
		fmt.Fprintf(w, "horn never seen: m_flGameStartTime stayed ≤ 0 across %d gamerules updates\n", updates)
	}
	return err
}

// Dump prints the property keys (with values and wire types) the extractor
// relies on, as they appear in THIS replay — the mechanical field-name check
// SPEC-0033 asks for before wiring, because property names move between game
// builds. Stops after the first sighting of each of the three entity kinds.
func Dump(r io.Reader, w io.Writer) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}
	pending := map[string][]string{
		"CDOTAGamerulesProxy":  {"Time"},
		"CDOTA_PlayerResource": {"m_nSelectedHeroID", "m_hSelectedHero", "m_iPlayerSteamID"},
		"hero":                 {"m_cell", "m_vec", "m_lifeState", "m_iPlayerID", "m_hReplicatingOtherHeroModel"},
	}
	parser.OnEntity(func(e *manta.Entity, _ manta.EntityOp) error {
		class := e.GetClassName()
		kind := class
		if strings.HasPrefix(class, "CDOTA_Unit_Hero_") {
			kind = "hero"
		}
		needles, wanted := pending[kind]
		if !wanted {
			return nil
		}
		delete(pending, kind)
		fmt.Fprintf(w, "\n## %s (%s)\n", kind, class)
		keys := make([]string, 0)
		for key, value := range e.Map() {
			for _, needle := range needles {
				if strings.Contains(key, needle) {
					keys = append(keys, fmt.Sprintf("%s = %v (%T)", key, value, value))
					break
				}
			}
		}
		sort.Strings(keys)
		for _, line := range keys {
			fmt.Fprintln(w, " ", line)
		}
		if len(pending) == 0 {
			return errDumpDone
		}
		return nil
	})
	err = parser.Start()
	if err != nil && errors.Is(err, errDumpDone) {
		return nil
	}
	return err
}
