package parse

import "testing"

// The buyer map a real match produces, in the spelling the ENTITY side uses —
// `heroIDByName` normalizes both spellings onto the same key, which is what
// lets a combat-log `npc_dota_hero_juggernaut` find its id.
func testBuyers() map[string]int32 {
	return heroIDByName(
		[playerSlots]string{0: "CDOTA_Unit_Hero_Juggernaut", 1: "CDOTA_Unit_Hero_Lich"},
		[playerSlots]int32{0: 8, 1: 31},
	)
}

func collectPurchases(t *testing.T, purchases []ItemPurchase) []ItemPurchase {
	t.Helper()
	resolveItemPurchases(purchases, testBuyers(), func(t int64) int { return int(t) }, 0)
	var got []ItemPurchase
	if err := flushItemPurchases(purchases, func(p ItemPurchase) error {
		got = append(got, p)
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}
	return got
}

// The whole point of the stream, pinned. `is_target_hero` is FALSE on every
// PURCHASE entry even though the target IS the buying hero (measured on match
// 8934399513), so a filter on it yields an empty stream while every other test
// still passes. This test exists to fail if one is ever reintroduced: the
// records here carry exactly what the log carries — a hero name and no hero
// flag — and they must survive.
//
// The same mistake in its previous costume cost 76 hero-matches their summon
// last-hits (SPEC-0037), which is why this is a test and not a comment.
func TestPurchasesSurviveTheTargetHeroFlag(t *testing.T) {
	got := collectPurchases(t, []ItemPurchase{
		{Item: "item_tango", buyerName: "npc_dota_hero_juggernaut"},
		{Item: "item_branches", buyerName: "npc_dota_hero_lich"},
	})
	if len(got) != 2 {
		t.Fatalf("want 2 purchases, got %d — a target-hero filter is back", len(got))
	}
	if got[0].BuyerHeroID != 8 || got[1].BuyerHeroID != 31 {
		t.Fatalf("buyers resolved wrong: %d, %d", got[0].BuyerHeroID, got[1].BuyerHeroID)
	}
}

// Pre-horn purchases are the starting-item decision and must not be dropped
// the way the position stream drops pre-horn samples.
func TestPreHornPurchasesAreKept(t *testing.T) {
	got := collectPurchases(t, []ItemPurchase{
		{Item: "item_tango", effectiveTicks: -89, buyerName: "npc_dota_hero_juggernaut"},
	})
	if len(got) != 1 {
		t.Fatalf("the pre-horn buy was dropped — it is the starting-item decision")
	}
	if got[0].ClockSeconds != -89 {
		t.Fatalf("clock lost its sign: %d", got[0].ClockSeconds)
	}
}

// A buyer nobody can place is DROPPED and NAMED, never emitted against hero 0.
// Attributing another player's build is unfalsifiable downstream; a dropped
// record is a visible gap.
func TestUnresolvedBuyerIsDroppedAndNamed(t *testing.T) {
	purchases := []ItemPurchase{
		{Item: "item_tango", buyerName: "npc_dota_hero_juggernaut"},
		{Item: "item_blink", buyerName: "npc_dota_hero_someone_else"},
	}
	unresolved := resolveItemPurchases(purchases, testBuyers(), func(t int64) int { return int(t) }, 0)
	names := unresolvedItemBuyers(unresolved)
	if len(names) != 1 || names[0] != "npc_dota_hero_someone_else" {
		t.Fatalf("want the unplaced buyer named, got %v", names)
	}
	var got []ItemPurchase
	if err := flushItemPurchases(purchases, func(p ItemPurchase) error {
		got = append(got, p)
		return nil
	}); err != nil {
		t.Fatalf("flush: %v", err)
	}
	if len(got) != 1 || got[0].Item != "item_tango" {
		t.Fatalf("the unattributed purchase reached the stream: %v", got)
	}
}

// Deterministic diagnosis: two runs of one replay produce the same line.
func TestUnresolvedBuyersAreSorted(t *testing.T) {
	names := unresolvedItemBuyers(map[string]int{"zeus": 1, "axe": 2, "morphling": 3})
	want := []string{"axe", "morphling", "zeus"}
	for i := range want {
		if names[i] != want[i] {
			t.Fatalf("want %v, got %v", want, names)
		}
	}
}
