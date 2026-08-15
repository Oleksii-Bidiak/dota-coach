package parse

import "fmt"

// The `m_vecDataTeam` array carries FIVE slots, one per player of ONE team
// (SPEC-0067 §A).
//
// Measured on match 8916184747 before this code existed
// (`--census-entities=CDOTA_Data`): `CDOTA_DataRadiant` and `CDOTA_DataDire`
// hold 1,283 keys each, of which 455 sit on `m_vecDataTeam` — indices `0000`
// through `0004`, 91 fields apiece. It is a THIRD array shape in this parser,
// after `m_vecPlayerTeamData` (ten, the heroes) and `m_vecPlayerData` (eleven,
// the ranks), and it is per-TEAM rather than per-match, which is the whole
// reason a seating question exists at all.
const dataTeamSlots = 5

// The two classes that carry the array, and the slot each team's index 0 maps
// to under the seating this parser BANKS.
//
// **This is a hypothesis, not a fact, and the probe is what falsifies it**
// (SPEC-0067 §A: «Seating is not assumed … the alignment validation IS the
// seating proof, because a wrong seating cannot make a player's gold steps land
// on that same player's deaths»). `censusExclusionProbe.ts` assumes the same
// thing and has never had it checked; `pnpm probe:gold-lost` prints the pairing
// rate under this seating AND under its swap, so a wrong direction arrives as a
// diagnosis rather than as a mute 0%.
//
// Being wrong here is cheap in a way no combat-log stream is: these rows come
// from `.dem` files that `pnpm replay:reparse-local` deliberately KEEPS, so the
// fix is a re-parse at 0 vendor calls.
const (
	dataRadiantClass = "CDOTA_DataRadiant"
	dataDireClass    = "CDOTA_DataDire"
	radiantSlotBase  = 0
	direSlotBase     = 5
)

