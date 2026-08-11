package parse

import "sort"

// ItemPurchase is one `DOTA_COMBATLOG_PURCHASE` entry (SPEC-0042 §A).
//
// The stream exists because the VENDOR route to item data is closed, not
// because the replay is a nicer source: STRATZ serves `stats.itemPurchases`
// only for matches it has itself parsed, which is 5 of 521 public-cohort
// matches (measured 2026-08-09), and no refetch changes that. A rank-stratified
// sample is the only thing a bracket comparison can be built from, so items
// have to come from the replay the way the lane duel's numbers do.
type ItemPurchase struct {
	TimeSeconds float64 `json:"timeSeconds"`
	/**
	 * Match clock, and NEGATIVE before the horn — kept rather than dropped,
	 * because the strategy-window buy IS the starting-item decision, which is
	 * one of the `SKILL-CATALOG` rows this stream exists to unblock. STRATZ
	 * records those at -89 s and so do we. `floorDiv` in positions.go is what
	 * makes a negative clock count the right way.
	 */
	ClockSeconds int `json:"clockSeconds"`
	/**
	 * Valve's own key, e.g. `item_quelling_blade` — a NAME, never the number.
	 *
	 * The log's `value` is an index into THIS replay's combat-log name table
	 * and is not STRATZ's item id: replay 43 is `item_branches` where STRATZ 43
	 * is the sentry ward. Emitting the integer would repeat SPEC-0037's
	 * `value`-as-gold mistake, where a field was read as the thing its name
	 * suggested and agreed with the vendor on 1.1% of aligned events. A name
	 * also needs no decode table at all, unlike §F's npcIds.
	 */
	Item string `json:"item"`
	/** The buying hero, resolved through the same map the death streams use. */
	BuyerHeroID int32 `json:"buyerHeroId"`

	// Working state, never on the wire.
	buyerName string
	/**
	 * Paused-adjusted ticks at the moment of the entry. Banked rather than
	 * converted inline because `m_flGameStartTime` — the horn — is not
	 * published yet when the strategy-window purchases are logged, so an
	 * inline clock subtracts zero and reports pre-horn buys as if they
	 * happened two minutes in.
	 */
	effectiveTicks int64
	rawTimestamp   float64
}

// ItemUse is one `DOTA_COMBATLOG_ITEM` entry (SPEC-0044 §A) — an item being
// USED, which is a different event from buying one and the only one that says
// a player actually had it.
//
// The stream exists because counting purchases and calling it possession
// withdrew a shipped finding. `items.tp-discipline` fired on «zero TP purchases
// in a ≥30:00 game»; the dump measured 56 hero-slots that bought zero scrolls,
// owned no travel boots, and teleported 411 times between them. A purchase
// count does not measure availability, and no amount of care with the purchase
// stream would have revealed that — only this one does.
type ItemUse struct {
	TimeSeconds float64 `json:"timeSeconds"`
	/**
	 * Match clock, negative before the horn. Kept for the same reason the
	 * purchase stream keeps it and not because pre-horn USES are expected: a
	 * filter nobody asked for is how a stream starts disagreeing with its
	 * source, and the two streams having one clock convention is what lets
	 * anything join them.
	 */
	ClockSeconds int `json:"clockSeconds"`
	/**
	 * Valve's own key, e.g. `item_tpscroll`.
	 *
	 * Read from `inflictor_name`, where the log already carries it AS A NAME —
	 * unlike a PURCHASE, whose item is `value` through the name table. The two
	 * entry types spell the same fact differently, which is why this was read
	 * off a dump rather than assumed by analogy from its sibling.
	 */
	Item string `json:"item"`
	/**
	 * The hero that used it, from `attacker_name` — the OPPOSITE field to a
	 * purchase, where the player is `target_name`.
	 */
	UserHeroID int32 `json:"userHeroId"`

	// Working state, never on the wire — same two-phase shape as ItemPurchase.
	userName       string
	effectiveTicks int64
	rawTimestamp   float64
}

