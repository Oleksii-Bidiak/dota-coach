package parse

import (
	"fmt"
	"io"
	"sort"
	"strings"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
)

// DumpUnits reports what the replay says about NON-HERO units that a player
// owns. It is the measurement behind `ownership.go`, kept because its four
// sections are the evidence for four claims that would otherwise be assertions
// — and because the next hero-owned unit that goes unresolved is diagnosed by
// re-running exactly this.
//
// What it settled (2026-08-05, match 8849297323, a Lone Druid game whose creep
// stream the parser was withholding):
//
//  1. The entity DOES carry its owner: `m_hOwnerNPC` -> the owning hero's
//     entity, which is the entity `m_hSelectedHero` names. See ownership.go.
//  2. `m_iPlayerID` is NOT a slot on this build — hero entities carry
//     0, 2, 4 … 18. Reading the bear's 2 as a slot names the wrong hero.
//  3. The entity does NOT carry its own `npc_dota_*` key: `m_iUnitNameIndex`
//     resolves in NONE of the replay's 20 string tables. Checked against a
//     lane creep, where the right answer is known by eye — `EntityNames` gives
//     "lane_bot_pathcorner_goodguys_2". So there is no entity->log-name edge.
//  4. `UNIT_SUMMONED` combat-log entries: ZERO. Valve does not state ownership
//     in the log either.
//
// Which is why the attribution ended up needing the log's last-hit counter as
// its second source (creeps.go, attributeOwned): the census here is the only
// half of the answer the entity stream can give.
//
// A second run (match 8919981737, an Enchantress game) settled three more:
//
//  5. `attacker_team` SEPARATES a wild neutral from a dominated one, and the
//     collision it resolves is real rather than theoretical — the same names
//     appear on both sides inside one match: `neutral_enraged_wildkin` team 4
//     ×1 and team 2 ×8, `neutral_mud_golem_split` 4×2 / 2×1,
//     `neutral_polar_furbolg_ursa_warrior` 4×3 / 2×2. Neutral team is 4; a
//     dominated creep joins its owner's. This is a field the collector already
//     reads for `IsDeny`.
//  6. Hero deaths NAME their killer, including non-heroes — this replay has a
//     hero killed by a team-2 `npc_dota_neutral_mud_golem` (Enchantress's
//     dominated creep) and two by team-3 Wraith King skeletons. Nothing in the
//     corpus knows this today: `killerHeroId` is simply ABSENT for such a
//     death, indistinguishable from "unknown".
//  7. `gold_reason`/`xp_reason` are 0 on EVERY death entry, hero kills
//     included — gold and XP travel as their own entry types. Their reason
//     codes are opaque ints (the enum is not in manta's vendored protos), so
//     «does a neutral's kill pay anybody» is NOT answered here and must not be
//     guessed: that is the npcId situation again, and it needs the same kind of
//     correlated decode.
//
// Cheap by the same rule DumpClock records: a full e.Map() on every update runs
// for tens of minutes on a 100 MB demo. Full maps are printed only on the FIRST
// sighting of each distinct non-hero unit class, and once more for the class
// under study after it has settled.
func DumpUnits(r io.Reader, w io.Writer, focus string) error {
	parser, err := manta.NewStreamParser(r)
	if err != nil {
		return fmt.Errorf("manta: %w", err)
	}
	census := map[string]int{}
	dumped := map[string]bool{}
	tables := []string{}
	heroClassAt := map[int32]string{}
	heroPlayerIDAt := map[int32]int32{}
	var selected [playerSlots]int32
	var heroID [playerSlots]int32
	focusUpdates := 0
	// What the focus class carried at its settled update, resolved after the
	// parse when the string tables are complete.
	nameIndexOf := map[string]int64{}
	owners := map[string]uint64{}
	// Properties that could name an owner. Printed for every non-hero unit
	// class so a second hero-owned unit is visible in the same run.
	needles := []string{"Owner", "PlayerID", "Team", "Name", "Unit"}

	// Table names are not discoverable through manta's public API — the
	// registry is unexported and LookupStringByIndex takes a name. Collecting
	// them from the creation messages is the only way to ask "which table
	// spells unit names?" instead of guessing one.
	parser.Callbacks.OnCSVCMsg_CreateStringTable(
		func(m *dota.CSVCMsg_CreateStringTable) error {
			tables = append(tables, m.GetName())
			return nil
		})

	// Per attacker NAME, what the combat log's own last-hit counter does. The
	// question this settles: does a hero-owned unit carry its OWN counter
	// (useless for attribution) or the owner's (a link from the wire itself)?
	type attackerStats struct {
		deaths, denies           int
		minLastHits, maxLastHits uint32
		teams                    map[uint32]int
	}
	byAttacker := map[string]*attackerStats{}
	// Every DEATH entry, hero-flagged attacker or not, split by what died and
	// which TEAM the killer was on. Two questions ride on this census:
	//
	//  1. Can we say WHICH neutral killed a hero? Today `killerHeroId` is simply
	//     absent for such a death and it is indistinguishable from "unknown".
	//  2. Is a wild neutral separable from a DOMINATED one? Their log names are
	//     identical, but a dominated creep joins its owner's team — so if the
	//     entry's `attacker_team` is 4 for one and 2/3 for the other, a field we
	//     already read settles a collision that looked unsolvable.
	killsOfHeroes := map[string]int{}
	killsOfOthers := map[string]int{}
	payouts := map[string]int{}
	heroDeaths := 0
	logKey := func(name string, team uint32, isHero bool) string {
		return fmt.Sprintf("%-44s team %d hero=%t", name, team, isHero)
	}
	logName := func(index uint32) string {
		if s, ok := parser.LookupStringByIndex(combatLogNames, int32(index)); ok {
			return s
		}
		return fmt.Sprintf("<unresolved %d>", index)
	}
	// Valve's own statement of who owns what, if it is on the wire: a
	// UNIT_SUMMONED entry names the summoner and the summoned unit in the SAME
	// spelling the death entries use. That would be a link needing neither a
	// naming convention nor a behavioural inference.
	summons := map[string]int{}
	parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_UNIT_SUMMONED {
				summons[fmt.Sprintf("%s (hero=%t) summoned %s",
					logName(m.GetAttackerName()), m.GetIsAttackerHero(),
					logName(m.GetTargetName()))]++
			}
			// Gold and XP are their OWN entry types, not fields on a death —
			// measured after `gold_reason`/`xp_reason` came back 0 on every
			// hero death, including kills by heroes. Counted by reason so the
			// «does a neutral's kill pay anyone» question has a denominator.
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_GOLD {
				payouts[fmt.Sprintf("GOLD reason=%d", m.GetGoldReason())]++
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_XP {
				payouts[fmt.Sprintf("XP   reason=%d", m.GetXpReason())]++
				return nil
			}
			if m.GetType() != dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH {
				return nil
			}
			if m.GetIsTargetHero() && !m.GetIsTargetIllusion() {
				heroDeaths++
			}
			key := logKey(logName(m.GetAttackerName()), m.GetAttackerTeam(),
				m.GetIsAttackerHero())
			if m.GetIsTargetHero() {
				// gold/xp reasons carried on the hero-death entry itself: the
				// founder's open question is whether a kill by a NEUTRAL pays
				// anybody, and this is where the wire would say so.
				killsOfHeroes[fmt.Sprintf("%s gold=%d xp=%d value=%d",
					key, m.GetGoldReason(), m.GetXpReason(), m.GetValue())]++
			} else if !m.GetIsTargetBuilding() {
				killsOfOthers[key]++
			}
			if m.GetIsTargetHero() || m.GetIsTargetBuilding() {
				return nil
			}
			// EVERY attacker now, not just the hero-flagged ones. The question
			// this answers decides whether the summons hole is cheap or hard:
			// does a SUMMON's own entry carry the owner's last-hit counter, the
			// way the bear's did? If it does, the two-source rule already in
			// creeps.go extends to it unchanged. If the field is 0 or absent,
			// the counter cannot be the link and something else must be.
			name := fmt.Sprintf("%-44s hero=%t", logName(m.GetAttackerName()),
				m.GetIsAttackerHero())
			stats, seen := byAttacker[name]
			if !seen {
				stats = &attackerStats{
					minLastHits: m.GetLastHits(),
					teams:       map[uint32]int{},
				}
				byAttacker[name] = stats
			}
			stats.deaths++
			stats.teams[m.GetAttackerTeam()]++
			if m.GetAttackerTeam() == m.GetTargetTeam() {
				stats.denies++
			}
			if m.GetLastHits() < stats.minLastHits {
				stats.minLastHits = m.GetLastHits()
			}
			if m.GetLastHits() > stats.maxLastHits {
				stats.maxLastHits = m.GetLastHits()
			}
			return nil
		})

	parser.OnEntity(func(e *manta.Entity, _ manta.EntityOp) error {
		class := e.GetClassName()
		if strings.HasPrefix(class, "CDOTA_Unit_Hero_") {
			heroClassAt[e.GetIndex()] = class
			if id, ok := getInt(e, "m_iPlayerID"); ok {
				heroPlayerIDAt[e.GetIndex()] = int32(id)
			}
			return nil
		}
		if class == "CDOTA_PlayerResource" {
			for p := 0; p < playerSlots; p++ {
				if id, ok := getInt(e, fmt.Sprintf("m_vecPlayerTeamData.%04d.m_nSelectedHeroID", p)); ok && id > 0 {
					heroID[p] = int32(id)
				}
				if h, ok := getUint(e, fmt.Sprintf("m_vecPlayerTeamData.%04d.m_hSelectedHero", p)); ok && h != invalidHandle {
					selected[p] = int32(h & handleIndexMask)
				}
			}
			return nil
		}
		if !strings.HasPrefix(class, "CDOTA_") {
			return nil
		}
		census[class]++

		if !dumped[class] {
			dumped[class] = true
			fmt.Fprintf(w, "\n## first sighting: %s (entity %d)\n", class, e.GetIndex())
			printKeys(w, e, needles)
			// Collected for classes whose combat-log spelling is already known
			// (a lane creep is `npc_dota_creep_*`), so the name-table question
			// is settled against a unit whose answer we can check by eye.
			if index, ok := getInt(e, "m_iUnitNameIndex"); ok {
				nameIndexOf[class] = index
			}
		}
		// The first sighting is the entity's CREATION, where an owner handle is
		// routinely still unset. A settled update is what says whether the
		// property is merely present or actually populated.
		if focus != "" && strings.Contains(class, focus) {
			focusUpdates++
			if focusUpdates == 200 {
				fmt.Fprintf(w, "\n## %s, update #200 — EVERY property\n", class)
				printKeys(w, e, nil)
				for _, path := range []string{
					"m_hOwnerEntity", "m_hOwnerNPC", "m_iPlayerID",
					"m_nPlayerOwnerID", "m_iEconSpecifyingPlayerID",
				} {
					if v, ok := getUint(e, path); ok {
						owners[path] = v
					}
				}
			}
		}
		return nil
	})

	if err := parser.Start(); err != nil {
		return err
	}

	fmt.Fprintln(w, "\n## which string table spells a unit name?")
	fmt.Fprintf(w, "string tables in this replay: %s\n", strings.Join(tables, ", "))
	for _, class := range sortedKeys(nameIndexOf) {
		if !strings.HasPrefix(class, "CDOTA_Unit_") &&
			!strings.HasPrefix(class, "CDOTA_BaseNPC") {
			continue
		}
		fmt.Fprintf(w, "\n  %s: m_iUnitNameIndex = %d\n", class, nameIndexOf[class])
		for _, table := range tables {
			value, ok := parser.LookupStringByIndex(table, int32(nameIndexOf[class]))
			if !ok {
				continue
			}
			fmt.Fprintf(w, "    %-24s -> %q\n", table, value)
		}
	}

	fmt.Fprintln(w, "\n## owner candidates, decoded")
	for _, path := range sortedKeys(owners) {
		value := owners[path]
		line := fmt.Sprintf("  %-28s = %d", path, value)
		if strings.HasPrefix(path, "m_h") {
			index := int32(value & handleIndexMask)
			line += fmt.Sprintf("  -> entity %d", index)
			if class, ok := heroClassAt[index]; ok {
				line += fmt.Sprintf(" = %s", class)
			} else {
				line += " = (not a hero entity)"
			}
		}
		fmt.Fprintln(w, line)
	}

	fmt.Fprintln(w, "\n## PlayerResource slots")
	for p := 0; p < playerSlots; p++ {
		fmt.Fprintf(w, "  slot %d: heroId %-4d entity %-6d m_iPlayerID %-3d %s\n",
			p, heroID[p], selected[p], heroPlayerIDAt[selected[p]],
			heroClassAt[selected[p]])
	}

	fmt.Fprintf(w, "\n## gold/XP payouts by reason (%d real hero deaths)\n", heroDeaths)
	for _, key := range sortedKeys(payouts) {
		fmt.Fprintf(w, "  %s  ×%d\n", key, payouts[key])
	}

	fmt.Fprintln(w, "\n## who killed HEROES (every DEATH entry, by attacker team)")
	for _, key := range sortedKeys(killsOfHeroes) {
		fmt.Fprintf(w, "  %s  ×%d\n", key, killsOfHeroes[key])
	}

	fmt.Fprintln(w, "\n## who killed NON-hero units (every attacker, not just heroes)")
	for _, key := range sortedKeys(killsOfOthers) {
		fmt.Fprintf(w, "  %s  ×%d\n", key, killsOfOthers[key])
	}

	fmt.Fprintln(w, "\n## combat-log UNIT_SUMMONED entries")
	for _, line := range sortedKeys(summons) {
		fmt.Fprintf(w, "  %-70s ×%d\n", line, summons[line])
	}

	fmt.Fprintln(w, "\n## combat-log creep-kill attackers (last-hit counter)")
	for _, name := range sortedKeys(byAttacker) {
		stats := byAttacker[name]
		fmt.Fprintf(w, "  %-34s deaths %-5d denies %-4d lastHits %d..%d  teams %v\n",
			name, stats.deaths, stats.denies,
			stats.minLastHits, stats.maxLastHits, stats.teams)
	}

	fmt.Fprintln(w, "\n## non-hero CDOTA entity census (updates, not instances)")
	for _, class := range sortedKeys(census) {
		fmt.Fprintf(w, "  %-52s %d\n", class, census[class])
	}
	return nil
}

// printKeys writes the entity's properties, sorted, keeping only those whose
// name contains one of `needles` (all of them when needles is nil).
func printKeys(w io.Writer, e *manta.Entity, needles []string) {
	lines := make([]string, 0)
	for key, value := range e.Map() {
		if !matchesAny(key, needles) {
			continue
		}
		lines = append(lines, fmt.Sprintf("  %s = %v (%T)", key, value, value))
	}
	sort.Strings(lines)
	for _, line := range lines {
		fmt.Fprintln(w, line)
	}
}

func matchesAny(key string, needles []string) bool {
	if needles == nil {
		return true
	}
	for _, needle := range needles {
		if strings.Contains(key, needle) {
			return true
		}
	}
	return false
}

func sortedKeys[V any](m map[string]V) []string {
	keys := make([]string, 0, len(m))
	for key := range m {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	return keys
}
