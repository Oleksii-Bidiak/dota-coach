package parse

import (
	"fmt"
	"io"
	"sort"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
)

// The interned name table combat log entries index into. Entry names arrive as
// uint32 indices, not strings — resolving them is the whole reason this dump
// exists rather than a guess about field types.
const combatLogNames = "CombatLogNames"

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
	byType := map[string]int{}

	name := func(index uint32) string {
		if s, ok := parser.LookupStringByIndex(combatLogNames, int32(index)); ok {
			return s
		}
		return fmt.Sprintf("<unresolved %d>", index)
	}

	parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			byType[m.GetType().String()]++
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

	fmt.Fprintf(w, "## sample DEATH entries (first %d)\n\n", sample)
	if err := parser.Start(); err != nil {
		return err
	}

	fmt.Fprintln(w, "\n## combat log census by type")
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
