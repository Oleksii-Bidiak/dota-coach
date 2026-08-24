package parse

import (
	"encoding/json"
	"fmt"
	"sort"
	"strconv"
	"strings"
)

// Phase 1.1 Tier B — POSSESSION and READINESS, read off the entity stream.
//
// The two hero handle arrays resolved to the entities they point at, and those
// entities' OWN state read at the moment of resolution. Nothing here is
// combat-log derived and nothing here is named: the class goes out as the wire
// spells it (ADR-0015 / SPEC-0035 ban a hand-written class-to-key table, and
// `items.go:24-33` already rejects the entity-value route for item naming).
//
// **The two slot arities are GREPPED, never recalled** (CLAUDE.md § Generated
// facts are not written facts). Re-derived 2026-08-22 against
// `docs/generated/replay-schema.json`:
//
//	grep -o 'm_hItems\.[0-9]*'       … | sort -u | wc -l  ->  25
//	grep -o 'm_vecAbilities\.[0-9]*' … | sort -u | wc -l  ->  26
//	grep -c 'm_hAbilities'           …                    ->   0
//
// and a per-CLASS recount, which the union hides and which matters more than
// the union: `m_hItems` reaches `0024` on **all ten** hero classes of the probe
// replay — a fixed arity — while `m_vecAbilities` reaches only `0023` on seven
// of them, `0024` on Centaur and `0025` on Hoodwink and Techies. So 26 is an
// observed MAXIMUM over ten heroes in ONE replay, not a fixed arity, and a hero
// absent from that replay could carry more. `readSlotHandles` therefore walks
// to the constant AND records the highest slot it actually saw
// (`Result.PossessionJoin.HighestAbilitySlotSeen`), so an arity that grows past
// the constant becomes VISIBLE rather than silently truncated. A bound short of
// the dump's own arity is not a compile error; it is data loss with a clean
// exit code.
const (
	// m_hItems.0000 … m_hItems.0024
	heroItemSlots = 25
	// m_vecAbilities.0000 … m_vecAbilities.0025
	heroAbilitySlots = 26
	// Source 2 splits an entity handle at the same 14 bits `handleIndexMask`
	// already masks: the low bits are the entity INDEX, everything above is the
	// SERIAL. `positions.go` has only ever used the low half; this constant is
	// the high half, and `possession_test.go` pins the two against each other
	// (`handleIndexMask == 1<<handleSerialShift - 1`) so they cannot drift into
	// disagreeing about where the boundary is.
	handleSerialShift = 14
)

const (
	slotKindItem    = "item"
	slotKindAbility = "ability"
)

// optFloat is a float64 that knows whether the wire said anything at all.
//
// It exists because of Plan 03's §A2b finding, which is the single easiest
// thing to get wrong in this stream: **`m_flCooldownLength` publishes a literal
// `0` often, and a `0` length must NEVER be read as «this thing has no
// cooldown».** 98.5% of that plan's ceiling misses sat against a wire-`0`
// length. So «the wire said 0» and «the wire said nothing» are different
// answers here in the strongest possible sense — one of them is a READING about
// an item that does have a cooldown — and a plain `float64` cannot tell them
// apart at all.
//
// Marshalling absence as JSON `null` rather than omitting the key is the same
// choice `ResourceSample` makes by refusing `omitempty`, and for the same
// reason: an omitted key arrives on the TypeScript side as «never on the wire»,
// which is a different statement about a corpus nobody can re-parse once the
// replay expires (ADR-0013).
type optFloat struct {
	Value float64
	OK    bool
}

func (o optFloat) MarshalJSON() ([]byte, error) {
	if !o.OK {
		return []byte("null"), nil
	}
	return json.Marshal(o.Value)
}

// optInt is optFloat's integer sibling, on identical terms.
type optInt struct {
	Value int64
	OK    bool
}

func (o optInt) MarshalJSON() ([]byte, error) {
	if !o.OK {
		return []byte("null"), nil
	}
	return json.Marshal(o.Value)
}

// optBool is optFloat's boolean sibling. `false` is a reading; absence is not.
type optBool struct {
	Value bool
	OK    bool
}

func (o optBool) MarshalJSON() ([]byte, error) {
	if !o.OK {
		return []byte("null"), nil
	}
	return json.Marshal(o.Value)
}

