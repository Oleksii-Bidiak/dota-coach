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
// **A parallel stream rather than eight more fields on `Sample`** (four since
// 2026-08-22, when swing two put the hero's level investment on this same
// stream), and that is a decision rather than a shrug: `Sample` is the
// vendor-comparable shape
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
	/**
	 * `m_iCurrentLevel` — the hero's level, 1…30. Phase 1.1 swing two.
	 * Verified present on all TEN `CDOTA_Unit_Hero_*` classes of
	 * `docs/generated/replay-schema.json` (2026-08-22), never assumed.
	 */
	Level int32 `json:"level"`
	/** `m_iCurrentXP` — cumulative experience. Monotonic within a hero; that is a CHECK, not an assumption. */
	XP int32 `json:"xp"`
	/**
	 * `m_iAbilityPoints` — points earned and NOT yet spent. The one field in
	 * this group that is a CHOICE rather than a proxy for match state: it is
	 * what the player did not do.
	 */
	AbilityPoints int32 `json:"abilityPoints"`
	/**
	 * `m_iHeroFacetKey` as a decimal STRING, not a number, and the string is
	 * the decision rather than the shrug.
	 *
	 * The wire type is `uint64` and the sampled values run 60,129,542,144 to
	 * 528,280,977,408 across the ten hero classes in the dump — all inside
	 * JavaScript's safe-integer range TODAY, which is exactly the trap: the
	 * next one need not be. SPEC-0066 §A already paid for this once, when the
	 * `behavior` bitmask exceeded 32 bits and needed BigInt. Bank the digits
	 * the wire gave and let the read edge decide what to do with them.
	 *
	 * `""` means the property never arrived on this hero; `"0"` would be a
	 * wire reading of zero. Same distinction `resourcesSeen` draws for health,
	 * expressed in the one type that can carry it without a pointer.
	 *
	 * **The spelling is `m_iHeroFacetKey`, the hero's.** `m_nHeroFacetKey` is
	 * a different property on a different entity — 344 `CDOTA_Ability_*` /
	 * `CDOTA_Item_*` classes carry it and ZERO hero units do (grepped
	 * 2026-08-22). Reading the wrong one returns absent and banks nothing,
	 * silently, for a whole corpus.
	 */
	FacetKey string `json:"facetKey"`
	/**
	 * `m_flPhysicalArmorValue`, read off the hero entity. Grepped present on
	 * all TEN `CDOTA_Unit_Hero_*` classes of `docs/generated/replay-schema.json`
	 * before this read was written, never recalled. Sampled `-1 (float32)` on
	 * `CDOTA_Unit_Hero_Broodmother`.
	 *
	 * No unit is claimed, no percentage-versus-fraction reading, nothing about
	 * what `-1` is. The field is banked and what it is WORTH is a measurement
	 * nobody has taken — the same register `DerivedDamageEvent.value`'s own
	 * warning uses in `packages/core/src/domain/replayDerived.ts`.
	 */
	PhysicalArmor float64 `json:"physicalArmor"`
	/**
	 * `m_flMagicalResistanceValue`, the same treatment one property over.
	 * Grepped present on the same ten hero classes; sampled
	 * `25 (float32)` on `CDOTA_Unit_Hero_Broodmother`. No unit, no meaning.
	 */
	MagicalResistance float64 `json:"magicalResistance"`
}

// The reads that fill this struct live in `onHero` (`positions.go`) rather than
// here, unlike `readGoldLost` and `readPlayerRanks` which own their own reads.
// The difference is which ENTITY they come off: those two walk arrays on a
// separate entity that `onEntity` dispatches to them, while these are plain
// properties of the very hero update `onHero` is already holding — the same
// place `m_iTeamNum` and `CBodyComponent.m_cellX` are read. Splitting them out
// would put the position gate and the reads that must precede it in two files,
// which is exactly the ordering a future edit must not get wrong.
