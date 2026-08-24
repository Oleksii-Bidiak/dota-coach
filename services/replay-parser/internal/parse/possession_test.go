package parse

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/dotabuff/manta"
)

// Phase 1.1 Tier B's unit proof. Every case here is driven through the `entity`
// seam rather than a replay, for the reason `entity.go` states: a proof that
// needs a `.dem` expires inside 57 days (ADR-0013), and a proof that is
// committed data does not.
//
// The `go` CI job is the gate for these; nothing in this repo claims a local
// `go test ./...` run as evidence, because `internal/grid` cannot exec its test
// binary on the operator's machine (OS Application Control, pre-existing and
// unrelated).

// The two hero entity indices the fixtures use, chosen to be far apart so a
// mask that dropped high bits would still tell them apart.
const (
	possessionHeroEntity  = 1355
	possessionItemIndex   = 2080
	possessionAbilIndex   = 315
	possessionItemSerial  = 124
	possessionAbilSerial  = 335
	possessionSecondHero  = 1393
	possessionOtherSerial = 900

	// SPEC-0085 (01.3-06). The mint tuple's `heroId` needs a real Dota hero
	// id, not a player slot — `possessionHeroEntity` above is an ENTITY
	// index and cannot serve. Real ids (Pudge, Spectre) rather than
	// arbitrary integers, so a test failure reads as a hero rather than a
	// magic number.
	possessionHeroID        = 14  // Pudge
	possessionSpectreHeroID = 126 // Spectre
)

// handleFor builds a Source 2 handle out of an index and a serial the same way
// the wire does, so the tests never hardcode a magic number whose meaning is
// invisible.
func handleFor(index, serial int32) uint32 {
	return uint32(index) | uint32(serial)<<handleSerialShift
}

func itemEntity(index, serial int32, class string, props map[string]any) fakeEntity {
	return fakeEntity{class: class, index: index, serial: serial, props: props}
}

// The mask and the shift are the SAME boundary read from two sides, and this is
// the only thing that stops them drifting apart.
//
// `handleIndexMask` has been in `positions.go` since SPEC-0033 with no
// measurement behind it — `verifyHandleDecoding` exists precisely because of
// that — and `handleSerialShift` is new. If a future build moved the boundary
// and only one of the two were updated, resolution would keep working
// (`handleIndexMask` alone finds the entity) while the serial check would
// silently start disagreeing with everything, turning this plan's only
// falsifier into noise nobody could read.
func TestTheHandleMaskAndTheSerialShiftDescribeOneBoundary(t *testing.T) {
	if want := uint32(1)<<handleSerialShift - 1; uint32(handleIndexMask) != want {
		t.Fatalf("handleIndexMask = %#x, but a %d-bit index is %#x",
			handleIndexMask, handleSerialShift, want)
	}
	// And the round trip, which is what the resolution actually performs.
	handle := handleFor(possessionItemIndex, possessionItemSerial)
	if got := int32(handle & handleIndexMask); got != possessionItemIndex {
		t.Errorf("index decoded to %d, want %d", got, possessionItemIndex)
	}
	if got := int32(handle >> handleSerialShift); got != possessionItemSerial {
		t.Errorf("serial decoded to %d, want %d", got, possessionItemSerial)
	}
	// `invalidHandle` must NOT decode to a plausible entity: it is what an empty
	// slot reads, and a decode that turned it into index 16383 with a real
	// serial would have every hero holding a phantom item.
	if invalidHandle&handleIndexMask != handleIndexMask {
		t.Error("invalidHandle no longer masks to the all-ones index")
	}
}

// An empty slot is `invalidHandle`, and it must produce NO SlotState at all —
// not a slot with an empty class, not a resolution attempt, not an entry in the
// unresolved count. An empty inventory slot is not a failed resolution.
func TestAnEmptySlotIsSkippedRatherThanResolved(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{"m_fCooldown": float32(0)}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range items {
		items[i] = invalidHandle
	}
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	items[3] = handleFor(possessionItemIndex, possessionItemSerial)

	slots := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	descriptors := table.takePendingDescriptors()

	if len(slots) != 1 {
		t.Fatalf("resolved %d slots, want exactly the one occupied slot", len(slots))
	}
	if len(descriptors) != 1 {
		t.Fatalf("minted %d descriptors, want exactly 1 for the one occupied slot",
			len(descriptors))
	}
	if descriptors[0].Slot != 3 || descriptors[0].ClassName != "CDOTA_Item_BlackKingBar" {
		t.Errorf("descriptor %+v, want slot 3 holding the Black King Bar", descriptors[0])
	}
	if slots[0].Ref != descriptors[0].Ref {
		t.Errorf("delta ref %d does not point at the minted descriptor's ref %d",
			slots[0].Ref, descriptors[0].Ref)
	}
	join := table.join()
	if join.Unresolved != 0 {
		t.Errorf("unresolved = %d, want 0 — an EMPTY slot is not a failed resolution",
			join.Unresolved)
	}
	if join.HighestItemSlotSeen != 3 {
		t.Errorf("highest item slot seen = %d, want 3", join.HighestItemSlotSeen)
	}
}

