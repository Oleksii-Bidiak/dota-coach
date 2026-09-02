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
	"strconv"
	"strings"
	"time"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"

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
	/**
	 * Buyer names no hero of this match matched, so their purchases were
	 * dropped (SPEC-0042 §A). Reported rather than counted silently: an empty
	 * list is the claim "every purchase found its player", and a non-empty one
	 * names what to go look at.
	 */
	UnresolvedItemBuyers []string `json:"unresolvedItemBuyers,omitempty"`
	/**
	 * The same for item USES (SPEC-0044 §A), and it is expected to be
	 * NON-EMPTY on a healthy parse — couriers and summons use items too, and
	 * they belong to no hero's build. The list is reported anyway: what it
	 * names is the difference between "a courier dropped a gem" and "a hero
	 * this parse could not place", and only a reader who sees the names can
	 * tell those apart.
	 */
	UnresolvedItemUsers []string `json:"unresolvedItemUsers,omitempty"`
	/**
	 * Phase 1.1 Tier B. Whether the handle-to-entity resolution this parse
	 * performed is TRUE, audited against derivations that share no arithmetic
	 * with it — reported rather than assumed, on the same terms as the two
	 * unresolved lists above: a zero disagreement count is the CLAIM «every
	 * handle agreed», and a non-zero one names the classes to go look at.
	 * Absent on a parse that read no slots at all.
	 */
	PossessionJoin *PossessionJoin `json:"possessionJoin,omitempty"`
}

// extractOptions holds Extract's OPTIONAL behavior — today, just the census
// writer (Task 1, 01.3-10, D-10). Unexported: callers configure it only
// through the ExtractOption constructors below, never by field access.
type extractOptions struct {
	census          io.Writer
	censusReplay    string
	censusContainer string
}

// ExtractOption configures Extract's optional behavior. A func rather than a
// struct literal so `Extract` can grow a trailing `opts ...ExtractOption`
// parameter — variadic, so every EXISTING call site and every existing test
// compiles unchanged, which is the property that makes the fold reviewable
// against a thirteen-parameter signature (Task 1, 01.3-10).
type ExtractOption func(*extractOptions)

// WithCensus registers the census collector on the SAME parser.Start() pass
// Extract already runs, instead of a second read over the replay stream
// (Task 1, 01.3-10, D-10 — "a replay stream cannot be read twice",
// censusjson.go's own docstring). The document is built and written to w
// AFTER parser.Start() returns, whenever Start() itself returned nil —
// INCLUDING when the creep stream is later withheld: the census describes
// what the WIRE carried, while the creep verdict is a statement about OUR
// attribution, and withholding the census on exactly the matches whose
// ownership was ambiguous would bias the accumulated inventory toward the
// matches this parser already understands.
func WithCensus(w io.Writer, replay, container string) ExtractOption {
	return func(o *extractOptions) {
		o.census = w
		o.censusReplay = replay
		o.censusContainer = container
	}
}

// MessageSinks are the message-layer emitters (01.5-02, D-01) — a single
// struct parameter on Extract, in FloorSinks's own shape and for its own
// stated reason: Extract already carries thirteen positional emit funcs
// (FloorSinks folded eleven more into one parameter already), and growing
// the positional list further is the "diff nobody can review" FloorSinks's
// own doc comment names. 01.5-04's game-event stream (D-02) joins this SAME
// struct rather than opening a third one, exactly as planned when
// EmitMatchMetadataPlayer was added. withDefaults fills every nil field
// with a no-op, mirroring FloorSinks.withDefaults(), so Extract's body
// never has to nil-check a field of this struct directly (the
// pre-withDefaults value is what the caller-asked-or-not check above reads
// instead).
type MessageSinks struct {
	EmitMatchMetadataPlayer func(MatchMetadataPlayer) error
	// 01.5-04 (D-02). The dynamic key→value game-events stream —
	// gameevents.go's GameEventCollector.
	EmitGameEvent func(GameEvent) error
}

func (s MessageSinks) withDefaults() MessageSinks {
	if s.EmitMatchMetadataPlayer == nil {
		s.EmitMatchMetadataPlayer = func(MatchMetadataPlayer) error { return nil }
	}
	if s.EmitGameEvent == nil {
		s.EmitGameEvent = func(GameEvent) error { return nil }
	}
	return s
}

type heroTrack struct {
	x, y  float64
	alive bool
	seen  bool

	// Phase 1.1 Tier A. The hero's own resources, cached the same way the
	// position is — and `resourcesSeen` is not a convenience: it is what keeps
	// «the wire said 0» apart from «the wire said nothing», exactly as
	// `goldSeen` and `rankSeen` do below. A hero at 0 health is a real reading;
	// a slot whose resources were never observed must emit no row at all.
	health, maxHealth int32
	mana, maxMana     float64
	resourcesSeen     bool

	// Phase 1.1 swing two — the hero's LEVEL INVESTMENT, cached on exactly the
	// same terms as the resources above: an absent property leaves the previous
	// reading untouched.
	//
	// These four deliberately do NOT set `resourcesSeen`, and the asymmetry is
	// the contract rather than an oversight. `resourcesSeen` decides whether the
	// ROW exists at all, and a row's health and mana are its primary payload; a
	// level-only update on a hero whose health the wire has never shown would
	// otherwise emit `health: 0, maxHealth: 0` — a fabricated reading of exactly
	// the kind `resources.go` says this stream must never produce. So level
	// rides an EXISTING row and never creates one.
	//
	// `facetKey` is a string because `m_iHeroFacetKey` is a `uint64` (see
	// `ResourceSample.FacetKey`); `""` is «never arrived», which is why it is
	// not a number with a companion bool.
	level, xp, abilityPoints int32
	facetKey                 string

	// Plan 04 (01.3-04, SPEC-0086 §4) — the mitigation view's two missing
	// inputs, cached on exactly the same terms as the level-investment group
	// above: an absent property leaves the previous reading untouched, and
	// neither sets `resourcesSeen`. A row must never be created by an update
	// that carried only these two — the parser would otherwise emit a health
	// of zero it never observed, exactly the fabricated reading `resources.go`
	// forbids in writing.
	physicalArmor, magicalResistance float64

	// Phase 1.1 Tier B. The hero's two handle ARRAYS, cached exactly as the
	// resources above are — an absent property leaves the previous handle
	// untouched — and resolved to entities only at emit time. Caching the
	// resolved ENTITIES here instead would be the prohibited snapshot: Source 2
	// recycles an index, so a handle must be resolved at the moment of read.
	//
	// Both arrays start at `invalidHandle` rather than at Go's zero value,
	// which is set in `Extract`: handle 0 decodes to entity index 0, so a
	// zero-valued array would claim every hero holds 25 items pointing at
	// whatever entity 0 happens to be.
	itemHandles    [heroItemSlots]uint32
	abilityHandles [heroAbilitySlots]uint32
	slotsSeen      bool
}

