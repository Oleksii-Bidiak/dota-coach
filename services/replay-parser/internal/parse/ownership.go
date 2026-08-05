package parse

import (
	"sort"

	"github.com/dotabuff/manta"
)

// OwnedUnit is one CLASS of non-hero unit observed under a hero's ownership —
// Lone Druid's bear, Shadow Shaman's wards, a creep somebody dominated.
//
// Banked with the match rather than only used and dropped, for the reason the
// whole spec exists: a replay is gone inside 57 days, and "which units did a
// hero control, and when did that change" is a question the founder has already
// named for later (Chen, Enchantress, Helm of the Dominator, Doom). Four fields
// per class is the cheapest form of an answer that survives the replay.
//
// **The unit's own `npc_dota_*` key is NOT here, and cannot be.** Measured
// 2026-08-05 against all 20 string tables of a real replay: `m_iUnitNameIndex`
// resolves in none of them (a lane creep's 138 gives `EntityNames` ->
// "lane_bot_pathcorner_goodguys_2"). Valve's unit key exists only in the combat
// log's own name table. The class and `m_szUnitLabel` are what the wire says a
// unit IS.
type OwnedUnit struct {
	Class string `json:"class"`
	// The wire's own word for the unit — "spirit_bear", "courier", often empty.
	Label       string `json:"label,omitempty"`
	OwnerHeroID int32  `json:"ownerHeroId"`
	// Distinct entities of this class this hero owned during the match.
	Instances int `json:"instances"`
}

// ownerClass keys ownership by the pair, so one hero re-summoning a bear counts
// instances while two heroes owning the same class stay apart.
type ownerClass struct {
	owner int32
	class string
}

// ownershipCollector answers "which hero owns this non-hero unit" from the
// entity stream alone.
//
// `m_hOwnerNPC` is the whole mechanism, and it was chosen by measurement rather
// than by plausibility (2026-08-05, match 8849297323):
//
//	Spirit Bear    m_hOwnerNPC -> entity 1355 = CDOTA_Unit_Hero_LoneDruid
//	Serpent Ward   m_hOwnerNPC -> entity 1393 = CDOTA_Unit_Hero_ShadowShaman
//	courier        m_hOwnerNPC  INVALID (a player owns it, not an NPC)
//	lane/neutral   m_hOwnerNPC  INVALID
//
// So the field separates hero-owned units from everything else by itself, and a
// dominated creep — ownership that CHANGES mid-match — is the same field
// changing value, which needs no special case.
//
// The handle is resolved against `m_hSelectedHero`, the way slotFor does, so
// the answer is an entity IDENTITY. That matters here more than anywhere:
// `m_iPlayerID` is NOT a slot on this build — hero entities carry 0, 2, 4 … 18
// (twice the slot), so reading the bear's `m_iPlayerID = 2` as a slot would
// have credited 285 last hits to the Shadow Shaman, on the same team, with
// nothing downstream able to tell.
type ownershipCollector struct {
	// (owner entity, class) -> the distinct unit entities seen
	units map[ownerClass]map[int64]bool
	// (owner entity, class) -> its first non-empty m_szUnitLabel.
	//
	// Keyed by the PAIR and not by the class, which is not a detail: Valve
	// reuses generic classes for summons, so one match had
	// `CDOTA_BaseNPC_Creep_Neutral` covering both Enchantress's dominated
	// creeps ("enchanted_creep") and the Wraith King's skeletons. A per-class
	// label handed the Wraith King's 121 units the enchantress's word for them.
	labels map[ownerClass]string
}

func newOwnershipCollector() *ownershipCollector {
	return &ownershipCollector{
		units:  map[ownerClass]map[int64]bool{},
		labels: map[ownerClass]string{},
	}
}

// ownerHandle returns the entity index this unit points at as its owner, from
// whichever of the two handles carries one. `m_hOwnerNPC` is preferred: where
// both are set it is the NPC, while `m_hOwnerEntity` can be the player's
// controller.
func ownerHandle(e *manta.Entity) (int32, bool) {
	for _, path := range [...]string{"m_hOwnerNPC", "m_hOwnerEntity"} {
		if handle, ok := getUint(e, path); ok && handle != invalidHandle {
			return int32(handle & handleIndexMask), true
		}
	}
	return 0, false
}