// descriptorKey packages the STATIC fields of one occupied slot into a single
// comparable value, so `possessionTable.byDescriptor` can dedupe by VALUE
// rather than by a separately-maintained identity. Every field here is also a
// SlotDescriptor field, and the two are kept in lockstep by construction —
// `internDescriptor` builds one from the other and nothing else writes either.
//
// A `null` static value and a zero static value produce DIFFERENT keys —
// `optInt`/`optFloat` compare on both `OK` and `Value`, so absence and a wire
// `0` never collapse into one descriptor. SPEC-0085 (01.3-06).
type descriptorKey struct {
	heroID         int32
	kind           string
	slot           int
	class          string
	level          optInt
	manaCost       optInt
	cooldownLength optFloat
	playerOwnerID  optInt
}

// SlotDescriptor is the STATIC half of one occupied slot of a hero's two
// handle arrays — the fields that do not change for a given occupant within
// one match. SPEC-0085 (01.3-06): minted once per DISTINCT tuple (heroId,
// kind, slot, className, level, manaCost, cooldownLength, playerOwnerId) per
// hero, and a descriptor is NEVER MUTATED once written. Where a field this
// tuple claims is static actually CHANGES mid-match — an ability levelling
// up, an item swapped between slots, a purchase into an empty slot — the
// change mints a NEW descriptor with a NEW `Ref`, and every sample written
// afterward points at the new one; nothing edits the old one in place.
//
// `className` is the wire's spelling and nothing else. Turning it into a Valve
// item key by hand is banned; what that correspondence is WORTH is a
// measurement taken at the read edge against the combat log's own purchase and
// use keys, and it is reported as a rate with the unresolved classes named.
type SlotDescriptor struct {
	/** Assigned in mint order, unique within one match's parse. What a SlotDelta.Ref points at. */
	Ref int `json:"ref"`
	/** The hero this descriptor belongs to — part of the mint tuple, so two heroes holding the same item class in the same slot get DIFFERENT descriptors. */
	HeroID int32 `json:"heroId"`
	/** "item" or "ability" — which of the two arrays this slot came from. */
	Kind string `json:"kind"`
	/** The array index: 0…24 for items, 0…25 for abilities. */
	Slot int `json:"slot"`
	/** The entity's class, VERBATIM. Never a resolved item name. */
	ClassName string `json:"className"`
	/** `m_iLevel` as the wire states it. */
	Level optInt `json:"level"`
	/** `m_iManaCost` as the wire states it — the entity's own, not the datafeed's. */
	ManaCost optInt `json:"manaCost"`
	/** `m_flCooldownLength`. A wire `0` is a READING, never «no cooldown». */
	CooldownLength optFloat `json:"cooldownLength"`
	/**
	 * `m_iPlayerOwnerID` — present on ITEM entities and on no ability entity at
	 * all (measured exhaustively: 174/178 item classes, 0/170 ability classes).
	 * It is the item leg's SECOND, independent owner derivation, which is what
	 * makes that join provable rather than assumed.
	 */
	PlayerOwnerID optInt `json:"playerOwnerId"`
}

// SlotDelta is the VOLATILE half of one occupied slot — the per-tick values
// that DO change while the slot's static identity (SlotDescriptor) stays put.
// SPEC-0085 (01.3-06): `Ref` points at the descriptor written EARLIER in the
// same parse; a sample carrying a ref with no matching descriptor is
// corruption, never an absent reading.
//
// Every state field is an `opt*`, so a reader cannot collapse «absent» into
// «zero» by accident — see optFloat's comment for the wire-`0` cooldown length
// that makes this load-bearing rather than tidy.
type SlotDelta struct {
	/** The SlotDescriptor this tick's volatile values belong to. */
	Ref int `json:"ref"`
	/** `m_fCooldown`. VERIFIED as seconds REMAINING (SPEC-0080 §A4, 96.6%). */
	Cooldown optFloat `json:"cooldown"`
	/** `m_bFrozenCooldown`. */
	FrozenCooldown optBool `json:"frozenCooldown"`
	/** `m_bInIndefiniteCooldown`. */
	IndefiniteCooldown optBool `json:"indefiniteCooldown"`
}