// GoldLostStep is ONE positive change of a player's `m_iGoldLostToDeath`, as
// the wire states it (SPEC-0067 §A).
//
// **The wire's own steps are banked, not the per-death deltas**, and that is the
// design rather than an omission. The per-death delta is the product, but
// pairing a step to a death is a JUDGEMENT with a tolerance (±5 s, §A.1), and a
// judgement must not be baked into a bank that cannot be re-derived: `.dem`
// files die in under 57 days and cannot be re-requested (ADR-0013), so a window
// we later wanted to change would be unfixable on every row already banked.
// Banking steps and joining at the read edge follows SPEC-0050 exactly — «bank
// exactly what the wire says per slot, drop nothing, fabricate nothing» — and
// leaves the alignment revisable forever.
//
// **No field carries `omitempty`, and that is load-bearing.** A step of 0 is not
// a step and never reaches here, but a `From` of 0 is a real reading — the first
// time a player loses gold, they lose it from nothing — and dropping it would
// arrive on the TypeScript side as «never on the wire», which is a different
// statement about a corpus that cannot be re-parsed once the replay expires.
// `Slot` 0 and a `HeroID` of 0 are legal for the same reason.
type GoldLostStep struct {
	/** 0–9 under the seating above: Radiant index 0–4, Dire index 5–9. */
	Slot int `json:"slot"`
	/**
	 * The hero seated at `Slot`, resolved from the extractor's own slot table at
	 * flush. **0 means the slot never resolved to a hero** — banked, never
	 * dropped, and excluded by the probe as OUTSIDE the paired population rather
	 * than counted as an orphan (SPEC-0067 §A.1, the SPEC-0049 trap).
	 */
	HeroID int32 `json:"heroId"`
	/** Match clock, 0:00 = the horn. Negative before it, like every stream. */
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`
	/** The counter before this step. 0 is a real reading. */
	From int32 `json:"from"`
	/** The counter after it. `To - From` is the gold this death cost. */
	To int32 `json:"to"`

	// Working state, never on the wire — the same split SPEC-0042 introduced for
	// item purchases. The clock is banked as TICKS at step time and converted at
	// flush against the FINAL `startTime`, because `m_flGameStartTime` is 0 until
	// the horn and reading the clock inline would silently subtract zero from
	// every pre-horn step.
	effectiveTicks int64
}

// readGoldLost records one update of a `CDOTA_Data*` team entity.
//
// **No sampling.** `censusSampleEvery = 500` is a cost knob for the census tool,
// documented there as owing no fire rate; copying it here would merge or drop
// steps and silently understate every delta (SPEC-0067 §A). The cost is ten
// integer reads per update of two entities, against the hero entities' ~25k
// updates each — noise.
//
// `seen` is what keeps «the wire said 0» apart from «the wire said nothing»:
// `getInt` answers false only when the property is truly absent, so the first
// reading of a slot establishes a baseline and emits nothing, and only a later
// INCREASE emits a step. A counter that goes down is impossible for a
// monotonic total and is treated as a new baseline rather than as a negative
// step — fabricating a step from it would be inventing a death.
func readGoldLost(
	e entity,
	class string,
	last *[playerSlots]int32,
	seen *[playerSlots]bool,
	ticks int64,
	steps *[]GoldLostStep,
) {
	base, ok := slotBaseFor(class)
	if !ok {
		return
	}
	for i := 0; i < dataTeamSlots; i++ {
		value, present := getInt(e, fmt.Sprintf(
			"m_vecDataTeam.%04d.m_iGoldLostToDeath", i))
		if !present {
			continue
		}
		slot := base + i
		current := int32(value)
		if !seen[slot] {
			last[slot], seen[slot] = current, true
			continue
		}
		if current > last[slot] {
			*steps = append(*steps, GoldLostStep{
				Slot:           slot,
				From:           last[slot],
				To:             current,
				effectiveTicks: ticks,
			})
		}
		last[slot] = current
	}
}

// slotBaseFor answers which half of the roster a team entity's indices land on,
// and refuses every other `CDOTA_Data*` class.
//
// The prefix case in `onEntity` also catches `CDOTA_DataCustomTeam` (8
// entities) and `CDOTA_DataSpectator` (1) — measured on 8916184747, where
// neither carries a single `m_vecDataTeam` key. They reach here and are
// declined, rather than being filtered by the switch, so that the ONE place
// that knows which classes hold the array is this function.
func slotBaseFor(class string) (int, bool) {
	switch class {
	case dataRadiantClass:
		return radiantSlotBase, true
	case dataDireClass:
		return direSlotBase, true
	default:
		return 0, false
	}
}

// resolveGoldLostSteps fills the hero and both clocks once the parse is over.
//
// Deferred to flush for two independent reasons, either of which alone would
// force it: `startTime` is 0 until the horn, so a clock read at step time
// subtracts nothing (SPEC-0042 — the first implementation put a pre-horn
// purchase at clock 124 where STRATZ says −85); and the slot→hero table fills
// from `CDOTA_PlayerResource`, which may arrive after the first steps do.
//
// A slot that never resolved keeps `HeroID` 0. Nothing is dropped here — the
// probe decides what is inside its population, and it says so by reason.
func resolveGoldLostSteps(
	steps []GoldLostStep,
	heroID *[playerSlots]int32,
	clock func(int64) int,
	startTime float64,
) {
	for i := range steps {
		slot := steps[i].Slot
		if slot >= 0 && slot < playerSlots {
			steps[i].HeroID = heroID[slot]
		}
		steps[i].TimeSeconds = float64(steps[i].effectiveTicks)/ticksPerSecond - startTime
		steps[i].ClockSeconds = clock(steps[i].effectiveTicks)
	}
}

// flushGoldLostSteps emits the steps in the order the wire produced them.
//
// Like the rank stream and unlike the item streams, there is no attribution to
// fail: a step belongs to a slot, and the slot is the wire's own index. So this
// stream has no unresolved list and no way to withhold itself.
func flushGoldLostSteps(steps []GoldLostStep, emit func(GoldLostStep) error) error {
	for _, step := range steps {
		if err := emit(step); err != nil {
			return err
		}
	}
	return nil
}