// The reuse defense, and the reason this whole file exists.
//
// Source 2 recycles an entity index the moment its entity dies — an item sold,
// disassembled or consumed — so an index-keyed table that was snapshotted once
// would keep serving a destroyed item's cooldown under whatever occupies that
// index next. `ownership.go`'s `identity()` comment names the identical failure
// on wards. Here the second occupant must win, and the handle that still points
// at the FIRST one must be caught by the serial check rather than answered.
func TestADestroyedAndReplacedOccupantResolvesToTheNewEntity(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_TangoSingle", map[string]any{"m_fCooldown": float32(0)}))
	// Same INDEX, new SERIAL — the item was consumed and the index recycled.
	table.observe(itemEntity(possessionItemIndex, possessionOtherSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{"m_fCooldown": float32(42.5)}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionOtherSerial)

	slots := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	descriptors := table.takePendingDescriptors()
	if len(slots) != 1 || len(descriptors) != 1 || descriptors[0].ClassName != "CDOTA_Item_BlackKingBar" {
		t.Fatalf("resolved slots %+v descriptors %+v, want the NEW occupant of the recycled index",
			slots, descriptors)
	}
	if !slots[0].Cooldown.OK || slots[0].Cooldown.Value != 42.5 {
		t.Errorf("cooldown = %+v, want the new occupant's 42.5", slots[0].Cooldown)
	}
	if join := table.join(); join.SerialAgree != 1 || join.SerialDisagree != 0 {
		t.Errorf("serial audit = %d agree / %d disagree, want 1/0",
			join.SerialAgree, join.SerialDisagree)
	}

	// And the other half: a STALE handle — one still naming the consumed
	// item's serial — resolves to the new occupant by index (there is nothing
	// else at that index) and is FLAGGED by the serial check. That flag is the
	// falsifier; without it a stale handle would be indistinguishable from a
	// live one.
	stale := newPossessionTable()
	stale.observe(itemEntity(possessionItemIndex, possessionOtherSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{}))
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)
	stale.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	join := stale.join()
	if join.SerialDisagree != 1 {
		t.Errorf("serial disagreements = %d, want 1 — a stale handle must be caught",
			join.SerialDisagree)
	}
	if len(join.SerialDisagreeClasses) != 1 ||
		join.SerialDisagreeClasses[0] != "CDOTA_Item_BlackKingBar" {
		t.Errorf("disagreement classes = %v, want the class NAMED rather than counted",
			join.SerialDisagreeClasses)
	}
}

// Two entities alive at once at different indices must never be confused, and
// two entities sharing a SERIAL at different indices must not either — the
// identity is the pair, not either half.
func TestTwoEntitiesSharingASerialResolveSeparately(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{"m_fCooldown": float32(95)}))
	table.observe(itemEntity(possessionItemIndex+1, possessionItemSerial,
		"CDOTA_Item_BlinkDagger", map[string]any{"m_fCooldown": float32(15)}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)
	items[1] = handleFor(possessionItemIndex+1, possessionItemSerial)

	slots := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	descriptors := table.takePendingDescriptors()
	if len(slots) != 2 || len(descriptors) != 2 {
		t.Fatalf("resolved %d slots / %d descriptors, want 2/2", len(slots), len(descriptors))
	}
	if descriptors[0].ClassName != "CDOTA_Item_BlackKingBar" ||
		descriptors[1].ClassName != "CDOTA_Item_BlinkDagger" {
		t.Errorf("resolved %s and %s, want the BKB then the Blink",
			descriptors[0].ClassName, descriptors[1].ClassName)
	}
	if join := table.join(); join.SerialDisagree != 0 {
		t.Errorf("serial disagreements = %d, want 0", join.SerialDisagree)
	}
}