// Ticks per second of Dota's server clock. MEASURED on the probe replay
// (2026-08-04): at the first post-horn gamerules update, NetTick=6804 and
// m_flGameStartTime=226.80 — NetTick/30 = 226.80 exactly. This build no
// longer networks m_fGameTime at all (verified by --dump-clock); the clock
// is NetTick minus the pause accounting gamerules keeps in ticks.
const ticksPerSecond = 30

// The furthest a match clock may run before the tick stream is judged corrupt
// rather than long. Six hours: the longest professional Dota game on record is
// under four, and our own corpus tops out near one.
const maxMatchSeconds = 6 * 60 * 60

type extractor struct {
	parser *manta.Parser
	emit   func(Sample) error
	// Phase 1.1 Tier A — the resource stream, emitted from the SAME flush loop
	// as `emit` above, one row per alive hero per second.
	emitResource func(ResourceSample) error
	// Phase 1.1 Tier B — possession and readiness, off the same flush loop
	// again, so a corpse never carries an inventory.
	emitItemState func(ItemStateSample) error
	// SPEC-0085 (01.3-06). The static-descriptor half of the same stream,
	// drained and emitted BEFORE emitItemState on every flush — a sample
	// referencing a ref that has not been written yet is a dangling reference
	// a truncated run would leave behind.
	emitItemStateDescriptor func(SlotDescriptor) error
	// SPEC-0086 Task 2 (01.3-09). The time-aware ownership stream, off the
	// same flush loop again — corpse rejection free by construction, on
	// emitItemState's own terms.
	emitOwnedUnit func(OwnedUnitSample) error

	heroID        [playerSlots]int32
	selectedIndex [playerSlots]int32 // entity index of m_hSelectedHero; -1 until known
	heroClass     [playerSlots]string
	heroTeam      [playerSlots]uint32
	track         [playerSlots]heroTrack
	ownership     *ownershipCollector
	possession    *possessionTable

	// SPEC-0050 §A. ELEVEN slots, because m_vecPlayerData is a different array
	// from the m_vecPlayerTeamData the four arrays above index — and `rankSeen`
	// is not a convenience: it is what keeps «the wire said 0» apart from «the
	// wire said nothing», which a zero-valued array alone cannot express.
	rankTier [playerDataSlots]int32
	rankSeen [playerDataSlots]bool

	// SPEC-0067 §A. TEN slots, filled from a THIRD array — `m_vecDataTeam`,
	// five per team entity — and `goldSeen` earns its place the same way
	// `rankSeen` does: the first reading of a slot is a BASELINE, not a step, so
	// «this counter has never been read» and «this counter reads 0» must stay
	// apart or every player's first death would be invented.
	goldLast [playerSlots]int32
	goldSeen [playerSlots]bool
	goldLost []GoldLostStep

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

	// Hero updates resolved through the PRIMARY path — the entity index
	// decoded out of m_hSelectedHero. It exists to make `handleIndexMask` and
	// `invalidHandle` falsifiable; see verifyHandleDecoding.
	primaryMatches int
}

// verifyHandleDecoding turns the two least-evidenced constants in this module
// into a measured invariant.
//
// `invalidHandle` and `handleIndexMask` are asserted Source 2 facts with no
// measurement behind them, and everything rests on them: hero identity, the
// ownership census, and therefore the whole creep attribution. Every other
// constant here names the match and the date it was measured on; these two
// name nothing.
//
// What makes them dangerous is the SHAPE of their failure. A wrong mask puts a
// wrong-but-non-negative index in selectedIndex, so slotFor's primary loop
// never matches — and the m_iPlayerID fallback does not fire either, because
// its guard is `selectedIndex[p] < 0`. slotFor returns -1, every hero is
// silently dropped, and the parse ends with exit 0 and an EMPTY positions
// file. Zero positions is a valid shape: the store banks it, zod accepts it,
// and the detectors read it as a match where nobody moved.
//
// So the check is the one thing the failure cannot fake: if PlayerResource
// named any hero at all, at least one hero entity must have been found through
// the handle. Global rather than per-slot on purpose — it catches the
// catastrophic case with no risk of refusing a real match over one odd slot.
func (x *extractor) verifyHandleDecoding() error {
	named := 0
	for p := 0; p < playerSlots; p++ {
		if x.selectedIndex[p] >= 0 {
			named++
		}
	}
	if named == 0 || x.primaryMatches > 0 {
		return nil
	}
	return fmt.Errorf(
		"refusing to emit: PlayerResource named %d hero entities and not one was "+
			"found in the entity stream — invalidHandle (%d) or handleIndexMask "+
			"(%#x) no longer decodes this build's m_hSelectedHero, and the samples "+
			"would be empty rather than wrong",
		named, invalidHandle, handleIndexMask)
}

