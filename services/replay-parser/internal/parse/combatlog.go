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
	byType := map[string]int{}

	name := func(index uint32) string { return combatLogName(parser, index) }

	parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			byType[m.GetType().String()]++
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_PURCHASE &&
				purchases < sample {
				purchases++
				dumpPurchase(w, m, name)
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
	return nil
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