// An ability entity carries NO owner property at all — measured exhaustively
// against `docs/generated/replay-schema.json` on 2026-08-22: a search for any
// key matching `owner|caster|m_hHero|m_hUnit|m_iPlayerID|m_nPlayer|player`
// across all 170 `CDOTA_Ability_*` classes returns NOTHING.
//
// So the ability leg must resolve WITHOUT inventing an owner. `playerOwnerId`
// stays absent — JSON `null`, never `0` — because `0` is a real player slot and
// writing it here would credit every ability in every match to slot 0.
func TestAnAbilitySlotResolvesWithoutInventingAnOwner(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionAbilIndex, possessionAbilSerial,
		"CDOTA_Ability_Pudge_Dismember", map[string]any{
			"m_fCooldown":        float32(3.25),
			"m_flCooldownLength": float32(30),
			"m_iLevel":           int32(2),
		}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range items {
		items[i] = invalidHandle
	}
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	abilities[0] = handleFor(possessionAbilIndex, possessionAbilSerial)

	var infixes [playerSlots]string
	infixes[0] = "Pudge"
	slots := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge", infixes, items, abilities)
	descriptors := table.takePendingDescriptors()

	if len(slots) != 1 || len(descriptors) != 1 || descriptors[0].Kind != slotKindAbility {
		t.Fatalf("resolved slots %+v descriptors %+v, want one ability slot", slots, descriptors)
	}
	if descriptors[0].PlayerOwnerID.OK {
		t.Errorf("playerOwnerId = %+v, want ABSENT — no ability entity carries one",
			descriptors[0].PlayerOwnerID)
	}
	encoded, err := json.Marshal(descriptors[0])
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(encoded), `"playerOwnerId":null`) {
		t.Errorf("encoded as %s, want an explicit null rather than a dropped key "+
			"or a fabricated 0", encoded)
	}
	if join := table.join(); join.AbilityInfixAgree != 1 || join.AbilityInfixMismatch != 0 {
		t.Errorf("infix audit = %d agree / %d mismatch, want 1/0",
			join.AbilityInfixAgree, join.AbilityInfixMismatch)
	}
}

