package parse

import (
	"fmt"
	"io"
	"sort"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
)

// DumpCombatLog prints what the combat log actually carries in THIS replay: a
// census by entry type, and a sample of DEATH entries with names resolved.
//
// The mechanical check `Dump` performs for entity properties, for the same
// reason. SPEC-0037 §F wants creep deaths joined to STRATZ's `csEvents` by
// (time, position, owner), and whether that join is possible at all depends on
// what the wire carries — not on what a reader assumes.
//
// Recorded because the first attempt got it wrong: the legacy
// `dota_combatlog` GAME EVENT produces nothing on a current replay (census:
// zero entries). Modern builds deliver the log as the
// `CMsgDOTACombatLogEntry` user message instead, which is what this hooks.
func DumpCombatLog(r io.Reader, w io.Writer, sample int) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}
	deaths := 0
	purchases := 0
	items := 0
	byType := map[string]int{}
	// Which item names appear as USES, and how often — the census that answers
	// «is a consumable's inventory reconstructible» rather than a sample that
	// merely suggests it (SPEC-0043 §A.4 rung 2, reopened 2026-08-10).
	itemUses := map[string]int{}

	// Per hero: TP scrolls bought, TP scrolls used, and whether the hero owns
	// Boots of Travel. A hero who USED more than they BOUGHT got scrolls from
	// somewhere else, which is a test of the free-grant claim from banked data
	// instead of from a demo lobby. Travel-boots owners are tracked because
	// their charge-free teleports are the confound that would fake the same
	// surplus.
	tpBought := map[string]int{}
	tpUsed := map[string]int{}
	hasBoT := map[string]bool{}

	// GOLD entries, added 2026-08-10 after the founder refused the claim that
	// per-event gold is unreachable from a replay: «GPM же якось рахується; не
	// вірю, що винагорода за конкретного кріпа ніде не записана». He was right,
	// and this file's sibling already half knew it — `units.go` records that
	// `gold_reason`/`xp_reason` are 0 on EVERY death entry, because gold and XP
	// travel as their own entry TYPES. Nobody pulled the thread, because the
	// measured fact about `value` on a DEATH entry was being carried as if it
	// settled the whole question.
	//
	// Decoding the reason enum is NOT required and is not attempted (it is not
	// in manta's vendored protos — the npcId situation again). A join needs
	// only the recipient, the amount and the clock, all three of which the
	// entry carries: `target_name`, `value`, `timestamp`.
	goldByReason := map[uint32]int{}
	goldValuesByReason := map[uint32]map[uint32]int{}
	goldSample := 0

	name := func(index uint32) string { return combatLogName(parser, index) }

	parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			byType[m.GetType().String()]++
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_PURCHASE {
				// The buyer is `target_name` and the item is `value` resolved
				// through the name table — SPEC-0042 §A, not a guess.
				switch name(m.GetValue()) {
				case "item_tpscroll":
					tpBought[name(m.GetTargetName())]++
				case "item_travel_boots", "item_travel_boots_2":
					hasBoT[name(m.GetTargetName())] = true
				}
				if purchases < sample {
					purchases++
					dumpPurchase(w, m, name)
				}
				return nil
			}
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_ITEM {
				used := name(m.GetInflictorName())
				itemUses[used]++
				// The USER is `attacker_name` here, not `target_name` — the
				// opposite of a PURCHASE entry, which is why it is read from
				// the dump rather than assumed to match.
				if used == "item_tpscroll" && m.GetIsAttackerHero() {
					tpUsed[name(m.GetAttackerName())]++
				}
				if items < sample {
					items++
					dumpItemUse(w, m, name)
				}
				return nil
			}
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_GOLD {
				reason := m.GetGoldReason()
				goldByReason[reason]++
				if goldValuesByReason[reason] == nil {
					goldValuesByReason[reason] = map[uint32]int{}
				}
				goldValuesByReason[reason][m.GetValue()]++
				if goldSample < sample {
					goldSample++
					fmt.Fprintf(w,
						"  GOLD t=%.2f target=%s (hero=%t) value=%d reason=%d\n",
						m.GetTimestamp(), name(m.GetTargetName()),
						m.GetIsTargetHero(), m.GetValue(), reason)
				}
				return nil
			}
			if m.GetType() != dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH ||
				deaths >= sample {
				return nil
			}
			deaths++
			fmt.Fprintf(w,
				"  t=%.2f target=%s (hero=%t illusion=%t) attacker=%s (hero=%t illusion=%t) "+
					"at (%.1f, %.1f) value=%d\n",
				m.GetTimestamp(), name(m.GetTargetName()), m.GetIsTargetHero(),
				m.GetIsTargetIllusion(), name(m.GetAttackerName()),
				m.GetIsAttackerHero(), m.GetIsAttackerIllusion(),
				m.GetLocationX(), m.GetLocationY(), m.GetValue(),
			)
			return nil
		})

	fmt.Fprintf(w,
		"## sample PURCHASE + DEATH entries (first %d of each)\n\n", sample)
	if err := parser.Start(); err != nil {
		return err
	}

	fmt.Fprintln(w, "\n## combat log census by type")
	fmt.Fprintln(w,
		"   (DOTA_COMBATLOG_PURCHASE is the one this dump was extended for:")
	fmt.Fprintln(w,
		"    STRATZ serves itemPurchases only for matches IT parsed — 5 of 521")
	fmt.Fprintln(w,
		"    public-cohort matches, measured 2026-08-09 — so a bracket")
	fmt.Fprintln(w,
		"    comparison for items is only reachable from the replay.)")
	names := make([]string, 0, len(byType))
	for n := range byType {
		names = append(names, n)
	}
	sort.Strings(names)
	for _, n := range names {
		fmt.Fprintf(w, "  %-48s %d\n", n, byType[n])
	}

	// Per reason code: how many payouts, and the value spread. A creep bounty
	// is a small number with many distinct values; a hero kill is large; a
	// passive tick is one constant. So the shape of the value histogram names
	// the candidate reason WITHOUT the enum — which is the whole point of
	// printing it rather than guessing which int means what.
	fmt.Fprintln(w, "\n## DOTA_COMBATLOG_GOLD by reason code (the enum is NOT decoded)")
	reasons := make([]int, 0, len(goldByReason))
	for r := range goldByReason {
		reasons = append(reasons, int(r))
	}
	sort.Ints(reasons)
	for _, r := range reasons {
		values := goldValuesByReason[uint32(r)]
		min, max, total, distinct := uint32(0), uint32(0), 0, len(values)
		first := true
		for v, count := range values {
			if first || v < min {
				min = v
			}
			if first || v > max {
				max = v
			}
			first = false
			total += int(v) * count
		}
		fmt.Fprintf(w,
			"  reason=%-4d entries=%-6d distinct values=%-5d range=%d..%d  sum=%d\n",
			r, goldByReason[uint32(r)], distinct, min, max, total)
	}

	fmt.Fprintln(w, "\n## DOTA_COMBATLOG_ITEM by item name (uses, not purchases)")
	used := make([]string, 0, len(itemUses))
	for n := range itemUses {
		used = append(used, n)
	}
	sort.Slice(used, func(i, j int) bool {
		if itemUses[used[i]] != itemUses[used[j]] {
			return itemUses[used[i]] > itemUses[used[j]]
		}
		return used[i] < used[j]
	})
	for _, n := range used {
		fmt.Fprintf(w, "  %-40s %d\n", n, itemUses[n])
	}

	fmt.Fprintln(w,
		"\n## item_tpscroll per hero: bought vs used (surplus = came from elsewhere)")
	fmt.Fprintln(w,
		"   A hero with NO travel boots and used > bought received scrolls the")
	fmt.Fprintln(w,
		"   log never sold them. Surplus 1 is explained by the starting scroll;")
	fmt.Fprintln(w,
		"   surplus ≥ 2 needs a repeating grant, which is the respawn claim.")
	heroes := map[string]bool{}
	for h := range tpBought {
		heroes[h] = true
	}
	for h := range tpUsed {
		heroes[h] = true
	}
	list := make([]string, 0, len(heroes))
	for h := range heroes {
		list = append(list, h)
	}
	sort.Strings(list)
	fmt.Fprintf(w, "  %-34s %7s %6s %8s  %s\n",
		"hero", "bought", "used", "surplus", "travel boots")
	for _, h := range list {
		fmt.Fprintf(w, "  %-34s %7d %6d %8d  %t\n",
			h, tpBought[h], tpUsed[h], tpUsed[h]-tpBought[h], hasBoT[h])
	}
	return nil
}