// ItemStateSample is one ALIVE hero-second of POSSESSION state — what a hero
// HAD, beside the `ResourceSample` that says what they had LEFT and the
// `Sample` that says where they stood.
//
// Emitted from the SAME `maybeEmit` flush loop and inside the same guard, so
// corpse rejection is free by construction and no consumer re-derives a
// staleness rule. A hero whose slot arrays the wire never showed emits NO ROW
// rather than an empty one — absent means omitted, never invented — while a
// hero who genuinely holds nothing emits a row with an EMPTY `slots` array,
// which is a true statement and a different one.
type ItemStateSample struct {
	/** Match clock, 0:00 = the horn — the same integer second `Sample` carries. */
	TimeSeconds int `json:"timeSeconds"`
	/** The hero this second belongs to. Never 0: the emit gate skips unresolved slots. */
	HeroID int32 `json:"heroId"`
	/**
	 * Every OCCUPIED slot, items first then abilities, each in array order —
	 * the VOLATILE half only, since SPEC-0085 (01.3-06). See SlotDescriptor
	 * for the static half each entry's `Ref` points at.
	 */
	Slots []SlotDelta `json:"slots"`
}

// slotEntity is what one item or ability entity last said about ITSELF.
//
// Value-and-presence pairs rather than pointers: this is written on every
// update of every item and ability entity in the match — 394,674 of them on the
// probe replay — and a pointer per field there is 2.7 million allocations for
// nothing. The pointers, or rather the `opt*` wrappers, are built once per
// EMITTED slot instead.
type slotEntity struct {
	// `ownership.go`'s shared `identity()` — the `(index << 32) | serial`
	// pairing — and NOT a private copy of the same arithmetic. Its comment
	// already names the failure this defends against.
	identity int64
	kind     string
	class    string

	cooldown, cooldownLength optFloat
	level, manaCost          optInt
	frozen, indefinite       optBool
	playerOwnerID            optInt
}

// PossessionJoin is what the parse learned about whether the handle resolution
// it just performed is TRUE — reported rather than assumed, because a join with
// one derivation is a hypothesis and this repo has twice read a field as the
// thing its name suggested and been wrong.
//
// Three checks, and they are deliberately of two different KINDS:
//
//   - **the serial check** covers BOTH legs. A Source 2 handle carries the
//     entity's serial in the bits above `handleIndexMask`; the resolution uses
//     only the index. Comparing the handle's serial against the resolved
//     entity's own `GetSerial()` — a quantity manta reads off the wire and that
//     was NOT used to find the entity — is therefore an independent falsifier,
//     and the only one available to abilities at all.
//   - **the owner check** covers the item leg only, and is the one the plan
//     designed: the hero the handle came FROM versus that item entity's own
//     `m_iPlayerOwnerID`. The slot→owner encoding is MEASURED rather than
//     assumed (this build's hero entities carry `m_iPlayerID` = twice the slot,
//     which is exactly the sort of thing an assumed mapping gets wrong), so the
//     agreement is scored against each slot's own modal value and the measured
//     mapping is reported alongside it.
//   - **the infix check** covers the ability leg only. Ability classes spell
//     their hero: `CDOTA_Ability_Pudge_Dismember` against
//     `CDOTA_Unit_Hero_Pudge`. Both strings are read off the two entities
//     themselves and share no arithmetic with the handle, so a wrong decode
//     surfaces as a mismatch. It is NOT a complete falsifier: 106 of the 170
//     ability classes in the dump carry no hero infix at all (neutral-creep and
//     courier abilities, talents, `Generic_Hidden`), so a resolution onto one of
//     those can only be REPORTED, never judged — which is why those classes are
//     named rather than averaged away.
type PossessionJoin struct {
	/**
	 * Slot RESOLUTIONS that found an entity — one per occupied slot per emitted
	 * hero-second, not one per distinct item. The denominator is deliberately
	 * the work actually done rather than a de-duplicated inventory: what is
	 * being audited is the resolution STEP, and a step that succeeds 25,000
	 * times and fails once has a rate that says so.
	 */
	Resolved int `json:"resolved"`
	/** Resolutions whose index named no item or ability entity this parse had state for. */
	Unresolved int `json:"unresolved"`
	/** Those failures split by which array they came from, and by slot: `item:9=1234`. */
	UnresolvedBySlot []string `json:"unresolvedBySlot,omitempty"`
	/** Of those, the ones whose index held an entity of the OTHER kind. */
	KindMismatch int `json:"kindMismatch"`
	/** Those classes, named. */
	KindMismatchClasses []string `json:"kindMismatchClasses,omitempty"`
	/** Resolutions whose handle serial matched the resolved entity's own. */
	SerialAgree int `json:"serialAgree"`
	/** Resolutions whose handle serial did NOT. */
	SerialDisagree int `json:"serialDisagree"`
	/** Classes involved in a serial disagreement, named rather than counted. */
	SerialDisagreeClasses []string `json:"serialDisagreeClasses,omitempty"`
	/** Item resolutions whose `m_iPlayerOwnerID` matched that slot's modal value. */
	ItemOwnerAgree int `json:"itemOwnerAgree"`
	/** Item resolutions whose `m_iPlayerOwnerID` did not. */
	ItemOwnerDisagree int `json:"itemOwnerDisagree"`
	/** Item resolutions carrying no `m_iPlayerOwnerID` at all — no second derivation to check. */
	ItemOwnerAbsent int `json:"itemOwnerAbsent"`
	/** The MEASURED hero-slot -> m_iPlayerOwnerID mapping, `slot=owner` per entry. */
	ItemOwnerMapping []string `json:"itemOwnerMapping,omitempty"`
	/** True when every slot's modal owner id is distinct — the mapping is a bijection. */
	ItemOwnerBijective bool `json:"itemOwnerBijective"`
	/** Ability resolutions whose class carries THIS hero's infix. */
	AbilityInfixAgree int `json:"abilityInfixAgree"`
	/** Ability resolutions whose class carries ANOTHER of this match's hero infixes. */
	AbilityInfixMismatch int `json:"abilityInfixMismatch"`
	/** Classes involved in an infix mismatch, named. */
	AbilityInfixMismatchClasses []string `json:"abilityInfixMismatchClasses,omitempty"`
	/** Ability resolutions whose class carries no hero infix — unjudgeable by this route. */
	AbilityInfixUnnamed int `json:"abilityInfixUnnamed"`
	/** Those classes, named rather than averaged away. */
	AbilityInfixUnnamedClasses []string `json:"abilityInfixUnnamedClasses,omitempty"`
	/**
	 * The highest `m_vecAbilities` slot any hero actually filled. The constant
	 * is 26 because the dump's union says 26; this is what makes an arity that
	 * GROWS past it visible instead of silently truncated.
	 */
	HighestAbilitySlotSeen int `json:"highestAbilitySlotSeen"`
	/** The same for `m_hItems`, on identical terms. */
	HighestItemSlotSeen int `json:"highestItemSlotSeen"`
}