// The wire-`0` rule, and it is the single easiest thing in this stream to get
// wrong. Plan 03 §A2b measured that `m_flCooldownLength` publishes a literal
// `0` often and that 98.5% of its ceiling misses sat against one — so a `0`
// LENGTH is a reading about a real item, never the statement «this has no
// cooldown». Absence is a THIRD answer and must stay apart from both.
func TestAWireZeroCooldownLengthIsAReadingAndNotAnAbsence(t *testing.T) {
	table := newPossessionTable()
	// The measured case, taken verbatim from the halted SUMMARY's own
	// re-derivation: `CDOTA_Item_Black_King_Bar` publishes `m_fCooldown = 0`,
	// `m_flCooldownLength = 0` and `m_iPlayerOwnerID = 18`.
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_Black_King_Bar", map[string]any{
			"m_fCooldown":        float32(0),
			"m_flCooldownLength": float32(0),
			"m_iPlayerOwnerID":   uint32(18),
		}))
	// And an item that published NOTHING about its cooldown.
	table.observe(itemEntity(possessionItemIndex+1, possessionItemSerial,
		"CDOTA_Item_TangoSingle", map[string]any{}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)
	items[1] = handleFor(possessionItemIndex+1, possessionItemSerial)

	slots := table.resolve(possessionHeroID, 9, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	descriptors := table.takePendingDescriptors()
	if len(slots) != 2 || len(descriptors) != 2 {
		t.Fatalf("resolved %d slots / %d descriptors, want 2/2", len(slots), len(descriptors))
	}
	if !descriptors[0].CooldownLength.OK || descriptors[0].CooldownLength.Value != 0 {
		t.Errorf("wire-0 length came back as %+v, want a PRESENT 0", descriptors[0].CooldownLength)
	}
	if descriptors[1].CooldownLength.OK {
		t.Errorf("absent length came back as %+v, want absent", descriptors[1].CooldownLength)
	}
	encoded, err := json.Marshal(descriptors)
	if err != nil {
		t.Fatal(err)
	}
	// The two must be DIFFERENT on the wire. If they encoded the same, every
	// downstream reader would be free to make the mistake this test exists to
	// prevent, and no schema could stop them.
	if !strings.Contains(string(encoded), `"cooldownLength":0`) {
		t.Errorf("encoded as %s, want the wire-0 length as a literal 0", encoded)
	}
	if !strings.Contains(string(encoded), `"cooldownLength":null`) {
		t.Errorf("encoded as %s, want the ABSENT length as an explicit null", encoded)
	}
	// The owner check, on the same fixture: slot 9's item says 18, which is the
	// doubled-slot encoding this build uses. The mapping is MEASURED here, not
	// asserted — the audit reports what it saw.
	join := table.join()
	if join.ItemOwnerAgree != 1 || join.ItemOwnerDisagree != 0 {
		t.Errorf("owner audit = %d agree / %d disagree, want 1/0",
			join.ItemOwnerAgree, join.ItemOwnerDisagree)
	}
	if join.ItemOwnerAbsent != 1 {
		t.Errorf("owner-absent = %d, want 1 — the Tango carries no owner id",
			join.ItemOwnerAbsent)
	}
	if len(join.ItemOwnerMapping) != 1 || join.ItemOwnerMapping[0] != "9=18" {
		t.Errorf("measured mapping = %v, want the observed 9=18 rather than an assumed 9=9",
			join.ItemOwnerMapping)
	}
}

// The infix cross-check is only a falsifier if it can FAIL, and the way it
// nearly cannot is Valve's own naming: `CentaurKhan_WarStomp` is a NEUTRAL
// creep's ability and it begins with `Centaur`. A bare prefix test would credit
// it to Centaur Warrunner and quietly turn a contamination into an agreement.
func TestTheInfixCheckDoesNotCreditANeutralCreepsAbilityToAHero(t *testing.T) {
	if infixNames("CentaurKhan_WarStomp", "Centaur") {
		t.Error("CentaurKhan_WarStomp was credited to Centaur — the boundary is not enforced")
	}
	if !infixNames("Centaur_HoofStomp", "Centaur") {
		t.Error("Centaur_HoofStomp was NOT credited to Centaur")
	}
	if !infixNames("Centaur", "Centaur") {
		t.Error("a bare hero-named ability was not credited to its hero")
	}
	if got := heroInfix("CDOTA_Unit_Hero_Pudge"); got != "Pudge" {
		t.Errorf("heroInfix = %q, want Pudge", got)
	}
	// Not a hero class ⇒ no infix, rather than a silently wrong one.
	if got := heroInfix("CDOTA_BaseNPC_Creep_Neutral"); got != "" {
		t.Errorf("heroInfix of a non-hero class = %q, want empty", got)
	}

	// And the falsification itself: an ability that belongs to ANOTHER hero of
	// this match must be counted as a mismatch and NAMED.
	table := newPossessionTable()
	table.observe(itemEntity(possessionAbilIndex, possessionAbilSerial,
		"CDOTA_Ability_Spectre_Haunt", map[string]any{}))
	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range items {
		items[i] = invalidHandle
	}
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	abilities[0] = handleFor(possessionAbilIndex, possessionAbilSerial)
	var infixes [playerSlots]string
	infixes[0] = "Pudge"
	infixes[1] = "Spectre"

	table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge", infixes, items, abilities)
	join := table.join()
	if join.AbilityInfixMismatch != 1 || join.AbilityInfixAgree != 0 {
		t.Errorf("infix audit = %d agree / %d mismatch, want 0/1",
			join.AbilityInfixAgree, join.AbilityInfixMismatch)
	}
	if len(join.AbilityInfixMismatchClasses) != 1 {
		t.Errorf("mismatch classes = %v, want the class named",
			join.AbilityInfixMismatchClasses)
	}
}

// A resolution onto an entity of the OTHER kind is not the same finding as a
// resolution onto nothing, and the audit must keep them apart — the real parse
// hits both (`CDOTA_Item_IronwoodBranch` in an ability slot, 2,372 times on the
// probe replay, against 229,630 slots whose index carried no networked entity
// at all).
func TestAKindMismatchIsCountedApartFromAnEmptyIndex(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionAbilIndex, possessionAbilSerial,
		"CDOTA_Item_IronwoodBranch", map[string]any{}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range items {
		items[i] = invalidHandle
	}
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	// Slot 0: an item entity sitting in an ABILITY slot.
	abilities[0] = handleFor(possessionAbilIndex, possessionAbilSerial)
	// Slot 1: an index nothing was ever observed at.
	abilities[1] = handleFor(possessionAbilIndex+99, possessionAbilSerial)

	slots := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	if len(slots) != 0 {
		t.Fatalf("resolved %+v, want neither slot resolved", slots)
	}
	join := table.join()
	if join.Unresolved != 2 {
		t.Errorf("unresolved = %d, want 2", join.Unresolved)
	}
	if join.KindMismatch != 1 {
		t.Errorf("kind mismatches = %d, want 1", join.KindMismatch)
	}
	if len(join.KindMismatchClasses) != 1 ||
		join.KindMismatchClasses[0] != "CDOTA_Item_IronwoodBranch" {
		t.Errorf("kind-mismatch classes = %v, want the class named",
			join.KindMismatchClasses)
	}
	if len(join.UnresolvedBySlot) != 2 {
		t.Errorf("unresolved by slot = %v, want both slots named with their counts",
			join.UnresolvedBySlot)
	}
}

// The owner mapping is only a SECOND DERIVATION if it is one-to-one. Ten slots
// all modal on the same owner id would agree with themselves perfectly and
// prove exactly nothing, which is the SPEC-0055 failure wearing a different
// hat: a control that reproduces its own run to 100.0% measured the instrument,
// not the claim.
func TestAnOwnerMappingThatIsNotOneToOneIsNotReportedAsProof(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_BlinkDagger", map[string]any{"m_iPlayerOwnerID": uint32(4)}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)

	// The SAME item entity claimed by two different hero slots — which is what a
	// broken join looks like.
	table.resolve(possessionHeroID, 1, "CDOTA_Unit_Hero_Pudge", [playerSlots]string{}, items, abilities)
	table.resolve(possessionSpectreHeroID, 7, "CDOTA_Unit_Hero_Spectre", [playerSlots]string{}, items, abilities)

	if join := table.join(); join.ItemOwnerBijective {
		t.Error("two hero slots modal on owner id 4 were reported as a bijection")
	}

	// And the healthy case, for contrast: distinct slots, distinct owner ids.
	honest := newPossessionTable()
	honest.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_BlinkDagger", map[string]any{"m_iPlayerOwnerID": uint32(2)}))
	honest.observe(itemEntity(possessionSecondHero, possessionOtherSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{"m_iPlayerOwnerID": uint32(14)}))
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)
	honest.resolve(possessionHeroID, 1, "CDOTA_Unit_Hero_Pudge", [playerSlots]string{}, items, abilities)
	items[0] = handleFor(possessionSecondHero, possessionOtherSerial)
	honest.resolve(possessionSpectreHeroID, 7, "CDOTA_Unit_Hero_Spectre", [playerSlots]string{}, items, abilities)
	join := honest.join()
	if !join.ItemOwnerBijective {
		t.Errorf("mapping %v was not reported as a bijection", join.ItemOwnerMapping)
	}
	if len(join.ItemOwnerMapping) != 2 ||
		join.ItemOwnerMapping[0] != "1=2" || join.ItemOwnerMapping[1] != "7=14" {
		t.Errorf("measured mapping = %v, want 1=2 and 7=14", join.ItemOwnerMapping)
	}
}