// Extract streams the replay and calls emitSample once per ALIVE hero per
// integer second of match clock (0:00 = the horn, matching STRATZ playback
// time). Samples arrive in ascending time order; within one second, in
// player-slot order. Dead heroes emit nothing — mirroring STRATZ's
// pause-on-death, which is what the diff's dead-window rule (SPEC-0033
// Stage 1.4) leans on.
//
// emitResourceSample rides that same per-second alive-hero cadence, one row
// beside each positional Sample, for every slot whose resources the wire has
// actually shown (Phase 1.1 Tier A). Sharing the loop is what gives it corpse
// rejection for free; a slot with no observed resources emits nothing rather
// than a zero.
//
// emitOwnedUnitSample rides the same cadence again (SPEC-0086 Task 2,
// 01.3-09): one row per unit an alive hero currently owns, so "which unit,
// right now" is answerable where the aggregate `OwnedUnit` census can only
// say "at some point in the match".
//
// emitCreepDeath receives the hero-credited unit deaths of the same match,
// after the samples, in combat-log order. Both streams come out of ONE manta
// pass on purpose: a second pass would double a per-match cost the acquisition
// loop pays 149 times.
//
// The Result is returned even when the error is non-nil: a withheld creep
// stream still leaves the ownership census true, and it is the evidence for
// WHY the stream was withheld.
//
// opts is where WithCensus rides (Task 1, 01.3-10, D-10): passing it folds
// the census collector onto this SAME pass, so a caller that already banks a
// replay also feeds the accumulated inventory with no second read of the
// stream. Every existing call site compiles unchanged — the option list is
// empty by default and nothing is allocated for a caller that does not ask.
//
// messages is 01.5-02's (D-01) MESSAGE-layer sibling of floor: a single
// struct parameter rather than more positional emit funcs, on the same
// «twenty-three positional arguments is a diff nobody can review» rule
// FloorSinks itself states. Registration is conditional on the caller
// actually asking (messages.EmitMatchMetadataPlayer != nil, checked BEFORE
// withDefaults fills it with a no-op) — the same «a caller that did not ask
// pays nothing» discipline options.census already follows below. 01.5-04
// (D-02) joins the SAME struct with EmitGameEvent, on the identical gate.
func Extract(
	r io.Reader,
	emitSample func(Sample) error,
	emitCreepDeath func(CreepDeath) error,
	emitHeroDeath func(HeroDeath) error,
	emitItem func(ItemPurchase) error,
	emitItemUse func(ItemUse) error,
	emitDamage func(DamageEvent) error,
	emitModifier func(ModifierEvent) error,
	emitPlayerRank func(PlayerRank) error,
	emitGoldLostStep func(GoldLostStep) error,
	emitResourceSample func(ResourceSample) error,
	emitItemStateSample func(ItemStateSample) error,
	emitItemStateDescriptorSample func(SlotDescriptor) error,
	emitOwnedUnitSample func(OwnedUnitSample) error,
	floor FloorSinks,
	messages MessageSinks,
	opts ...ExtractOption,
) (Result, error) {
	options := &extractOptions{}
	for _, opt := range opts {
		opt(options)
	}
	floor = floor.withDefaults()
	// 01.5-02 (D-01). Captured BEFORE withDefaults turns a nil emitter into
	// a no-op — a defaulted no-op must never look like a request.
	matchMetadataRequested := messages.EmitMatchMetadataPlayer != nil
	// 01.5-04 (D-02). Captured on the identical terms — a caller that did
	// not ask for game events pays nothing: no collector allocated, no
	// callback registered.
	gameEventsRequested := messages.EmitGameEvent != nil
	messages = messages.withDefaults()
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return Result{}, fmt.Errorf("manta: %w", err)
	}
	x := &extractor{
		parser:                  parser,
		emit:                    emitSample,
		emitResource:            emitResourceSample,
		emitItemState:           emitItemStateSample,
		emitItemStateDescriptor: emitItemStateDescriptorSample,
		emitOwnedUnit:           emitOwnedUnitSample,
		lastEmitted:             -1,
		ownership:               newOwnershipCollector(),
		possession:              newPossessionTable(),
	}
	for i := range x.selectedIndex {
		x.selectedIndex[i] = -1
	}
	// Phase 1.1 Tier B. `invalidHandle` is what an EMPTY slot reads on the
	// wire, and Go's zero value is not it — handle 0 is entity index 0. Without
	// this every hero would appear to hold 25 items and 26 abilities from the
	// first second, all pointing at the same entity.
	for p := range x.track {
		for slot := range x.track[p].itemHandles {
			x.track[p].itemHandles[slot] = invalidHandle
		}
		for slot := range x.track[p].abilityHandles {
			x.track[p].abilityHandles[slot] = invalidHandle
		}
	}
	// Task 1 (01.3-10, D-10). Registered alongside the other callbacks below
	// on this SAME parser instance — creeps.register() already demonstrates
	// that several OnCMsgDOTACombatLogEntry handlers coexist on one parser.
	// No collector is allocated and no callback registered when no census
	// writer is configured, so a caller that did not ask pays nothing.
	var census *censusCollector
	if options.census != nil {
		// Task 2 (01.3-11, D-03). The folded pass always runs the SHIPPED
		// DEFAULT — censusKeyUnionAdaptive; exhaustive is a measurement mode
		// nothing routine, including this fold, runs in.
		census = newCensusCollector(censusKeyUnionAdaptive)
		parser.OnEntity(census.onEntity)
		parser.Callbacks.OnCMsgDOTACombatLogEntry(census.onCombatLogEntry)
	}
	censusStarted := time.Now()
	creeps := &creepCollector{parser: parser, clock: x}
	creeps.register()
	// 01.5-02 (D-01). Registered directly on the parser's own callbacks,
	// coexisting with the census's callback above the same way every other
	// registration in this function coexists — manta appends handlers to a
	// slice, never overwrites. Gated on matchMetadataRequested (captured
	// before withDefaults, above) so a caller that did not ask pays nothing:
	// no collector allocated, no callback registered.
	if matchMetadataRequested {
		metadataCollector := &matchMetadataCollector{emit: messages.EmitMatchMetadataPlayer}
		parser.Callbacks.OnCDOTAMatchMetadataFile(metadataCollector.onMatchMetadataFile)
	}
	// 01.5-04 (D-02). Registered directly on the parser's own callbacks, on
	// the SAME two callback names `messagecensus.go`'s `gameEventCensus`
	// already registers when a census is folded onto this pass — manta
	// appends handlers to a slice, so both registrations coexist safely
	// (that file's own comment on this exact point). Gated on
	// gameEventsRequested (captured before withDefaults, above), so a
	// caller that did not ask pays nothing: no collector allocated, no
	// callback registered.
	//
	// CR-01 (01.5 review): timeSeconds/clockSeconds are NOT computed here.
	// `x.startTime` (m_flGameStartTime) reads 0 until the horn — per this
	// file's own `effectiveTicks` comment, this is the exact SPEC-0042 §A
	// trap, and the replay's strategy-window fires happen BEFORE the horn.
	// Only the fire's own `server_tick` and its pause-adjusted effective
	// ticks (via `effectiveTicksAt` below — the pause state is live and
	// correct right now) are captured; the `- startTime` subtraction and
	// the `clockFromTicks` call are deferred to `resolveGameEvents`, run
	// from Extract's tail after `parser.Start()` returns with the FINAL
	// `startTime` — the same two-phase shape
	// `resolveGoldLostSteps`/`resolveItemPurchases` already use.
	var gameEvents *gameEventCollector
	if gameEventsRequested {
		gameEvents = newGameEventCollector(messages.EmitGameEvent)
		parser.Callbacks.OnCMsgSource1LegacyGameEventList(gameEvents.onGameEventList)
		parser.Callbacks.OnCMsgSource1LegacyGameEvent(func(m *dota.CMsgSource1LegacyGameEvent) error {
			tick := m.GetServerTick()
			return gameEvents.onGameEvent(m, tick, x.effectiveTicksAt(tick))
		})
	}
	// The bridge from manta's concrete callback to the `entity` seam. One line,
	// and it is what lets every function below be driven by a test fixture.
	//
	// SPEC-0086 Task 2 (01.3-09). `op` is no longer discarded: on
	// `manta.EntityOpDeleted` the live-ownership view retires this identity,
	// AFTER `x.onEntity(e)` runs on the same final update. `Deleted`, never
	// `Left`, is the test — manta's own `entity.go` states `Left` means the
	// entity left the PVS and STILL EXISTS, while `Deleted` is the branch
	// that nils the parser's own entity slot. Retiring on `Left` would drop
	// every unit that merely walked out of view.
	parser.OnEntity(func(e *manta.Entity, op manta.EntityOp) error {
		if err := x.onEntity(e); err != nil {
			return err
		}
		if op.Flag(manta.EntityOpDeleted) {
			x.ownership.retire(e)
		}
		return nil
	})
	if err := parser.Start(); err != nil {
		// An EMPTY Result here, unlike every other error path in this function,
		// and deliberately so (reviewed 2026-08-08). The census could be
		// returned — it is true for whatever the parse reached — but nothing
		// would read it: `run` in cmd/replay-parser returns immediately on any
		// error that is not ErrCreepDeathsUnavailable, so the Result never
		// reaches printOwnedUnits. Populating it would be a value with no
		// consumer, which is the speculative abstraction the house rules ban.
		//
		// The partial-success posture below is not inconsistent with this: a
		// withheld creep stream leaves the POSITIONS complete, while a failed
		// Start leaves a truncated position stream that must not be banked.
		return Result{}, err
	}
	// Task 1 (01.3-10, D-10). Written whenever Start() itself returned nil —
	// including on every refusal branch below (verifyHandleDecoding,
	// fallbackSamples, ErrCreepDeathsUnavailable): the census describes what
	// the WIRE carried, not whether OUR attribution succeeded, and biasing
	// the accumulated inventory away from exactly the matches whose
	// ownership was ambiguous would be the opposite of what an inventory is
	// for. A census write error is returned and never swallowed, but comes
	// AFTER the (nil) parse error above so a parse failure is never masked.
	if census != nil {
		document := BuildCensusDocument(
			census, options.censusReplay, options.censusContainer, parser.GameBuild,
			"", time.Since(censusStarted).Seconds())
		if err := WriteCensusDocument(options.census, document); err != nil {
			return Result{}, err
		}
	}
	result := Result{OwnedUnits: x.ownership.resolve(x.selectedIndex, x.heroID)}
	// Phase 1.1 Tier B, and it is taken HERE — before the two refusal branches
	// below — for the reason the census above is: the audit is most useful
	// precisely on the match the parse went on to refuse, because it is the
	// evidence for whether the resolution itself was sound.
	if join := x.possession.join(); join.Resolved > 0 || join.Unresolved > 0 {
		result.PossessionJoin = &join
	}
	// SPEC-0037 §D: refuse the match rather than ship samples whose hero
	// attribution rests on a branch nothing has validated. Failing here is
	// deliberately worse for coverage and better for trust — a wrong position
	// silently attributed to the wrong unit is unfalsifiable downstream, while
	// a refused match is a visible gap the operator can act on.
	// Before the §D check, because a wrong handle decode makes §D's counter
	// read zero: the fallback it guards is never reached when selectedIndex
	// holds a wrong-but-non-negative index.
	if err := x.verifyHandleDecoding(); err != nil {
		return result, err
	}
	if x.fallbackSamples > 0 {
		return result, fmt.Errorf(
			"refusing to emit: %d sample(s) resolved a hero through the unvalidated "+
				"m_iPlayerID fallback (PlayerResource not yet seen). That field is shared "+
				"with illusions and clones, so the attribution cannot be trusted",
			x.fallbackSamples,
		)
	}
	// SPEC-0050 §A, and it goes FIRST among the flushes because it is the only
	// one that owes nothing to the combat log: a rank is entity state read off
	// PlayerResource, so neither an unresolvable creep attacker nor an
	// unattributable buyer has anything to say about it.
	if err := flushPlayerRanks(&x.rankTier, &x.rankSeen, emitPlayerRank); err != nil {
		return result, err
	}
	// SPEC-0067 §A, beside the ranks and for the same reason: entity state owes
	// nothing to the combat log. It resolves first and flushes second, because
	// both the hero table and `startTime` are only final now.
	resolveGoldLostSteps(x.goldLost, &x.heroID, x.clockFromTicks, x.startTime)
	if err := flushGoldLostSteps(x.goldLost, emitGoldLostStep); err != nil {
		return result, err
	}
	// 01.5-04 (D-02), CR-01 fix (01.5 review). Beside the gold-lost resolve
	// for the same reason: game events owe nothing to the combat log or the
	// hero table, only to `startTime` — final only now. Guarded on
	// `gameEvents != nil` because the collector is allocated only when a
	// caller asked (gameEventsRequested, captured above before
	// `messages.withDefaults()`).
	if gameEvents != nil {
		resolveGameEvents(gameEvents.events, x.clockFromTicks, x.startTime)
		if err := flushGameEvents(gameEvents.events, gameEvents.emit); err != nil {
			return result, err
		}
	}
	byName := heroIDByName(x.heroClass, x.heroID)
	creeps.probe(byName)
	// Every killer the hero map could not place gets one more chance: it may be
	// a unit one of them owns — the bear that made 285 last hits under a name
	// PlayerResource never lists, or the summons that make up the 76
	// hero-matches measured to be missing 25+ last hits.
	creeps.attributeOwned(result.OwnedUnits, x.teamByHeroID())
	// SPEC-0041, and it runs BEFORE the creep-stream verdict below on purpose:
	// an unresolvable creep ATTACKER says nothing about who killed a hero, so
	// withholding the creep stream must not take this one with it. Same
	// reasoning that kept the positions when the creep stream was withheld.
	creeps.attributeHeroDeaths(byName)
	if err := creeps.flushHeroDeaths(emitHeroDeath); err != nil {
		return result, err
	}
	// SPEC-0042 §A, and it sits beside the hero deaths for the same reason:
	// neither has anything to do with whether a CREEP killer resolved, so the
	// creep stream's verdict below must not take them with it. An unresolvable
	// buyer costs one dropped record and never the stream.
	result.UnresolvedItemBuyers = unresolvedItemNames(
		resolveItemPurchases(creeps.itemPurchases, byName, x.clockFromTicks, x.startTime),
	)
	if err := flushItemPurchases(creeps.itemPurchases, emitItem); err != nil {
		return result, err
	}
	// SPEC-0044 §A, beside its sibling and on the same terms.
	result.UnresolvedItemUsers = unresolvedItemNames(
		resolveItemUses(creeps.itemUses, byName, x.clockFromTicks, x.startTime),
	)
	if err := flushItemUses(creeps.itemUses, emitItemUse); err != nil {
		return result, err
	}
	// SPEC-0045 §A, on the same terms as the three streams above: a creep
	// attacker nobody could place says nothing about who dealt damage or who
	// carried a modifier. Neither stream reports anything unresolved, because
	// neither drops an entry — an unattributable side keeps its unit name and
	// loses only its hero id.
	resolveDamageEvents(creeps.damageEvents, byName, x.clockFromTicks, x.startTime)
	if err := flushDamageEvents(creeps.damageEvents, emitDamage); err != nil {
		return result, err
	}
	resolveModifierEvents(creeps.modifierEvents, byName, x.clockFromTicks, x.startTime)
	if err := flushModifierEvents(creeps.modifierEvents, emitModifier); err != nil {
		return result, err
	}
	// SPEC-0086, D-13 part 1 (01.3-08), on the same terms as the two streams
	// above: whether a creep KILLER could be attributed says nothing about
	// who healed, who cast, who bought back or when the game changed state,
	// so an unresolvable creep attacker must not take these eleven unrelated
	// streams down with it. None of the eleven drops an entry — an
	// unattributable side keeps its unit name and loses only its hero id.
	resolveFloorEvents(
		creeps.heals, creeps.abilityCasts, creeps.abilityTriggers,
		creeps.criticalDamage, creeps.playerStats, creeps.teamBuildingKills,
		creeps.killStreaks, creeps.multiKills, creeps.buybacks,
		creeps.firstBloods, creeps.gameStates,
		byName, x.clockFromTicks, x.startTime,
	)
	if err := flushHealEvents(creeps.heals, floor.EmitHeal); err != nil {
		return result, err
	}
	if err := flushAbilityCasts(creeps.abilityCasts, floor.EmitAbilityCast); err != nil {
		return result, err
	}
	if err := flushAbilityTriggers(creeps.abilityTriggers, floor.EmitAbilityTrigger); err != nil {
		return result, err
	}
	if err := flushCriticalDamage(creeps.criticalDamage, floor.EmitCriticalDamage); err != nil {
		return result, err
	}
	if err := flushPlayerStatsEvents(creeps.playerStats, floor.EmitPlayerStats); err != nil {
		return result, err
	}
	if err := flushTeamBuildingKills(creeps.teamBuildingKills, floor.EmitTeamBuildingKill); err != nil {
		return result, err
	}
	if err := flushKillStreaks(creeps.killStreaks, floor.EmitKillStreak); err != nil {
		return result, err
	}
	if err := flushMultiKills(creeps.multiKills, floor.EmitMultiKill); err != nil {
		return result, err
	}
	if err := flushBuybacks(creeps.buybacks, floor.EmitBuyback); err != nil {
		return result, err
	}
	if err := flushFirstBloods(creeps.firstBloods, floor.EmitFirstBlood); err != nil {
		return result, err
	}
	if err := flushGameStates(creeps.gameStates, floor.EmitGameState); err != nil {
		return result, err
	}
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