// possessionTable holds the CURRENT occupant of every item and ability entity
// index, plus the join audit above.
//
// **Keyed by index and never snapshotted**, which is the whole of prohibition
// «MUST NOT cache an index-to-class table once at parser start». Source 2
// recycles an index the moment its entity is destroyed — the ordinary life of
// an item sold, disassembled or consumed — so an entry is OVERWRITTEN by
// whatever occupies that index next, and every entry carries the serial it was
// written with. Resolution happens at the moment of read and is CHECKED against
// the handle's own serial; `ownership.go`'s `identity()` names the same failure
// this defends against («a ward recast twenty times through one match can reuse
// one index»), and this file uses that helper for the identity it reports.
type possessionTable struct {
	byIndex map[int32]slotEntity

	resolved, unresolved        int
	serialAgree, serialDisagree int
	serialDisagreeClasses       map[string]bool
	kindMismatch                int
	kindMismatchClasses         map[string]bool
	// "item:9" / "ability:24" -> how often that slot pointed at nothing this
	// parse had state for. Bounded at 51 keys by construction.
	unresolvedBySlot map[string]int

	// hero slot -> m_iPlayerOwnerID -> observations. Small by construction: ten
	// slots against a handful of distinct owner ids.
	ownerBySlot     map[int]map[int64]int
	itemOwnerAbsent int

	abilityInfixAgree, abilityInfixMismatch, abilityInfixUnnamed int
	abilityInfixMismatchClasses                                  map[string]bool
	abilityInfixUnnamedClasses                                   map[string]bool

	highestItemSlot, highestAbilitySlot int

	// SPEC-0085 (01.3-06). The static-descriptor half of the re-encoding:
	// every distinct tuple ever minted, keyed so a repeat resolves to the SAME
	// ref, plus the descriptors minted since the last drain. Never evicted —
	// small by construction, since a match holds at most a few hundred
	// distinct (hero, slot, class, level, manaCost, cooldownLength, owner)
	// tuples across its whole span, against tens of thousands of ticks.
	byDescriptor       map[descriptorKey]int
	pendingDescriptors []SlotDescriptor
}

