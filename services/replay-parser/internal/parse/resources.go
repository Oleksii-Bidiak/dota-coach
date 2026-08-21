package parse

// ResourceSample is one hero-second of RESOURCE state — what a hero had LEFT,
// beside the `Sample` that says where they stood.
//
// The THIRD stream read off entity state rather than the combat log (after the
// ranks and the gold-lost steps), and the first that rides the position
// stream's own cadence: one row per ALIVE hero per integer second of match
// clock, emitted from the same `maybeEmit` flush loop. That shared loop is
// what gives this stream corpse rejection for free — a dead hero never reaches
// the emit line — so no consumer has to re-derive a staleness rule the way
// `apps/api/src/corpus/disableCrowd.ts` does for the combat-log streams.
//
// **A parallel stream rather than four more fields on `Sample`**, and that is a
// decision rather than a shrug: `Sample` is the vendor-comparable shape
// SPEC-0033 pinned against STRATZ playback (P95 1.20 grid units) and
// `pnpm replay:compare` still diffs, so widening it would change what a
// comparison is comparing.
//
// **No field carries `omitempty`, and that is load-bearing**, for the reason
// `GoldLostStep` states about `from: 0`: a hero at 0 health is a real reading
// (it is what dying looks like), and a dropped key arrives on the TypeScript
// side as «never on the wire», which is a different statement about a corpus
// nobody can re-parse once the replay expires (ADR-0013).
//
// The other half of the same contract is that a slot whose resources were
// never observed emits NO ROW rather than a zero row — see `heroTrack.
// resourcesSeen` and the emission gate in `maybeEmit`. Absent ⇒ omit, never
// invent.
type ResourceSample struct {
	/** Match clock, 0:00 = the horn — the same integer second `Sample` carries. */
	TimeSeconds int `json:"timeSeconds"`
	/** The hero this second belongs to. Never 0: the emit gate skips unresolved slots. */
	HeroID int32 `json:"heroId"`
	/** `m_iHealth` as the wire states it. */
	Health int32 `json:"health"`
	/** `m_iMaxHealth` — the denominator without which `health` is not a fraction. */
	MaxHealth int32 `json:"maxHealth"`
	/** `m_flMana`, `float32` on the wire and widened here rather than rounded. */
	Mana float64 `json:"mana"`
	/** `m_flMaxMana` — the denominator, on the same terms as `MaxHealth`. */
	MaxMana float64 `json:"maxMana"`
}

// The reads that fill this struct live in `onHero` (`positions.go`) rather than
// here, unlike `readGoldLost` and `readPlayerRanks` which own their own reads.
// The difference is which ENTITY they come off: those two walk arrays on a
// separate entity that `onEntity` dispatches to them, while these are plain
// properties of the very hero update `onHero` is already holding — the same
// place `m_iTeamNum` and `CBodyComponent.m_cellX` are read. Splitting them out
// would put the position gate and the reads that must precede it in two files,
// which is exactly the ordering a future edit must not get wrong.
