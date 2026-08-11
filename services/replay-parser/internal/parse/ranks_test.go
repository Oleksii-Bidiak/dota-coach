package parse

import (
	"fmt"
	"testing"
)

// SPEC-0050 §A. Every assertion here is about one distinction — «the wire said
// 0» against «the wire said nothing» — because that is the distinction the
// measurement this stream exists for is built on, and it is invisible in a
// zero-valued Go array.
//
// The fixtures drive `onEntity`, not `readPlayerRanks`, so what is proven is
// that the stream is CONNECTED: a reader nobody calls passes its own unit test
// happily (this repo has shipped exactly that once, `deps.replays` undefined on
// a live request).

// playerData names ranks by slot on the m_vecPlayerData array — a DIFFERENT
// array from the one `playerResource` above writes, which is the point.
//
// int32 because that is the width manta reports these at; the coercion layer is
// what makes the width irrelevant (coerce_test.go), and this fixture pins the
// property PATH rather than the representation.
func playerData(tiers map[int]int32) fakeEntity {
	props := map[string]any{}
	for slot, tier := range tiers {
		props[fmt.Sprintf("m_vecPlayerData.%04d.m_iRankTier", slot)] = tier
	}
	return fakeEntity{class: "CDOTA_PlayerResource", index: 2, props: props}
}

func collectRanks(t *testing.T, x *extractor) []PlayerRank {
	t.Helper()
	var rows []PlayerRank
	if err := flushPlayerRanks(&x.rankTier, &x.rankSeen, func(r PlayerRank) error {
		rows = append(rows, r)
		return nil
	}); err != nil {
		t.Fatalf("flushPlayerRanks: %v", err)
	}
	return rows
}

// The measured shape of a real replay: ELEVEN slots, a real player with no rank
// on record among the ten, and the eleventh slot reading 0 as it always does.
// Nothing is dropped, nothing is repaired, nothing is fabricated.
func TestPlayerRanksBankEverySlotTheWireNames(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(playerData(map[int]int32{
		0: 24, 1: 31, 2: 21, 3: 24, 4: 24,
		// Slot 6 is the measured case from match 8916184747: a REAL player whose
		// rank tier is 0. It must survive as 0 — «no rank on record» is an answer.
		5: 32, 6: 0, 7: 22, 8: 25, 9: 30,
		// The eleventh slot. Present on every replay swept, always 0, and
		// indistinguishable from slot 6 by its value alone — which is why this
		// parser takes no position on which of the two it is.
		10: 0,
	}))

	rows := collectRanks(t, match.x)

	if len(rows) != 11 {
		t.Fatalf("rows = %d, want 11 (the array has eleven slots, not ten)", len(rows))
	}
	want := []int32{24, 31, 21, 24, 24, 32, 0, 22, 25, 30, 0}
	for slot, tier := range want {
		if rows[slot].Slot != slot {
			t.Errorf("row %d has slot %d", slot, rows[slot].Slot)
		}
		if rows[slot].RankTier != tier {
			t.Errorf("slot %d rankTier = %d, want %d", slot, rows[slot].RankTier, tier)
		}
	}
}

// The other half of the same rule, and the one a zero-valued array gets wrong by
// default: a slot the wire never mentioned produces NO row. Reporting it as 0
// would invent ranks for players who are not in the match — and 0 already means
// something else.
func TestASlotMissingFromTheWireIsAbsentNotZero(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(playerData(map[int]int32{0: 51, 1: 0, 2: 43, 3: 55, 4: 52}))

	rows := collectRanks(t, match.x)

	if len(rows) != 5 {
		t.Fatalf("rows = %d, want 5 — only the slots the wire named", len(rows))
	}
	for _, row := range rows {
		if row.Slot > 4 {
			t.Errorf("slot %d was never on the wire and still produced a row", row.Slot)
		}
	}
	// The one that IS on the wire as zero stays on the wire as zero: absence and
	// zero are different answers and this fixture holds both at once.
	if rows[1].RankTier != 0 {
		t.Errorf("slot 1 rankTier = %d, want 0", rows[1].RankTier)
	}
}

// PlayerResource updates all match long, so what is banked is the LAST reading —
// the entity's final state. The rank is populated after the entity is created,
// so an early update that reads 0 must not pin the slot at 0 forever.
func TestTheLastRankReadingWins(t *testing.T) {
	match := newScriptedMatch(t)
	match.send(playerData(map[int]int32{0: 0}))
	match.send(playerData(map[int]int32{0: 74}))

	rows := collectRanks(t, match.x)

	if len(rows) != 1 || rows[0].RankTier != 74 {
		t.Fatalf("rows = %+v, want one slot-0 row reading 74", rows)
	}
}