func newPossessionTable() *possessionTable {
	return &possessionTable{
		byIndex:                     map[int32]slotEntity{},
		serialDisagreeClasses:       map[string]bool{},
		unresolvedBySlot:            map[string]int{},
		kindMismatchClasses:         map[string]bool{},
		ownerBySlot:                 map[int]map[int64]int{},
		abilityInfixMismatchClasses: map[string]bool{},
		abilityInfixUnnamedClasses:  map[string]bool{},
		highestItemSlot:             -1,
		highestAbilitySlot:          -1,
		byDescriptor:                map[descriptorKey]int{},
	}
}

// observe records one item or ability entity update, and ignores everything
// else. It is reached from `onEntity`'s new third case, so the prefix test here
// is the same one that routed it — kept anyway, because this method is also
// driven directly by its tests and a table that trusted its caller for its own
// invariant would be one rename away from holding heroes.
func (t *possessionTable) observe(e entity) {
	class := e.GetClassName()
	kind := slotKindOf(class)
	if kind == "" {
		return
	}
	t.byIndex[e.GetIndex()] = slotEntity{
		identity:       identity(e),
		kind:           kind,
		class:          class,
		cooldown:       optFloatOf(e, "m_fCooldown"),
		cooldownLength: optFloatOf(e, "m_flCooldownLength"),
		level:          optIntOf(e, "m_iLevel"),
		manaCost:       optIntOf(e, "m_iManaCost"),
		frozen:         optBoolOf(e, "m_bFrozenCooldown"),
		indefinite:     optBoolOf(e, "m_bInIndefiniteCooldown"),
		playerOwnerID:  optIntOf(e, "m_iPlayerOwnerID"),
	}
}

// handleIdentity decodes a Source 2 handle into the SAME int64 `ownership.go`'s
// `identity()` builds from an entity — index in the high word, serial in the
// low one — so the two can be compared directly.
//
// This is the whole falsifier for the ability leg, and it is worth being exact
// about why it is one. Resolution uses ONLY the index (`handle &
// handleIndexMask`). The serial in the bits above it is never consulted to find
// anything; manta reads the entity's own serial off the wire as a separate
// 17-bit field. So comparing the two is a check whose two sides share no
// arithmetic — which is precisely what SPEC-0055's control did NOT have, when it
// reproduced its own run to 100.0% and measured nothing.
//
// A DISAGREEMENT here is a real falsification: it says the index named an
// entity that is not the one the hero's slot pointed at, which is exactly the
// index-reuse misattribution `identity()` exists to catch.
func handleIdentity(handle uint32) int64 {
	return int64(handle&handleIndexMask)<<32 | int64(handle>>handleSerialShift)
}

// slotKindOf names which array a class can legally occupy, and returns "" for
// everything else. The two prefixes are the same ones `cooldowns.go` filters
// on and the same shape `CDOTA_Unit_Hero_` and `CDOTA_Data` already use in
// `onEntity`.
func slotKindOf(class string) string {
	switch {
	case strings.HasPrefix(class, "CDOTA_Item_"):
		return slotKindItem
	case strings.HasPrefix(class, "CDOTA_Ability_"):
		return slotKindAbility
	default:
		return ""
	}
}

// resolve turns one hero's two cached handle arrays into the occupied slots
// they point at, auditing each resolution as it goes.
//
// `heroID` is the SPEC-0085 (01.3-06) mint-tuple input — the identity a
// descriptor is minted per, and the field every emitted SlotDescriptor
// carries. `heroSlot` and `heroClass` remain the two independent cross-check
// inputs `resolveArray` always had: the slot for the item leg's owner
// comparison, the class for the ability leg's infix comparison. Neither
// participates in finding the entity, and neither participates in minting.
func (t *possessionTable) resolve(
	heroID int32,
	heroSlot int,
	heroClass string,
	heroInfixes [playerSlots]string,
	items [heroItemSlots]uint32,
	abilities [heroAbilitySlots]uint32,
) []SlotDelta {
	slots := make([]SlotDelta, 0, 12)
	slots = t.resolveArray(slots, slotKindItem, heroID, heroSlot, heroClass, heroInfixes, items[:])
	slots = t.resolveArray(slots, slotKindAbility, heroID, heroSlot, heroClass, heroInfixes, abilities[:])
	return slots
}