// identity pairs an entity's index with its serial. The index ALONE is not an
// identity: Source 2 recycles it once an entity is destroyed, which is the
// normal life of exactly the units this counts — a ward recast twenty times
// through one match can reuse one index, and counting by index would report
// one instance for twenty.
func identity(e *manta.Entity) int64 {
	return int64(e.GetIndex())<<32 | int64(uint32(e.GetSerial()))
}

// observe records one entity update. It runs on EVERY non-hero entity update —
// millions per match — so the cost was measured rather than asserted: three
// parses of match 8849297323 with it took 26.6 / 26.9 / 29.2 s against
// 28.3 / 29.3 / 29.8 s with the call removed. The difference is below the
// run-to-run spread, and the version WITHOUT the call came out slower, which is
// how one can tell this is noise rather than a saving. Two property reads and a
// map write on a callback that already fires is not where the time goes.
func (o *ownershipCollector) observe(e *manta.Entity) {
	// BOTH handles, because neither covers the field alone (measured
	// 2026-08-05): the Spirit Bear and Serpent Wards carry `m_hOwnerNPC`, while
	// Invoker's forged spirits carry `m_hOwnerNPC` INVALID and name their hero
	// through `m_hOwnerEntity` instead. Reading only the first left Invoker out
	// of the candidate set and his forged spirits' last hits unattributed.
	//
	// Widening is safe because `resolve` keeps only owners that are HERO
	// entities PlayerResource named: a courier's `m_hOwnerEntity` points at the
	// player's controller, which is not one, so it still falls out.
	owner, ok := ownerHandle(e)
	if !ok {
		return
	}
	class := e.GetClassName()
	key := ownerClass{owner: owner, class: class}
	entities, seen := o.units[key]
	if !seen {
		entities = map[int64]bool{}
		o.units[key] = entities
	}
	entities[identity(e)] = true
	if _, known := o.labels[key]; !known {
		if label, ok := e.GetString("m_szUnitLabel"); ok && label != "" {
			o.labels[key] = label
		}
	}
}

// resolve turns owner ENTITIES into heroIds, dropping every owner that is not
// one of this match's ten heroes. Deterministic order — this lands in a stored
// row, and two parses of one replay must produce the same bytes.
func (o *ownershipCollector) resolve(
	selected [playerSlots]int32,
	heroID [playerSlots]int32,
) []OwnedUnit {
	owned := make([]OwnedUnit, 0, len(o.units))
	for key, entities := range o.units {
		for p := 0; p < playerSlots; p++ {
			if selected[p] != key.owner || heroID[p] <= 0 {
				continue
			}
			owned = append(owned, OwnedUnit{
				Class:       key.class,
				Label:       o.labels[key],
				OwnerHeroID: heroID[p],
				Instances:   len(entities),
			})
			break
		}
	}
	sort.Slice(owned, func(i, j int) bool {
		if owned[i].Class != owned[j].Class {
			return owned[i].Class < owned[j].Class
		}
		return owned[i].OwnerHeroID < owned[j].OwnerHeroID
	})
	return owned
}

// ownersOnTeam lists the heroes of `team` that own at least one non-hero unit —
// the candidate set for an attacker the hero map could not resolve.
func ownersOnTeam(owned []OwnedUnit, team uint32, teamOf map[int32]uint32) []int32 {
	seen := map[int32]bool{}
	heroes := make([]int32, 0, len(owned))
	for _, unit := range owned {
		if seen[unit.OwnerHeroID] || teamOf[unit.OwnerHeroID] != team {
			continue
		}
		seen[unit.OwnerHeroID] = true
		heroes = append(heroes, unit.OwnerHeroID)
	}
	sort.Slice(heroes, func(i, j int) bool { return heroes[i] < heroes[j] })
	return heroes
}