// A hero whose slot arrays the wire never showed emits NO ROW — the same
// absent-means-omitted rule the resource stream follows — while a hero whose
// arrays are present but empty emits a row with an empty `slots`. The two are
// different statements and neither may be turned into the other.
func TestAHeroWithNoObservedSlotsEmitsNoRowAtAll(t *testing.T) {
	x := &extractor{
		parser:      &manta.Parser{NetTick: hornTick},
		startTime:   hornStartTime,
		lastEmitted: -1,
		ownership:   newOwnershipCollector(),
		possession:  newPossessionTable(),
		emit:        func(Sample) error { return nil },
	}
	for i := range x.selectedIndex {
		x.selectedIndex[i] = -1
	}
	for p := range x.track {
		for slot := range x.track[p].itemHandles {
			x.track[p].itemHandles[slot] = invalidHandle
		}
		for slot := range x.track[p].abilityHandles {
			x.track[p].abilityHandles[slot] = invalidHandle
		}
	}
	x.selectedIndex[0] = possessionHeroEntity
	x.heroID[0] = 14
	x.heroClass[0] = "CDOTA_Unit_Hero_Pudge"
	var emitted []ItemStateSample
	x.emitItemState = func(s ItemStateSample) error {
		emitted = append(emitted, s)
		return nil
	}
	x.emitResource = func(ResourceSample) error { return nil }

	// A positional update carrying no slot property at all.
	x.onEntity(fakeEntity{
		class: "CDOTA_Unit_Hero_Pudge", index: possessionHeroEntity,
		props: map[string]any{
			"CBodyComponent.m_cellX": uint64(100),
			"CBodyComponent.m_cellY": uint64(100),
			"m_lifeState":            uint64(0),
		},
	})
	if len(emitted) != 0 {
		t.Fatalf("emitted %d rows for a hero whose slots were never observed, want 0",
			len(emitted))
	}

	// Now the wire shows the arrays, and every slot is EMPTY. That is a
	// reading, and it earns a row.
	props := map[string]any{
		"CBodyComponent.m_cellX": uint64(101),
		"CBodyComponent.m_cellY": uint64(101),
		"m_lifeState":            uint64(0),
	}
	for slot := 0; slot < heroItemSlots; slot++ {
		props[slotPath("m_hItems", slot)] = uint64(invalidHandle)
	}
	x.parser.NetTick = hornTick + ticksPerSecond
	x.onEntity(fakeEntity{
		class: "CDOTA_Unit_Hero_Pudge", index: possessionHeroEntity, props: props,
	})
	if len(emitted) == 0 {
		t.Fatal("a hero with observed but EMPTY slot arrays emitted no row")
	}
	if len(emitted[0].Slots) != 0 {
		t.Errorf("emitted %+v, want an empty slots array rather than invented slots",
			emitted[0].Slots)
	}
	if emitted[0].HeroID != 14 {
		t.Errorf("heroId = %d, want 14", emitted[0].HeroID)
	}
	// SPEC-0085 (01.3-06). An empty inventory has no occupied slot to describe,
	// so it mints no descriptor — a true statement, and a different one from
	// the empty-slots row above.
	if descriptors := x.possession.takePendingDescriptors(); len(descriptors) != 0 {
		t.Errorf("an empty inventory minted %d descriptors, want 0", len(descriptors))
	}
}