func (t *possessionTable) resolveArray(
	slots []SlotDelta,
	kind string,
	heroID int32,
	heroSlot int,
	heroClass string,
	heroInfixes [playerSlots]string,
	handles []uint32,
) []SlotDelta {
	for slot, handle := range handles {
		if handle == invalidHandle {
			continue
		}
		if kind == slotKindItem {
			if slot > t.highestItemSlot {
				t.highestItemSlot = slot
			}
		} else if slot > t.highestAbilitySlot {
			t.highestAbilitySlot = slot
		}
		index := int32(handle & handleIndexMask)
		occupant, known := t.byIndex[index]
		if known && occupant.kind != kind {
			// The index holds an entity of the OTHER array's kind. Counted and
			// NAMED apart from «nothing there», because the two are different
			// findings: one says this parse never saw the entity, the other says
			// the slot points at something whose kind contradicts the array it
			// came from — which is what a wrong decode looks like.
			t.unresolved++
			t.unresolvedBySlot[kind+":"+strconv.Itoa(slot)]++
			t.kindMismatch++
			t.kindMismatchClasses[occupant.class] = true
			continue
		}
		if !known {
			// Either nothing has ever updated at that index, or what lives
			// there is the other kind — both are the same statement: this parse
			// has no state for that slot, and inventing one would be worse than
			// the gap.
			t.unresolved++
			t.unresolvedBySlot[kind+":"+strconv.Itoa(slot)]++
			continue
		}
		t.resolved++
		if handleIdentity(handle) == occupant.identity {
			t.serialAgree++
		} else {
			t.serialDisagree++
			t.serialDisagreeClasses[occupant.class] = true
		}
		if kind == slotKindItem {
			t.auditItemOwner(heroSlot, occupant)
		} else {
			t.auditAbilityInfix(heroClass, heroInfixes, occupant)
		}
		ref := t.internDescriptor(descriptorKey{
			heroID:         heroID,
			kind:           occupant.kind,
			slot:           slot,
			class:          occupant.class,
			level:          occupant.level,
			manaCost:       occupant.manaCost,
			cooldownLength: occupant.cooldownLength,
			playerOwnerID:  occupant.playerOwnerID,
		})
		slots = append(slots, SlotDelta{
			Ref:                ref,
			Cooldown:           occupant.cooldown,
			FrozenCooldown:     occupant.frozen,
			IndefiniteCooldown: occupant.indefinite,
		})
	}
	return slots
}

// internDescriptor returns the ref for the given static tuple, minting a NEW
// descriptor — and queuing it in `pendingDescriptors` for the caller to drain
// — on first sight. SPEC-0085 (01.3-06): a descriptor is never mutated once
// written. If the tuple's own VALUES differ from what is already stored under
// a key, the KEY itself differs (every static field participates in it), so a
// "mutation" is always a brand-new key and never an edit to an old value.
func (t *possessionTable) internDescriptor(key descriptorKey) int {
	if ref, known := t.byDescriptor[key]; known {
		return ref
	}
	ref := len(t.byDescriptor)
	t.byDescriptor[key] = ref
	t.pendingDescriptors = append(t.pendingDescriptors, SlotDescriptor{
		Ref:            ref,
		HeroID:         key.heroID,
		Kind:           key.kind,
		Slot:           key.slot,
		ClassName:      key.class,
		Level:          key.level,
		ManaCost:       key.manaCost,
		CooldownLength: key.cooldownLength,
		PlayerOwnerID:  key.playerOwnerID,
	})
	return ref
}

// takePendingDescriptors returns every SlotDescriptor minted since the last
// call and clears the pending slice. SPEC-0085 (01.3-06): the emitter drains
// this BEFORE the sample that references it, so a truncated run never leaves
// a sample whose ref resolves to nothing.
func (t *possessionTable) takePendingDescriptors() []SlotDescriptor {
	if len(t.pendingDescriptors) == 0 {
		return nil
	}
	pending := t.pendingDescriptors
	t.pendingDescriptors = nil
	return pending
}

// auditItemOwner records one (hero slot, m_iPlayerOwnerID) observation. The
// VERDICT is taken in `join()`, once, against each slot's own modal value —
// because what encoding this build uses for an owner id is exactly the sort of
// thing that must be measured rather than written down.
func (t *possessionTable) auditItemOwner(heroSlot int, occupant slotEntity) {
	if !occupant.playerOwnerID.OK {
		t.itemOwnerAbsent++
		return
	}
	seen, known := t.ownerBySlot[heroSlot]
	if !known {
		seen = map[int64]int{}
		t.ownerBySlot[heroSlot] = seen
	}
	seen[occupant.playerOwnerID.Value]++
}