// dumpItemUse prints every field that could carry the used item and its user,
// for the same reason dumpPurchase does: the message has no item field, so
// which one holds it is a fact about this build. Nothing here commits — the
// verdict comes from a join, and for a consumable the check that matters is
// whether `uses ≤ purchases` holds per (hero, item) across a whole match.
func dumpItemUse(
	w io.Writer,
	m *dota.CMsgDOTACombatLogEntry,
	name func(uint32) string,
) {
	fmt.Fprintf(w,
		"  ITEM t=%.2f target=%s (hero=%t) attacker=%s (hero=%t)\n"+
			"       inflictor=%s value=%d value_as_name=%q damage_source=%s\n",
		m.GetTimestamp(), name(m.GetTargetName()), m.GetIsTargetHero(),
		name(m.GetAttackerName()), m.GetIsAttackerHero(),
		name(m.GetInflictorName()),
		m.GetValue(), name(m.GetValue()), name(m.GetDamageSourceName()),
	)
}

// dumpPurchase prints EVERY field that could plausibly carry the purchased
// item, raw and name-resolved, instead of printing the one a reader expects.
//
// The message has no item field (`CMsgDOTACombatLogEntry`, dota_shared_enums.
// proto:792 — 78 fields, none of them named for an item), so which field holds
// it is a question about this build and not about the schema. The repo has
// already paid once for assuming otherwise: SPEC-0037 read `value` on a DEATH
// entry as gold, and it is not gold — it matched STRATZ's bounty on 1.1% of
// 1,415 aligned events. So `value` is resolved BOTH ways here, as a number and
// as a name-table index, and the dump commits to neither.
//
// The verdict comes from the join, not from this output: a hero's decoded
// sequence has to agree with STRATZ's `itemPurchases` for the same match, the
// way §F decoded npcIds.
func dumpPurchase(
	w io.Writer,
	m *dota.CMsgDOTACombatLogEntry,
	name func(uint32) string,
) {
	fmt.Fprintf(w,
		"  PURCHASE t=%.2f target=%s (hero=%t) attacker=%s\n"+
			"           value=%d value_as_name=%q inflictor=%s damage_source=%s\n",
		m.GetTimestamp(), name(m.GetTargetName()), m.GetIsTargetHero(),
		name(m.GetAttackerName()),
		m.GetValue(), name(m.GetValue()),
		name(m.GetInflictorName()), name(m.GetDamageSourceName()),
	)
}

// DumpGold prints ONE LINE per `DOTA_COMBATLOG_GOLD` entry, machine-readable,
// so a caller can join them against the vendor's own per-event gold.
//
// The census in DumpCombatLog answered the first half — gold IS on the wire,
// and `reason=13` carries lane-creep-shaped values. It could not answer the
// second half, and said so: our `13+14` totals sit 1.2% off the vendor's event
// COUNT and 5.2% off its SUM for the same match, which is suggestive and not
// an identification. Denies, neutrals, couriers and buildings each move that
// either way. Only a per-event join names the code.
//
// Deliberately not a census and not a sample: the whole point is that the
// caller does the matching, so this prints raw rows and nothing else.
func DumpGold(r io.Reader, w io.Writer) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}
	name := func(index uint32) string { return combatLogName(parser, index) }
	fmt.Fprintln(w, "# t\ttarget\tvalue\treason\tisTargetHero")
	parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			if m.GetType() != dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_GOLD {
				return nil
			}
			fmt.Fprintf(w, "%.3f\t%s\t%d\t%d\t%t\n",
				m.GetTimestamp(), name(m.GetTargetName()), m.GetValue(),
				m.GetGoldReason(), m.GetIsTargetHero())
			return nil
		})
	return parser.Start()
}