func (x *extractor) onEntity(e entity) error {
	class := e.GetClassName()
	switch {
	case class == "CDOTAGamerulesProxy":
		x.cacheGameRules(e)
	case class == "CDOTA_PlayerResource":
		x.onPlayerResource(e)
	case strings.HasPrefix(class, "CDOTA_Unit_Hero_"):
		x.onHero(e)
	case strings.HasPrefix(class, "CDOTA_Data"):
		// SPEC-0067 §A. This case takes eleven entities across FOUR classes away
		// from the ownership collector below — `CDOTA_DataRadiant`,
		// `CDOTA_DataDire`, `CDOTA_DataSpectator` and the eight
		// `CDOTA_DataCustomTeam` — and the spec required that not be waved
		// through: the ownership join is audited against a third source and
		// «almost certainly harmless» is not the standard here.
		//
		// It was MEASURED before this line existed, on match 8916184747:
		// **none of the four classes carries `m_hOwnerNPC` or `m_hOwnerEntity`**,
		// the only two properties `ownershipCollector.observe` reads. A data
		// entity has no owner, so nothing that reaches it here could ever have
		// reached the census.
		readGoldLost(e, class, &x.goldLast, &x.goldSeen, x.effectiveTicks(), &x.goldLost)
	case slotKindOf(class) != "":
		// Phase 1.1 Tier B. The third routing case, and the first that keeps an
		// entity's own INTERNAL state rather than its owner or its position.
		x.possession.observe(e)
		// **And then hands it on to the census anyway**, which is the opposite
		// of what the `CDOTA_Data` case above does — deliberately, and on a
		// measurement rather than a preference. SPEC-0067 was allowed to take
		// its four classes AWAY from the census only because it was measured
		// that none of them carries `m_hOwnerNPC` or `m_hOwnerEntity`, the two
		// properties `ownershipCollector.observe` reads. Here the dump says the
		// opposite: 4 of the 178 `CDOTA_Item_*` classes — `CDOTA_Item_Physical`,
		// `CDOTA_Item_Rune` and the two rune spawners — DO carry
		// `m_hOwnerEntity` (measured 2026-08-22 against
		// `docs/generated/replay-schema.json`). So this case ADDS a read
		// instead of moving one, and the census is byte-identical to what it
		// was before Tier B existed.
		x.ownership.observe(e)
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

func (x *extractor) cacheGameRules(e entity) {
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

func (x *extractor) onPlayerResource(e entity) {
	readPlayerResource(e, &x.heroID, &x.selectedIndex)
	// A second reader over the same entity and deliberately not folded into the
	// one above: it walks a DIFFERENT array (m_vecPlayerData) with a DIFFERENT
	// length (11), and the two facts that make it separate are exactly the two a
	// merge would erase (SPEC-0050 §A).
	readPlayerRanks(e, &x.rankTier, &x.rankSeen)
}

// readPlayerResource fills the two slot arrays from one PlayerResource update.
//
// One copy, because it existed twice — here and in the `--dump-units` harness
// — carrying the `%04d` path format and BOTH unmeasured constants
// (`invalidHandle`, `handleIndexMask`) in each. A decode that drifts is a
// silent empty positions file (see verifyHandleDecoding), and having the
// diagnostic tool decode it a second, independent way is the one thing that
// would stop the dump from diagnosing the very failure it exists for.
func readPlayerResource(
	e entity,
	heroID *[playerSlots]int32,
	selectedIndex *[playerSlots]int32,
) {
	for p := 0; p < playerSlots; p++ {
		if id, ok := getInt(e, fmt.Sprintf(
			"m_vecPlayerTeamData.%04d.m_nSelectedHeroID", p)); ok && id > 0 {
			heroID[p] = int32(id)
		}
		if h, ok := getUint(e, fmt.Sprintf(
			"m_vecPlayerTeamData.%04d.m_hSelectedHero", p)); ok && h != invalidHandle {
			selectedIndex[p] = int32(h & handleIndexMask)
		}
	}
}

func (x *extractor) onHero(e entity) {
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
	// Phase 1.1 Tier A, and these sit HERE — above the position gate — for the
	// same stated reason the two reads above do: an update carrying no cell has
	// no new POSITION to record, which says nothing about whether it carried a
	// new health. Reading below the gate would silently drop every
	// resource-only delta, and the drop would surface as staleness rather than
	// as a crash; `resources_test.go` pins that it does not happen.
	//
	// A property absent from THIS update leaves the cached value untouched, so
	// the field reads the last real observation rather than a fabricated zero.
	// `resourcesSeen` is what keeps «the wire said 0» apart from «the wire said
	// nothing», exactly as `goldSeen` and `rankSeen` do.
	if health, ok := getInt(e, "m_iHealth"); ok {
		x.track[p].health = int32(health)
		x.track[p].resourcesSeen = true
	}
	if maxHealth, ok := getInt(e, "m_iMaxHealth"); ok {
		x.track[p].maxHealth = int32(maxHealth)
		x.track[p].resourcesSeen = true
	}
	if mana, ok := getFloat(e, "m_flMana"); ok {
		x.track[p].mana = mana
		x.track[p].resourcesSeen = true
	}
	if maxMana, ok := getFloat(e, "m_flMaxMana"); ok {
		x.track[p].maxMana = maxMana
		x.track[p].resourcesSeen = true
	}
	// Phase 1.1 swing two, ABOVE the position gate for the same stated reason as
	// every read since Tier A: an update carrying no cell has no new POSITION,
	// which says nothing about whether it carried a level-up. A level read below
	// the gate would drop exactly the deltas that matter — levelling happens on
	// experience arrival, not on movement — and the loss would surface as
	// staleness rather than as a crash. `resources_test.go` pins it.
	//
	// Not one of these sets `resourcesSeen`: see `heroTrack` for why a
	// level-only update must not be allowed to create a row.
	if level, ok := getInt(e, "m_iCurrentLevel"); ok {
		x.track[p].level = int32(level)
	}
	if xp, ok := getInt(e, "m_iCurrentXP"); ok {
		x.track[p].xp = int32(xp)
	}
	if points, ok := getInt(e, "m_iAbilityPoints"); ok {
		x.track[p].abilityPoints = int32(points)
	}
	// `m_iHeroFacetKey` — and the SPELLING is the whole trap. A near-identical
	// property with an `m_n` prefix lives on 344 ability and item classes and on
	// ZERO hero units, so reading that one here would return absent forever and
	// bank an empty column with a clean exit code. `ResourceSample.FacetKey`
	// carries the full warning with both names spelled out; THIS file is kept
	// deliberately grep-clean of the wrong spelling, so that finding it here at
	// all — in a read or in prose — is itself the failure signal.
	// `talentsAreNeverNamed.test.ts` asserts exactly that, on both files.
	//
	// Formatted rather than widened: the wire type is uint64 and this is the
	// SPEC-0066 lesson applied before it costs anything.
	if facet, ok := getUint(e, "m_iHeroFacetKey"); ok {
		x.track[p].facetKey = strconv.FormatUint(facet, 10)
	}
	// Plan 04 (01.3-04, SPEC-0086 §4) — mitigation's two floats, ABOVE the
	// position gate for the same stated reason as every read since Tier A: an
	// update carrying no cell has no new POSITION, which says nothing about
	// whether it carried a new armour or resistance reading.
	//
	// Not one of these sets `resourcesSeen`: see `heroTrack` for why a
	// level-only-shaped update must not be allowed to create a row.
	if armor, ok := getFloat(e, "m_flPhysicalArmorValue"); ok {
		x.track[p].physicalArmor = armor
	}
	if resistance, ok := getFloat(e, "m_flMagicalResistanceValue"); ok {
		x.track[p].magicalResistance = resistance
	}
	// Phase 1.1 Tier B, ABOVE the position gate for the third time and the same
	// stated reason: an update carrying no cell has no new POSITION, which says
	// nothing about whether it carried a new inventory. Reading below the gate
	// would drop every slot-only delta — an item bought while standing still is
	// exactly that — and the drop would surface as staleness rather than as a
	// crash.
	//
	// Inline here rather than in `possession.go` for the reason `resources.go`
	// states about its own reads: what decides where a read lives is which
	// ENTITY it comes off. `readGoldLost` and `readPlayerRanks` walk arrays on a
	// SEPARATE entity that `onEntity` dispatches to them; these two are plain
	// properties of the very hero update `onHero` is already holding, exactly
	// like `m_iHealth` above and `CBodyComponent.m_cellX` below. Splitting them
	// out would put the position gate and the reads that must precede it in two
	// files, which is precisely the ordering a future edit must not get wrong.
	//
	// Both arities are GREPPED, never recalled (`possession.go` records the
	// commands and the per-hero recount): `m_hItems` runs 0000…0024 on all ten
	// hero classes, `m_vecAbilities` runs 0000…0025 as a UNION over ten heroes
	// and stops at 0023 on seven of them. Reading to 0025 inclusive is not
	// optional — the probe replay's own highest FILLED ability slot is 25.
	for slot := 0; slot < heroItemSlots; slot++ {
		if h, ok := getUint(e, fmt.Sprintf("m_hItems.%04d", slot)); ok {
			x.track[p].itemHandles[slot] = uint32(h)
			x.track[p].slotsSeen = true
		}
	}
	for slot := 0; slot < heroAbilitySlots; slot++ {
		if h, ok := getUint(e, fmt.Sprintf("m_vecAbilities.%04d", slot)); ok {
			x.track[p].abilityHandles[slot] = uint32(h)
			x.track[p].slotsSeen = true
		}
	}
	cellX, okX := getUint(e, "CBodyComponent.m_cellX")
	cellY, okY := getUint(e, "CBodyComponent.m_cellY")
	if !okX || !okY {
		return // position not in this update — keep the last known one
	}
	vecX, _ := getFloat(e, "CBodyComponent.m_vecX")
	vecY, _ := getFloat(e, "CBodyComponent.m_vecY")
	life, _ := getUint(e, "m_lifeState")
	// Field-wise rather than a whole-struct literal, and the change is
	// load-bearing: a literal here would reset `health`, `maxHealth` and
	// `resourcesSeen` to their zero values on every positional update, which is
	// precisely the silent regression the reads above exist to prevent. The
	// position fields are the only ones this branch knows anything about.
	x.track[p].x = grid.FromCell(cellX, vecX)
	x.track[p].y = grid.FromCell(cellY, vecY)
	x.track[p].alive = life == 0
	x.track[p].seen = true
}

// slotFor pins the REAL hero for a slot. Primary: the entity index
// PlayerResource says the player selected (m_hSelectedHero) — immune to
// illusions AND to clones sharing m_iPlayerID. Fallback (before
// PlayerResource is seen): m_iPlayerID on a non-illusion.
func (x *extractor) slotFor(e entity) int {
	idx := e.GetIndex()
	for p := 0; p < playerSlots; p++ {
		if x.selectedIndex[p] == idx {
			x.primaryMatches++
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
// Done in whole ticks, not in seconds, and that is a FIX rather than a style
// choice (2026-08-08). The old form was
// `math.Floor(float64(effectiveTicks)/ticksPerSecond - x.startTime)`, and two
// rounded decimals do not subtract exactly: at the 300-second mark of the
// measured match, 15804/30 is 526.79999999999995 against a startTime of
// 226.80000000000001, so the difference is 299.99999999999994 and the floor
// reported 299. The horn itself (6804) happened to land on 0 exactly, which is
// why the one measurement anybody checked agreed.
//
// The positions stream absorbed this — its catch-up loop emits the second on
// the next tick, 1/30 s late — but the creep stream reads this clock ONCE per
// event with nothing to correct it, so a death on an exact second boundary was
// stamped a second early. SPEC-0037 §F measured "log clock vs the parser's own
// clock max divergence 1.00 s" and recorded it without an explanation; this is
// the most likely one.
//
// Rounding startTime to a tick is safe because the horn IS a tick event: the
// measurement that fixed ticksPerSecond is m_flGameStartTime 226.80 against
// NetTick 6804, i.e. exactly 6804 ticks.
//
// Rows banked before this date carry the old phase. Nothing re-parses them —
// most of their replays are past the 57-day window — so a mixed corpus is the
// price, and it is below the 0.81 grid-unit P50 the diff already measures.
func (x *extractor) matchClock() int {
	return x.clockFromTicks(x.effectiveTicks())
}

// effectiveTicks is the paused-adjusted tick count RIGHT NOW, split out so a
// stream can bank it and convert later (SPEC-0042 §A).
//
// Item purchases need that split and the death streams do not: `startTime`
// comes from `m_flGameStartTime`, which the gamerules proxy does not publish
// until the horn — and the strategy-window purchases happen BEFORE it. Reading
// the clock inline there silently subtracts zero, which is why the first
// implementation emitted 0 pre-horn buys and put the Juggernaut's slippers at
// clock 124 where STRATZ says -85. Creeps never exposed it because nothing
// dies before the horn.
func (x *extractor) effectiveTicks() int64 {
	if x.paused {
		return x.pauseStartTick - x.pausedTicks
	}
	return int64(x.parser.NetTick) - x.pausedTicks
}

// effectiveTicksAt is effectiveTicks's sibling for a caller that already
// holds a specific tick rather than reading x.parser.NetTick — 01.5-04
// (D-02) needs it because a game-event fire carries its OWN `server_tick`
// rather than relying on whatever x.parser.NetTick happens to read when the
// Go callback runs. Same pause adjustment either way.
func (x *extractor) effectiveTicksAt(tick int32) int64 {
	if x.paused {
		return x.pauseStartTick - x.pausedTicks
	}
	return int64(tick) - x.pausedTicks
}

// clockFromTicks applies the horn offset. Kept separate from the reading of
// the ticks so a banked tick count converts with the FINAL `startTime`, and
// stays pause-aware either way.
func (x *extractor) clockFromTicks(effectiveTicks int64) int {
	return int(floorDiv(effectiveTicks-int64(math.Round(x.startTime*ticksPerSecond)),
		ticksPerSecond))
}

// floorDiv divides towards negative infinity, where Go's `/` truncates towards
// zero. Only pre-horn ticks are negative, and they reach the dump modes rather
// than the sample stream — but a clock that counts -10, -9 going forwards and
// -10, -11 going backwards is not one thing.
func floorDiv(a, b int64) int64 {
	quotient := a / b
	if a%b != 0 && (a < 0) != (b < 0) {
		quotient--
	}
	return quotient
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
	// A bound on a physical quantity, not a calibrated threshold: it owes no
	// fire rate, because no Dota match reaches it. The loop below writes one
	// line per hero per second between lastEmitted and target, and `target`
	// comes from NetTick — a uint32 nothing sanity-checks. A corrupt tick near
	// 2^32 asks for roughly 143 million seconds, which is 1.4 BILLION JSON
	// lines onto a disk whose budget is checked before the download and never
	// during the parse.
	//
	// Refusing is the same posture as the §D fallback: a visible gap the
	// operator can act on, against an invisible one that fills the disk. Six
	// hours is about twice the longest professional game ever recorded.
	if target > maxMatchSeconds {
		return fmt.Errorf(
			"refusing to emit: match clock reached %d s (NetTick %d), past the %d s "+
				"ceiling — the tick stream is not sane and the samples would not be either",
			target, x.parser.NetTick, maxMatchSeconds)
	}
	for x.lastEmitted < target {
		x.lastEmitted++
		// Phase 1.1 Tier B. The ability leg's cross-check needs the OTHER nine
		// heroes' names as well as this one's, because the falsification it
		// looks for is «this slot resolved to somebody else's ability». Built
		// here rather than once per call: this loop body runs about once per
		// match second, while `maybeEmit` itself runs on every entity update.
		var heroInfixes [playerSlots]string
		for p := 0; p < playerSlots; p++ {
			heroInfixes[p] = heroInfix(x.heroClass[p])
		}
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
			// Phase 1.1 Tier A. Inside the same guard, so a corpse never
			// reaches here and no consumer has to re-derive a staleness rule —
			// and skipped when the wire has never shown this slot's resources,
			// because a row of zeroes would be a fabricated reading rather
			// than a missing one.
			if t.resourcesSeen {
				if err := x.emitResource(ResourceSample{
					TimeSeconds: x.lastEmitted,
					HeroID:      x.heroID[p],
					Health:      t.health,
					MaxHealth:   t.maxHealth,
					Mana:        t.mana,
					MaxMana:     t.maxMana,
					// Phase 1.1 swing two. Carried on the row rather than
					// gating it: see `heroTrack` for why these four never set
					// `resourcesSeen`.
					Level:         t.level,
					XP:            t.xp,
					AbilityPoints: t.abilityPoints,
					FacetKey:      t.facetKey,
					// Plan 04 (01.3-04). Carried on the row rather than
					// gating it, on the same terms as the level-investment
					// group above.
					PhysicalArmor:     t.physicalArmor,
					MagicalResistance: t.magicalResistance,
				}); err != nil {
					return err
				}
			}
			// Phase 1.1 Tier B, inside the same guard once more — so possession
			// inherits corpse rejection by construction and a dead hero never
			// carries an inventory. Gated on its OWN `slotsSeen` rather than on
			// `resourcesSeen`, because the two streams answer different
			// questions and a hero whose health arrived before his slot arrays
			// did must not be silently credited with an empty inventory.
			//
			// An EMPTY `slots` on a `slotsSeen` hero is a real reading — the
			// first seconds of a match, before anything is bought and while the
			// ability array is still filling — and stays distinct from the no
			// row at all that an unobserved hero gets.
			if t.slotsSeen {
				slots := x.possession.resolve(
					x.heroID[p], p, x.heroClass[p], heroInfixes, t.itemHandles, t.abilityHandles)
				// SPEC-0085 (01.3-06). Descriptors reach their sink BEFORE the
				// sample that references them — the descriptor file is read
				// back independently of the sample file, and a sample
				// referencing a ref that has not been written yet is a
				// dangling reference a truncated run would leave behind.
				for _, d := range x.possession.takePendingDescriptors() {
					if err := x.emitItemStateDescriptor(d); err != nil {
						return err
					}
				}
				if err := x.emitItemState(ItemStateSample{
					TimeSeconds: x.lastEmitted,
					HeroID:      x.heroID[p],
					Slots:       slots,
				}); err != nil {
					return err
				}
			}
			// SPEC-0086 Task 2 (01.3-09). The live-ownership stream, AFTER the
			// item-state emit and still inside the outer corpse-rejection
			// guard above — so it inherits corpse rejection by construction,
			// on possession's own terms. Deliberately NOT gated on
			// `slotsSeen`: ownership answers a different question than the
			// item arrays do (`m_hOwnerNPC`/`m_hOwnerEntity` on the OWNED
			// unit's own entity, never the hero's item/ability arrays), so a
			// hero whose slot arrays have not arrived yet may already own a
			// dominated creep, and that row must not wait on an unrelated
			// stream. A hero owning nothing emits no row at all — the
			// `ownedAt` call returns nil and the loop below is a no-op.
			//
			// Guarded on `x.ownership != nil` for the same reason
			// `positions_test.go`'s `collect` helper is allowed to call
			// `maybeEmit` on a bare `&extractor{}`: `Extract` always
			// constructs a real collector, and a unit test that drives
			// `maybeEmit` directly without going through `onEntity` first
			// (and therefore never through `newOwnershipCollector`) must not
			// be made to know about a stream it never touches.
			if x.ownership != nil {
				for _, ref := range x.ownership.ownedAt(x.selectedIndex[p]) {
					if err := x.emitOwnedUnit(OwnedUnitSample{
						TimeSeconds: x.lastEmitted,
						OwnerHeroID: x.heroID[p],
						Class:       ref.Class,
						Label:       ref.Label,
						UnitID:      ref.UnitID,
					}); err != nil {
						return err
					}
				}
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

// The type switches live apart from the entity lookup so they can be tested:
// manta.Entity has only unexported fields and Get dereferences an unexported
// class pointer, so no test can build one. Splitting here is what puts the
// module's ONE interface{} boundary under test instead of under a replay.

func getUint(e entity, name string) (uint64, bool)   { return coerceUint(e.Get(name)) }
func getInt(e entity, name string) (int64, bool)     { return coerceInt(e.Get(name)) }
func getFloat(e entity, name string) (float64, bool) { return coerceFloat(e.Get(name)) }
func getBool(e entity, name string) (bool, bool)     { return coerceBool(e.Get(name)) }

func coerceUint(value any) (uint64, bool) {
	switch v := value.(type) {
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

func coerceInt(value any) (int64, bool) {
	switch v := value.(type) {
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

func coerceFloat(value any) (float64, bool) {
	switch v := value.(type) {
	case float32:
		return float64(v), true
	case float64:
		return v, true
	}
	return 0, false
}

func coerceBool(value any) (bool, bool) {
	if v, ok := value.(bool); ok {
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