// The routing case, end to end through `onEntity`: an item entity must reach
// the possession table AND stay in the ownership census. The census half is not
// bookkeeping — 4 of the 178 `CDOTA_Item_*` classes carry `m_hOwnerEntity`, the
// property the census reads, so a case that MOVED items rather than adding to
// them would silently change a shipped stream.
func TestAnItemEntityReachesPossessionWithoutLeavingTheCensus(t *testing.T) {
	x := &extractor{
		parser:      &manta.Parser{NetTick: hornTick},
		lastEmitted: -1,
		ownership:   newOwnershipCollector(),
		possession:  newPossessionTable(),
		emit:        func(Sample) error { return nil },
	}
	for i := range x.selectedIndex {
		x.selectedIndex[i] = -1
	}
	x.selectedIndex[0] = possessionHeroEntity
	x.heroID[0] = 14

	x.onEntity(fakeEntity{
		class: "CDOTA_Item_Rune", index: possessionItemIndex,
		serial: possessionItemSerial,
		props: map[string]any{
			// The property the CENSUS reads, on a class the dump says carries it.
			"m_hOwnerEntity": uint64(handleFor(possessionHeroEntity, 1)),
			"m_fCooldown":    float32(7),
		},
	})

	if _, known := x.possession.byIndex[possessionItemIndex]; !known {
		t.Error("the item entity never reached the possession table")
	}
	owned := x.ownership.resolve(x.selectedIndex, x.heroID)
	if len(owned) != 1 || owned[0].Class != "CDOTA_Item_Rune" {
		t.Errorf("census = %+v, want the item still counted — the new routing case "+
			"must ADD a read, not move one", owned)
	}
}

// SPEC-0085 (01.3-06) — the static-descriptor/volatile-delta re-encoding.
// Every case below is named for the behaviour it pins, per the plan's own
// instruction, rather than for the function it exercises.

// A slot whose static tuple was already seen for that hero mints NOTHING and
// reuses the existing ref — the whole point of separating the static half
// from the volatile one: a cooldown ticking down every second must not mint
// a new descriptor every second.
func TestAnUnchangedStaticTupleReusesItsDescriptor(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{"m_fCooldown": float32(95)}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)

	first := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	firstDescriptors := table.takePendingDescriptors()
	if len(first) != 1 || len(firstDescriptors) != 1 {
		t.Fatalf("first resolve produced %d deltas / %d descriptors, want 1/1",
			len(first), len(firstDescriptors))
	}

	// The occupant's cooldown ticks down but nothing STATIC changes — the same
	// tuple, seen a second time.
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_BlackKingBar", map[string]any{"m_fCooldown": float32(80)}))
	second := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	secondDescriptors := table.takePendingDescriptors()

	if len(secondDescriptors) != 0 {
		t.Errorf("an unchanged static tuple minted %d NEW descriptors, want 0",
			len(secondDescriptors))
	}
	if len(second) != 1 || second[0].Ref != first[0].Ref {
		t.Errorf("second delta = %+v, want the SAME ref as the first tick (%d)",
			second, first[0].Ref)
	}
	if !second[0].Cooldown.OK || second[0].Cooldown.Value != 80 {
		t.Errorf("second cooldown = %+v, want the ticked-down 80", second[0].Cooldown)
	}
}