// resolveItemPurchases fills in BuyerHeroID from the map that is only complete
// once the parse is over, and reports the buyers that did not resolve.
//
// Same two-phase shape as the death streams and for the same reason: a purchase
// can be logged before PlayerResource has said which hero belongs to which
// slot — and the very first purchases of a match are pre-horn, so this is the
// common case here rather than the rare one.
func resolveItemPurchases(
	purchases []ItemPurchase,
	byName map[string]int32,
	clock func(effectiveTicks int64) int,
	startTime float64,
) map[string]int {
	unresolved := map[string]int{}
	for i := range purchases {
		id := byName[normalizeUnitName(purchases[i].buyerName)]
		purchases[i].BuyerHeroID = id
		purchases[i].TimeSeconds = purchases[i].rawTimestamp - startTime
		purchases[i].ClockSeconds = clock(purchases[i].effectiveTicks)
		if id == 0 {
			unresolved[purchases[i].buyerName]++
		}
	}
	return unresolved
}

// flushItemPurchases emits the attributed purchases in combat-log order.
//
// An unattributed purchase is DROPPED rather than emitted with a zero buyer or
// a guess: a record nobody can attach to a player is not data, and the count
// travels separately so the drop is visible instead of silent. Unlike a
// withheld creep stream, this never fails the parse — a purchase we cannot
// place costs one record, while a mis-placed one would put another player's
// build in somebody's report.
func flushItemPurchases(
	purchases []ItemPurchase,
	emit func(ItemPurchase) error,
) error {
	for _, purchase := range purchases {
		if purchase.BuyerHeroID == 0 {
			continue
		}
		if err := emit(purchase); err != nil {
			return err
		}
	}
	return nil
}

// resolveItemUses is `resolveItemPurchases` for the other entry type.
//
// Deliberately a second function rather than a shared generic one: the two
// streams resolve DIFFERENT wire fields (`target_name` against `attacker_name`)
// onto differently-named columns, and the one thing that must never happen here
// is the two being folded together until somebody "simplifies" the wrong half.
// The rule of three has not been reached; when a third stream needs this shape,
// that is when it earns an abstraction.
func resolveItemUses(
	uses []ItemUse,
	byName map[string]int32,
	clock func(effectiveTicks int64) int,
	startTime float64,
) map[string]int {
	unresolved := map[string]int{}
	for i := range uses {
		id := byName[normalizeUnitName(uses[i].userName)]
		uses[i].UserHeroID = id
		uses[i].TimeSeconds = uses[i].rawTimestamp - startTime
		uses[i].ClockSeconds = clock(uses[i].effectiveTicks)
		if id == 0 {
			unresolved[uses[i].userName]++
		}
	}
	return unresolved
}

// flushItemUses emits the attributed uses, dropping the rest — the same verdict
// `flushItemPurchases` makes and for the same reason: a record nobody can
// attach to a player is not data, and a MIS-attached one would put another
// player's consumables in somebody's report.
//
// Non-hero users are the common case here rather than an anomaly: a courier
// dropping an item and a ward being placed by a summon both reach this stream,
// and neither belongs to a hero's build. They resolve to nobody and disappear
// here, counted.
func flushItemUses(uses []ItemUse, emit func(ItemUse) error) error {
	for _, use := range uses {
		if use.UserHeroID == 0 {
			continue
		}
		if err := emit(use); err != nil {
			return err
		}
	}
	return nil
}

// unresolvedItemNames renders the diagnosis deterministically, the way
// `formatUnresolved` does for creep attackers: sorted, so two runs of one
// replay produce the same line. Shared by both item streams — the map it takes
// is the same shape whether the name failed to resolve as a buyer or as a user.
func unresolvedItemNames(unresolved map[string]int) []string {
	names := make([]string, 0, len(unresolved))
	for name := range unresolved {
		names = append(names, name)
	}
	sort.Strings(names)
	return names
}
