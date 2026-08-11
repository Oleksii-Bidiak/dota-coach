package parse

import "fmt"

// The `m_vecPlayerData` array has ELEVEN slots, not ten (SPEC-0050 §A).
//
// Measured across all 16 replays on disk (2026-08-11, `docs/REPLAY-INVENTORY.md`
// Part 2): index `0010` exists and reads 0. It is a DIFFERENT array from
// `m_vecPlayerTeamData`, whose ten slots pin the heroes and are bounded by
// `playerSlots` — folding the two bounds together would silently drop slot 10,
// and folding the two readers together would drop it without anybody noticing.
const playerDataSlots = 11

// PlayerRank is one slot of `m_vecPlayerData` as the wire states it, and
// nothing more (SPEC-0050 §A / ADR-0019 gate 2).
//
// `rankTier` is Valve's medal×10 + stars encoding — the same one
// `bracketFromRankTier` already accepts from OpenDota and STRATZ — banked
// VERBATIM, including 0.
//
// **Neither field carries `omitempty`, and that is the whole design.** Slot 0
// and rank tier 0 are both legal readings that `omitempty` would delete from the
// wire: 0 means «no rank on record» and it happens to REAL players, not only to
// the empty slot (match 8916184747, index `0006`). A dropped key would then
// arrive on the TypeScript side as «this slot was never on the wire», which is a
// different statement, and the corpus it would be banked into cannot be
// re-parsed once the replay expires.
type PlayerRank struct {
	/** Index into `m_vecPlayerData` — 0..10, not 0..9. */
	Slot int `json:"slot"`
	/** Valve's medal×10 + stars, verbatim. 0 = no rank on record. */
	RankTier int32 `json:"rankTier"`
}

// readPlayerRanks fills the rank slots from one PlayerResource update.
//
// `seen` is what keeps ABSENT distinct from ZERO: `getInt` answers false only
// when the property is truly missing (`coerceInt(nil)`), so a slot the wire
// never named produces no row at all, while a slot the wire says is 0 produces a
// row saying 0. The spec turns on that difference — «a slot missing from the
// wire is absent, not 0».
//
// Called on every PlayerResource update, so the last reading wins. That is the
// FINAL state of the entity, which is what a rank is: manta keeps entity state
// across updates, so an early update that predates the rank being populated is
// overwritten by a later one rather than sticking.
func readPlayerRanks(
	e entity,
	tier *[playerDataSlots]int32,
	seen *[playerDataSlots]bool,
) {
	for p := 0; p < playerDataSlots; p++ {
		if value, ok := getInt(e, fmt.Sprintf(
			"m_vecPlayerData.%04d.m_iRankTier", p)); ok {
			tier[p] = int32(value)
			seen[p] = true
		}
	}
}

// flushPlayerRanks emits one row per slot the wire named, in slot order.
//
// Nothing is dropped and nothing is fabricated: a rank of 0 is emitted as 0, and
// a slot with no reading is emitted not at all. Unlike the item streams there is
// no attribution to fail here — a rank belongs to a slot, and the slot is the
// wire's own index — so this stream has no unresolved list and no way to
// withhold itself.
func flushPlayerRanks(
	tier *[playerDataSlots]int32,
	seen *[playerDataSlots]bool,
	emit func(PlayerRank) error,
) error {
	for p := 0; p < playerDataSlots; p++ {
		if !seen[p] {
			continue
		}
		if err := emit(PlayerRank{Slot: p, RankTier: tier[p]}); err != nil {
			return err
		}
	}
	return nil
}