// A static field that CHANGES mid-match mints a NEW descriptor with a NEW
// ref rather than mutating the old one — a level-up, an item swap, or a
// purchase into an empty slot all look like this at the wire. Reverting the
// SAME slot to the FIRST tuple's values proves the original descriptor was
// never rewritten in place: it must still be there to be found again.
func TestAChangedStaticFieldMintsANewDescriptorRatherThanMutatingTheOldOne(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionAbilIndex, possessionAbilSerial,
		"CDOTA_Ability_Pudge_Dismember", map[string]any{"m_iLevel": int32(1)}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range items {
		items[i] = invalidHandle
	}
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	abilities[0] = handleFor(possessionAbilIndex, possessionAbilSerial)
	var infixes [playerSlots]string
	infixes[0] = "Pudge"

	first := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge", infixes, items, abilities)
	firstDescriptors := table.takePendingDescriptors()
	if len(first) != 1 || len(firstDescriptors) != 1 {
		t.Fatalf("first resolve produced %d deltas / %d descriptors, want 1/1",
			len(first), len(firstDescriptors))
	}

	// The ability levels up — a STATIC field changes.
	table.observe(itemEntity(possessionAbilIndex, possessionAbilSerial,
		"CDOTA_Ability_Pudge_Dismember", map[string]any{"m_iLevel": int32(2)}))
	second := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge", infixes, items, abilities)
	secondDescriptors := table.takePendingDescriptors()

	if len(secondDescriptors) != 1 {
		t.Fatalf("a level-up minted %d new descriptors, want 1", len(secondDescriptors))
	}
	if second[0].Ref == first[0].Ref {
		t.Error("a level-up reused the OLD descriptor's ref rather than minting a new one")
	}
	if !secondDescriptors[0].Level.OK || secondDescriptors[0].Level.Value != 2 {
		t.Errorf("new descriptor level = %+v, want 2", secondDescriptors[0].Level)
	}

	// Reverting to the ORIGINAL level-1 tuple, at the SAME slot, must resolve
	// to the ORIGINAL ref — proof the first descriptor was never mutated when
	// the level-up happened.
	table.observe(itemEntity(possessionAbilIndex, possessionAbilSerial,
		"CDOTA_Ability_Pudge_Dismember", map[string]any{"m_iLevel": int32(1)}))
	third := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge", infixes, items, abilities)
	thirdDescriptors := table.takePendingDescriptors()
	if len(thirdDescriptors) != 0 {
		t.Fatalf("re-seeing the ORIGINAL level-1 tuple minted %d more descriptors, want 0 "+
			"(the original must still be intact)", len(thirdDescriptors))
	}
	if len(third) != 1 || third[0].Ref != first[0].Ref {
		t.Errorf("reverting to the original tuple got %+v, want the ORIGINAL ref %d — "+
			"proof the first descriptor was never mutated", third, first[0].Ref)
	}
}