// auditAbilityInfix compares the resolved ability's class against the class of
// the hero whose slot pointed at it, and against the other nine heroes of this
// match. A match with another hero is a FALSIFICATION; no match with any of the
// ten is unjudgeable and gets named.
func (t *possessionTable) auditAbilityInfix(
	heroClass string,
	heroInfixes [playerSlots]string,
	occupant slotEntity,
) {
	rest := strings.TrimPrefix(occupant.class, "CDOTA_Ability_")
	if own := heroInfix(heroClass); own != "" && infixNames(rest, own) {
		t.abilityInfixAgree++
		return
	}
	for _, infix := range heroInfixes {
		if infix != "" && infixNames(rest, infix) {
			t.abilityInfixMismatch++
			t.abilityInfixMismatchClasses[occupant.class] = true
			return
		}
	}
	t.abilityInfixUnnamed++
	t.abilityInfixUnnamedClasses[occupant.class] = true
}

// heroInfix is the hero's own name as the WIRE spells it — the class with its
// prefix removed, and nothing typed by hand. Empty for a class this parse never
// saw.
func heroInfix(heroClass string) string {
	if !strings.HasPrefix(heroClass, "CDOTA_Unit_Hero_") {
		return ""
	}
	return strings.TrimPrefix(heroClass, "CDOTA_Unit_Hero_")
}

// infixNames answers whether an ability's class tail belongs to that hero.
//
// The trailing-underscore form is not pedantry: `CentaurKhan_WarStomp` is a
// NEUTRAL creep's ability and it starts with `Centaur`, so a bare prefix test
// would credit it to Centaur Warrunner and quietly turn a contamination into an
// agreement.
func infixNames(rest, infix string) bool {
	return rest == infix || strings.HasPrefix(rest, infix+"_")
}

// join freezes the audit into the shape `Result` carries. Deterministic order
// throughout — this reaches stderr and a SUMMARY, and two parses of one replay
// must say the same thing.
func (t *possessionTable) join() PossessionJoin {
	j := PossessionJoin{
		Resolved:                    t.resolved,
		Unresolved:                  t.unresolved,
		SerialAgree:                 t.serialAgree,
		SerialDisagree:              t.serialDisagree,
		SerialDisagreeClasses:       sortedSet(t.serialDisagreeClasses),
		UnresolvedBySlot:            sortedCounts(t.unresolvedBySlot),
		KindMismatch:                t.kindMismatch,
		KindMismatchClasses:         sortedSet(t.kindMismatchClasses),
		ItemOwnerAbsent:             t.itemOwnerAbsent,
		AbilityInfixAgree:           t.abilityInfixAgree,
		AbilityInfixMismatch:        t.abilityInfixMismatch,
		AbilityInfixMismatchClasses: sortedSet(t.abilityInfixMismatchClasses),
		AbilityInfixUnnamed:         t.abilityInfixUnnamed,
		AbilityInfixUnnamedClasses:  sortedSet(t.abilityInfixUnnamedClasses),
		HighestItemSlotSeen:         t.highestItemSlot,
		HighestAbilitySlotSeen:      t.highestAbilitySlot,
	}
	modal := map[int]int64{}
	for _, slot := range sortedIntKeys(t.ownerBySlot) {
		best, bestCount := int64(0), -1
		for _, owner := range sortedInt64Keys(t.ownerBySlot[slot]) {
			if count := t.ownerBySlot[slot][owner]; count > bestCount {
				best, bestCount = owner, count
			}
		}
		modal[slot] = best
		for _, owner := range sortedInt64Keys(t.ownerBySlot[slot]) {
			if owner == best {
				j.ItemOwnerAgree += t.ownerBySlot[slot][owner]
				continue
			}
			j.ItemOwnerDisagree += t.ownerBySlot[slot][owner]
		}
		j.ItemOwnerMapping = append(j.ItemOwnerMapping,
			strconv.Itoa(slot)+"="+strconv.FormatInt(best, 10))
	}
	// A mapping is only a second DERIVATION if it is one-to-one: ten slots all
	// modal on the same owner id would agree with themselves perfectly and
	// prove nothing at all.
	distinct := map[int64]bool{}
	for _, owner := range modal {
		distinct[owner] = true
	}
	j.ItemOwnerBijective = len(distinct) == len(modal) && len(modal) > 0
	return j
}

