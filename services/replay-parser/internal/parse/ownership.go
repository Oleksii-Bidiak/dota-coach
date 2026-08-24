package parse

import (
	"sort"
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

// OwnedUnitSample is one hero-second of TIME-AWARE ownership — which specific
// unit(s), by identity, a hero controlled AT THAT SECOND, beside
// `positionSample` and `resourceSample`.
//
// SPEC-0086 Task 2 (01.3-09). Four facts a reader will otherwise be bitten by:
//
//  1. Emitted from the SAME `maybeEmit` flush loop as `positionSample` and
//     `resourceSample`, and INSIDE the same guard, so corpse rejection is
//     free by construction and no consumer has to re-derive a staleness
//     rule.
//  2. The ABSENCE of a row for a hero-second means that hero owned nothing
//     at that second, and is readable only against the positional row of
//     the same second — a dead hero has neither.
//  3. `UnitID` is `identity()`'s entity index shifted left 32 bits with the
//     serial in the low bits, so it is stable WITHIN one parse and
//     MEANINGLESS across parses. Its magnitude stays inside JavaScript's
//     safe-integer range because an entity index is bounded by
//     `handleIndexMask`.
//  4. The aggregate `OwnedUnit` above is NOT superseded by this stream: it
//     answers "across the whole match", this answers "at this second", and
//     both are banked.
type OwnedUnitSample struct {
	TimeSeconds int    `json:"timeSeconds"`
	OwnerHeroID int32  `json:"ownerHeroId"`
	Class       string `json:"class"`
	// The wire's own word for the unit, on OwnedUnit.Label's own terms.
	Label  string `json:"label,omitempty"`
	UnitID int64  `json:"unitId"`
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

	// SPEC-0086 Task 2 (01.3-09). The LIVE view beside the two accumulating
	// maps above, never instead of them: `units`/`labels` are a claim about
	// the WHOLE MATCH and this task does not change what that claim means.
	//
	// `live` is the CURRENT (owner, class) key each identity is counted
	// under; `byOwner` is the reverse index, owner entity -> its live
	// identities, so `ownedAt` can list one owner's units without scanning
	// every identity this collector has ever seen. Both are written ONLY
	// from `observe` and `retire` below — never from anything that also
	// touches `units`/`labels`.
	live    map[int64]ownerClass
	byOwner map[int32]map[int64]bool
}

func newOwnershipCollector() *ownershipCollector {
	return &ownershipCollector{
		units:   map[ownerClass]map[int64]bool{},
		labels:  map[ownerClass]string{},
		live:    map[int64]ownerClass{},
		byOwner: map[int32]map[int64]bool{},
	}
}

// ownerHandle returns the entity index this unit points at as its owner, from
// whichever of the two handles carries one. `m_hOwnerNPC` is preferred: where
// both are set it is the NPC, while `m_hOwnerEntity` can be the player's
// controller.
func ownerHandle(e entity) (int32, bool) {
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
func identity(e entity) int64 {
	return int64(e.GetIndex())<<32 | int64(uint32(e.GetSerial()))
}

// observe records one entity update. It runs on EVERY non-hero entity update —
// millions per match — so the cost was measured rather than asserted: three
// parses of match 8849297323 with it took 26.6 / 26.9 / 29.2 s against
// 28.3 / 29.3 / 29.8 s with the call removed. The difference is below the
// run-to-run spread, and the version WITHOUT the call came out slower, which is
// how one can tell this is noise rather than a saving. Two property reads and a
// map write on a callback that already fires is not where the time goes.
func (o *ownershipCollector) observe(e entity) {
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
		// SPEC-0086 Task 2. An owner handle that stopped resolving retires
		// this identity from the LIVE view ONLY — the exit `ownerHandle
		// returning not-ok on a unit that was live` the task names. A unit
		// that was never live has nothing to retire, so this is a no-op on
		// the ordinary case: every entity with no owner at all reaches here.
		o.retireIdentity(identity(e))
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

	// SPEC-0086 Task 2. The live view, beside the aggregate bookkeeping above
	// and never instead of it.
	id := identity(e)
	if life, known := getUint(e, "m_lifeState"); known && life != 0 {
		// A unit the wire has shown dead is dropped from the live view. The
		// AGGREGATE above already counted it — deliberately: it belonged to
		// this owner at some point in the match, which is what the aggregate
		// has always meant, and that claim does not un-happen on death.
		o.retireIdentity(id)
		return
	}
	// Alive, or the wire has never shown a life state at all — the
	// `resourcesSeen` discipline `heroTrack` already carries (positions.go):
	// absence is not death, and inventing one is the mistake this repo does
	// not make.
	if oldKey, wasLive := o.live[id]; wasLive && oldKey != key {
		// A re-dominated creep MOVES rather than appearing twice: drop it
		// from its old owner's set before recording the new one.
		if set := o.byOwner[oldKey.owner]; set != nil {
			delete(set, id)
		}
	}
	o.live[id] = key
	set, seenOwner := o.byOwner[owner]
	if !seenOwner {
		set = map[int64]bool{}
		o.byOwner[owner] = set
	}
	set[id] = true
}

// retireIdentity drops `id` from the LIVE view only — never from
// `units`/`labels`, which stay a claim about the whole match. A no-op when
// `id` was never live, which is the common case on both call sites below.
func (o *ownershipCollector) retireIdentity(id int64) {
	key, wasLive := o.live[id]
	if !wasLive {
		return
	}
	delete(o.live, id)
	if set := o.byOwner[key.owner]; set != nil {
		delete(set, id)
	}
}

// retire drops an identity from the live view on DELETION — manta's own
// `EntityOpDeleted`, never `EntityOpLeft` (see positions.go's `onEntity` for
// why: `Left` means the entity merely left the PVS and still exists).
//
// The aggregate `units`/`labels` maps are untouched by design: this stream
// answers "at this second", the aggregate answers "across the whole match",
// and a unit leaving the match for good does not retroactively un-happen its
// aggregate membership.
func (o *ownershipCollector) retire(e entity) {
	o.retireIdentity(identity(e))
}

// OwnedUnitRef is one unit `ownedAt` returns — a hero's LIVE ownership at the
// instant of the call, not yet a wire row. `positions.go`'s `maybeEmit` turns
// each into one `OwnedUnitSample`.
type OwnedUnitRef struct {
	Class  string
	Label  string
	UnitID int64
}

// ownedAt lists `owner`'s live units, sorted by class then identity — the
// determinism `resolve`'s own sort exists for, restated here because this
// return value lands in a stored row and two parses of one replay must
// produce the same bytes. Built fresh on every call rather than cached: the
// caller runs this once per alive hero per match second, the same cadence
// `resolve`'s sort is amortised over.
func (o *ownershipCollector) ownedAt(owner int32) []OwnedUnitRef {
	ids := o.byOwner[owner]
	if len(ids) == 0 {
		return nil
	}
	refs := make([]OwnedUnitRef, 0, len(ids))
	for id := range ids {
		key := o.live[id]
		refs = append(refs, OwnedUnitRef{
			Class:  key.class,
			Label:  o.labels[key],
			UnitID: id,
		})
	}
	sort.Slice(refs, func(i, j int) bool {
		if refs[i].Class != refs[j].Class {
			return refs[i].Class < refs[j].Class
		}
		return refs[i].UnitID < refs[j].UnitID
	})
	return refs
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