// Two heroes holding the same item class in the same slot index get
// DIFFERENT descriptors, because heroId is part of the mint tuple.
func TestTwoHeroesHoldingTheSameItemInTheSameSlotMintDifferentDescriptors(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_TangoSingle", map[string]any{}))
	table.observe(itemEntity(possessionSecondHero, possessionOtherSerial,
		"CDOTA_Item_TangoSingle", map[string]any{}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)
	pudge := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	pudgeDescriptors := table.takePendingDescriptors()

	items[0] = handleFor(possessionSecondHero, possessionOtherSerial)
	spectre := table.resolve(possessionSpectreHeroID, 0, "CDOTA_Unit_Hero_Spectre",
		[playerSlots]string{}, items, abilities)
	spectreDescriptors := table.takePendingDescriptors()

	if len(pudgeDescriptors) != 1 || len(spectreDescriptors) != 1 {
		t.Fatalf("minted %d and %d descriptors, want exactly one each",
			len(pudgeDescriptors), len(spectreDescriptors))
	}
	if pudgeDescriptors[0].Ref == spectreDescriptors[0].Ref {
		t.Error("two different heroes' identical (item, slot) got the SAME descriptor ref")
	}
	if len(pudge) != 1 || len(spectre) != 1 || pudge[0].Ref == spectre[0].Ref {
		t.Error("two different heroes' deltas point at the same ref")
	}
}

// A `null` static value and a zero static value produce DIFFERENT tuples and
// therefore different descriptors — collapsing the two would fabricate a
// reading, the same rule that makes `cooldownLength` load-bearing elsewhere
// in this stream.
func TestANullStaticValueAndAZeroStaticValueMintDifferentDescriptors(t *testing.T) {
	table := newPossessionTable()
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_Black_King_Bar", map[string]any{}))

	var items [heroItemSlots]uint32
	var abilities [heroAbilitySlots]uint32
	for i := range abilities {
		abilities[i] = invalidHandle
	}
	for i := range items {
		items[i] = invalidHandle
	}
	items[0] = handleFor(possessionItemIndex, possessionItemSerial)

	first := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	firstDescriptors := table.takePendingDescriptors()
	if len(first) != 1 || len(firstDescriptors) != 1 || firstDescriptors[0].CooldownLength.OK {
		t.Fatalf("first descriptors = %+v, want exactly one with cooldownLength ABSENT",
			firstDescriptors)
	}

	// The SAME slot, the SAME class — but the wire now publishes a literal 0.
	table.observe(itemEntity(possessionItemIndex, possessionItemSerial,
		"CDOTA_Item_Black_King_Bar", map[string]any{"m_flCooldownLength": float32(0)}))
	second := table.resolve(possessionHeroID, 0, "CDOTA_Unit_Hero_Pudge",
		[playerSlots]string{}, items, abilities)
	secondDescriptors := table.takePendingDescriptors()

	if len(secondDescriptors) != 1 {
		t.Fatalf("a wire-0 cooldownLength minted %d new descriptors, want 1 — "+
			"absent and 0 are DIFFERENT tuples", len(secondDescriptors))
	}
	if !secondDescriptors[0].CooldownLength.OK || secondDescriptors[0].CooldownLength.Value != 0 {
		t.Errorf("second descriptor cooldownLength = %+v, want a PRESENT 0",
			secondDescriptors[0].CooldownLength)
	}
	if len(second) != 1 || second[0].Ref == first[0].Ref {
		t.Error("a wire-0 cooldownLength reused the ABSENT tuple's ref — null and 0 collapsed")
	}
}

// Descriptors reach their sink BEFORE the sample that references them, end
// to end through `onEntity` and `maybeEmit` — a truncated run must never
// leave a sample whose ref resolves to nothing.
func TestItemStateDescriptorsAreEmittedBeforeTheSampleThatReferencesThem(t *testing.T) {
	x := &extractor{
		parser:       &manta.Parser{NetTick: hornTick},
		startTime:    hornStartTime,
		lastEmitted:  -1,
		ownership:    newOwnershipCollector(),
		possession:   newPossessionTable(),
		emit:         func(Sample) error { return nil },
		emitResource: func(ResourceSample) error { return nil },
	}
	for i := range x.selectedIndex {
		x.selectedIndex[i] = -1
	}
	for p := range x.track {
		for slot := range x.track[p].itemHandles {
			x.track[p].itemHandles[slot] = invalidHandle
		}
		for slot := range x.track[p].abilityHandles {
			x.track[p].abilityHandles[slot] = invalidHandle
		}
	}
	x.selectedIndex[0] = possessionHeroEntity
	x.heroID[0] = possessionHeroID
	x.heroClass[0] = "CDOTA_Unit_Hero_Pudge"

	var order []string
	x.emitItemStateDescriptor = func(SlotDescriptor) error {
		order = append(order, "descriptor")
		return nil
	}
	var samples []ItemStateSample
	x.emitItemState = func(s ItemStateSample) error {
		order = append(order, "sample")
		samples = append(samples, s)
		return nil
	}

	// The item enters the possession table BEFORE the hero update that
	// resolves a slot to it — the ordinary order entity updates arrive in.
	x.onEntity(fakeEntity{
		class: "CDOTA_Item_TangoSingle", index: possessionItemIndex,
		serial: possessionItemSerial, props: map[string]any{},
	})

	props := map[string]any{
		"CBodyComponent.m_cellX": uint64(101),
		"CBodyComponent.m_cellY": uint64(101),
		"m_lifeState":            uint64(0),
	}
	for slot := 0; slot < heroItemSlots; slot++ {
		props[slotPath("m_hItems", slot)] = uint64(invalidHandle)
	}
	props[slotPath("m_hItems", 0)] = uint64(handleFor(possessionItemIndex, possessionItemSerial))
	x.parser.NetTick = hornTick + ticksPerSecond
	x.onEntity(fakeEntity{
		class: "CDOTA_Unit_Hero_Pudge", index: possessionHeroEntity, props: props,
	})

	if len(order) != 2 || order[0] != "descriptor" || order[1] != "sample" {
		t.Fatalf("emission order = %v, want [descriptor sample]", order)
	}
	if len(samples) != 1 || len(samples[0].Slots) != 1 {
		t.Fatalf("emitted %+v, want exactly one sample carrying one slot", samples)
	}
}

// slotPath is the `%04d` array-path format `readPlayerResource` and
// `readSlotHandles` both use. One copy in the tests so a fixture cannot spell a
// path the parser would never ask for — the `%04d` mistake is one this repo has
// already paid for once.
func slotPath(array string, slot int) string {
	return array + "." + zeroPad4(slot)
}

func zeroPad4(n int) string {
	digits := []byte{'0', '0', '0', '0'}
	for i := 3; i >= 0 && n > 0; i-- {
		digits[i] = byte('0' + n%10)
		n /= 10
	}
	return string(digits)
}