// DescribePossessionJoin is the one-line stderr form, on the same terms as the
// unresolved-buyer lines beside it: rates with their counts, and the classes
// behind any disagreement NAMED rather than averaged away.
func DescribePossessionJoin(j PossessionJoin) string {
	var b strings.Builder
	fmt.Fprintf(&b, "possession join: %d resolved, %d unresolved", j.Resolved, j.Unresolved)
	fmt.Fprintf(&b, "; serial %s", rate(j.SerialAgree, j.SerialAgree+j.SerialDisagree))
	fmt.Fprintf(&b, "; item owner %s (absent %d, bijective %t, mapping %s)",
		rate(j.ItemOwnerAgree, j.ItemOwnerAgree+j.ItemOwnerDisagree),
		j.ItemOwnerAbsent, j.ItemOwnerBijective, strings.Join(j.ItemOwnerMapping, ","))
	fmt.Fprintf(&b, "; ability infix %s, %d unnamed across %d class(es): %s",
		rate(j.AbilityInfixAgree, j.AbilityInfixAgree+j.AbilityInfixMismatch),
		j.AbilityInfixUnnamed, len(j.AbilityInfixUnnamedClasses),
		strings.Join(j.AbilityInfixUnnamedClasses, " "))
	fmt.Fprintf(&b, "; kind mismatch %d across %d class(es): %s",
		j.KindMismatch, len(j.KindMismatchClasses),
		strings.Join(j.KindMismatchClasses, " "))
	if len(j.UnresolvedBySlot) > 0 {
		fmt.Fprintf(&b, "; unresolved by slot %s", strings.Join(j.UnresolvedBySlot, ","))
	}
	fmt.Fprintf(&b, "; highest slot seen item %d ability %d",
		j.HighestItemSlotSeen, j.HighestAbilitySlotSeen)
	if len(j.SerialDisagreeClasses) > 0 {
		fmt.Fprintf(&b, "; serial disagreed on %s", strings.Join(j.SerialDisagreeClasses, " "))
	}
	if len(j.AbilityInfixMismatchClasses) > 0 {
		fmt.Fprintf(&b, "; infix mismatched on %s",
			strings.Join(j.AbilityInfixMismatchClasses, " "))
	}
	return b.String()
}

// rate prints a share WITH both counts, never a bare percentage: a rate whose
// denominator is invisible is how a 2-of-2 gets read as a corpus verdict.
func rate(agree, total int) string {
	if total == 0 {
		return "n/a (0 checked)"
	}
	return fmt.Sprintf("%.1f%% (%d/%d)", 100*float64(agree)/float64(total), agree, total)
}

func optFloatOf(e entity, name string) optFloat {
	value, ok := getFloat(e, name)
	return optFloat{Value: value, OK: ok}
}

func optIntOf(e entity, name string) optInt {
	value, ok := getInt(e, name)
	return optInt{Value: value, OK: ok}
}

func optBoolOf(e entity, name string) optBool {
	value, ok := getBool(e, name)
	return optBool{Value: value, OK: ok}
}

func sortedSet(set map[string]bool) []string {
	if len(set) == 0 {
		return nil
	}
	values := make([]string, 0, len(set))
	for value := range set {
		values = append(values, value)
	}
	sort.Strings(values)
	return values
}

func sortedIntKeys(m map[int]map[int64]int) []int {
	keys := make([]int, 0, len(m))
	for key := range m {
		keys = append(keys, key)
	}
	sort.Ints(keys)
	return keys
}

func sortedInt64Keys(m map[int64]int) []int64 {
	keys := make([]int64, 0, len(m))
	for key := range m {
		keys = append(keys, key)
	}
	sort.Slice(keys, func(i, j int) bool { return keys[i] < keys[j] })
	return keys
}

// sortedCounts prints a counted set as deterministic `key=count` entries. The
// counts are the point: «slot 9 failed once» and «slot 9 failed 40,000 times»
// are different findings, and a bare list of keys says neither.
func sortedCounts(counts map[string]int) []string {
	if len(counts) == 0 {
		return nil
	}
	keys := make([]string, 0, len(counts))
	for key := range counts {
		keys = append(keys, key)
	}
	sort.Strings(keys)
	entries := make([]string, 0, len(keys))
	for _, key := range keys {
		entries = append(entries, key+"="+strconv.Itoa(counts[key]))
	}
	return entries
}
