package parse

import "github.com/dotabuff/manta/dota"

// SPEC-0045. The two largest unread combat-log families: `DAMAGE` (28,098
// entries on the measured match) and the `MODIFIER` trio (15,856). Neither was
// ever rejected — until `docs/REPLAY-INVENTORY.md` censused the file on
// 2026-08-11 there was no list of entry types to reject them from.
//
// What they are FOR is not a damage dashboard: Valve ships that itself. Read
// together they say what STATE a hero was in when damage landed — disabled for
// how long, at what health, opened by which ability — which is the mechanism
// half no vendor sells.
//
// **Every field below was read from `--census-combatlog`, not from a name.**
// The standing warning in this package is that on a PURCHASE the player is
// `target_name` while on an ITEM use it is `attacker_name`: two sibling entry
// types spelling one fact in opposite fields. So the census printed which
// fields each type populates and on how many entries, and those counts are what
// decided the plain/pointer split below.

/**
 * Whether a field is a POINTER here is a measurement, not a style choice.
 *
 *   - Set on EVERY entry of its type (census 28,098/28,098): a plain value.
 *     Booleans additionally carry `omitempty`, so an absent `atNightTime` means
 *     `false` — safe precisely because the wire always sends it. Numbers are
 *     written even when zero, because `damageCategory: 0` and `lastHits: 0` are
 *     the common readings and a vanished number would have to be guessed back.
 *   - Set on a SUBSET: a pointer. `nil` is omitted, an explicit `false` is
 *     written as `false`. That is what keeps `visibleToRadiant: false` («the
 *     wire says Radiant could not see it») distinct from absent («the wire said
 *     nothing») — the fog signal lives entirely in that distinction.
 *
 * This is NOT the row-level «absent ≠ empty» rule relaxed. That rule is about
 * whether the parser looked at all (a missing `damage` key) and it is untouched.
 */

// DamageEvent is one `DOTA_COMBATLOG_DAMAGE` entry, verbatim.
//
// EVERY entry is emitted, creep-on-creep included (founder decision,
// 2026-08-11, taken against the cheaper «only entries touching a hero»): the
// target's health after each hit is the future wave-state reconstruction, and a
// `.dem` expires in under 57 days with no second chance.
//
// A hero id is ABSENT when the unit name resolves to no hero — never 0, and
// never guessed. The unit NAME is always on the line, so a summon's damage
// stays attributable later, when time-aware ownership exists, instead of being
// thrown away now.
type DamageEvent struct {
	TimeSeconds float64 `json:"timeSeconds"`
	/** Negative before the horn, on the item streams' clock convention. */
	ClockSeconds int `json:"clockSeconds"`

	AttackerUnit string `json:"attackerUnit"`
	TargetUnit   string `json:"targetUnit"`
	/** Absent when the name resolves to no hero of this match. */
	AttackerHeroID *int32 `json:"attackerHeroId,omitempty"`
	TargetHeroID   *int32 `json:"targetHeroId,omitempty"`
	AttackerTeam   uint32 `json:"attackerTeam"`
	TargetTeam     uint32 `json:"targetTeam"`

	/**
	 * The damage the entry reports. NOT called «the damage that landed»
	 * anywhere until the §C agreement against `m_flHeroDamage` is measured —
	 * this parser has read a field as the thing its name suggested and been
	 * wrong before (`value` on a DEATH entry matched the vendor's gold on 1.1%
	 * of 1,415 aligned events).
	 */
	Value uint32 `json:"value"`
	/** The target's health AFTER the entry, as the wire carries it. */
	Health int32 `json:"health"`
	/**
	 * Opaque integers. `damage_type` and `damage_category` are bare `*uint32`
	 * in manta's vendored protos (fields 49 and 51) — no enum type and no
	 * `String()`, unlike `type` itself, which prints `DOTA_COMBATLOG_DAMAGE`.
	 * So they are banked as the numbers they are and are named NOWHERE, in code
	 * or in prose. Same rule as `gold_reason` and npcId (ADR-0015).
	 */
	DamageType     uint32 `json:"damageType"`
	DamageCategory uint32 `json:"damageCategory"`
	Networth       uint32 `json:"networth"`
	LastHits       uint32 `json:"lastHits"`

	DamageSource string `json:"damageSource"`
	TargetSource string `json:"targetSource"`
	/** The ability or item, on the 18,608 of 28,098 entries that are not attacks. */
	Inflictor *string `json:"inflictor,omitempty"`

	// Set on every entry, so an omitted one reads as false.
	AttackerIsHero     bool `json:"attackerIsHero,omitempty"`
	AttackerIsIllusion bool `json:"attackerIsIllusion,omitempty"`
	AttackerHasScepter bool `json:"attackerHasScepter,omitempty"`
	TargetIsHero       bool `json:"targetIsHero,omitempty"`
	TargetIsIllusion   bool `json:"targetIsIllusion,omitempty"`
	TargetIsBuilding   bool `json:"targetIsBuilding,omitempty"`
	TargetIsSelf       bool `json:"targetIsSelf,omitempty"`
	AtNightTime        bool `json:"atNightTime,omitempty"`

	// Set on a subset — pointers, so `false` and «not sent» stay apart.
	IsUltimateAbility    *bool `json:"isUltimateAbility,omitempty"`
	SpellGeneratedAttack *bool `json:"spellGeneratedAttack,omitempty"`
	/**
	 * Fog, per side, at the instant of the entry. Counted by field rather than
	 * as a bare pair, because the pair was written transposed once and a
	 * positional reading is what let it pass: `visibleToRadiant` on 23,383 of
	 * 28,098 entries, `visibleToDire` on 26,455.
	 */
	VisibleToRadiant *bool `json:"visibleToRadiant,omitempty"`
	VisibleToDire    *bool `json:"visibleToDire,omitempty"`
	/** Opaque, like the two damage enums. 3,430 entries. */
	BuildingType *uint32 `json:"buildingType,omitempty"`
	/**
	 * Neither was set on ANY of the measured match's 28,098 entries. Carried
	 * because Valve's own proto defines them (fields 58 and 60) and a pointer
	 * makes «the wire said nothing» the honest reading — a match with an
	 * evasion item would otherwise bank the fact as a silent false.
	 */
	SpellEvaded   *bool `json:"spellEvaded,omitempty"`
	LongRangeKill *bool `json:"longRangeKill,omitempty"`

	// Working state, never on the wire — the two-phase shape every buffered
	// stream in this package uses. The names the resolution reads are the
	// PUBLIC `AttackerUnit`/`TargetUnit`, so nothing is stored twice.
	effectiveTicks int64
	rawTimestamp   float64
}

// ModifierEvent is one `MODIFIER_ADD`, `MODIFIER_REMOVE` or
// `MODIFIER_STACK_EVENT` entry. All three, per the founder's decision of
// 2026-08-11: they ride one manta pass, and `STACK_EVENT` is 12% of the family
// that no later run can recover.
//
// **`target_name` is the BEARER and `attacker_name` is the SOURCE.** Read off
// the census — `is_target_hero` and `target_team` travel with `target_name` —
// and named for the meaning here the way SPEC-0042 named a purchase's
// `target_name` its `buyerHeroId`. The wire field for each is stated on the
// line below it so the census output stays directly comparable.
type ModifierEvent struct {
	TimeSeconds  float64 `json:"timeSeconds"`
	ClockSeconds int     `json:"clockSeconds"`
	/** `add` | `remove` | `stack` — OURS, from the entry type. */
	Event string `json:"event"`

	/** The modifier itself, from `inflictor_name`. */
	Modifier string `json:"modifier"`
	/** `target_name`. */
	BearerUnit string `json:"bearerUnit"`
	/** `attacker_name`. */
	SourceUnit   string `json:"sourceUnit"`
	BearerHeroID *int32 `json:"bearerHeroId,omitempty"`
	SourceHeroID *int32 `json:"sourceHeroId,omitempty"`
	BearerTeam   uint32 `json:"bearerTeam"`
	SourceTeam   uint32 `json:"sourceTeam"`
	/** The bearer's health at the entry. */
	Health int32 `json:"health"`

	BearerIsHero     bool `json:"bearerIsHero,omitempty"`
	BearerIsIllusion bool `json:"bearerIsIllusion,omitempty"`
	BearerIsSelf     bool `json:"bearerIsSelf,omitempty"`
	SourceIsHero     bool `json:"sourceIsHero,omitempty"`
	SourceIsIllusion bool `json:"sourceIsIllusion,omitempty"`
	/** Two distinct proto fields (36 and 69). Neither is decoded here. */
	HiddenModifier bool `json:"hiddenModifier,omitempty"`
	ModifierHidden bool `json:"modifierHidden,omitempty"`
	/** Set on every entry of all three types; meaningful on `stack`. */
	StackCount uint32 `json:"stackCount"`

	ModifierAbility *string `json:"modifierAbility,omitempty"`
	DamageSource    *string `json:"damageSource,omitempty"`
	/**
	 * `-1` appears on many entries. Whatever it encodes — no expiry is the
	 * obvious reading — this package does not name it and no consumer may treat
	 * it as a length.
	 */
	ModifierDuration *float32 `json:"modifierDuration,omitempty"`
	StunDuration     *float32 `json:"stunDuration,omitempty"`
	SlowDuration     *float32 `json:"slowDuration,omitempty"`
	/**
	 * How long the modifier actually lasted, on every one of the 5,277 REMOVE
	 * entries. The inventory did not list it; it means a disable's length comes
	 * off the wire instead of out of an ADD→REMOVE join, and the join stays
	 * available as a cross-check rather than as the only route.
	 */
	ModifierElapsedDuration *float32 `json:"modifierElapsedDuration,omitempty"`
	/** Dispelled rather than expired, on all REMOVE entries, plus its cause. */
	ModifierPurged         *bool    `json:"modifierPurged,omitempty"`
	ModifierPurgeAbility   *string  `json:"modifierPurgeAbility,omitempty"`
	ModifierPurgeNPC       *string  `json:"modifierPurgeNpc,omitempty"`
	ModifierPurgedDuration *float32 `json:"modifierPurgedDuration,omitempty"`

	// The typed flags, each on a small subset — this is the state vocabulary
	// step 3 exists to read.
	SilenceModifier          *bool `json:"silenceModifier,omitempty"`
	RootModifier             *bool `json:"rootModifier,omitempty"`
	InvisibilityModifier     *bool `json:"invisibilityModifier,omitempty"`
	ArmorDebuffModifier      *bool `json:"armorDebuffModifier,omitempty"`
	MotionControllerModifier *bool `json:"motionControllerModifier,omitempty"`
	AuraModifier             *bool `json:"auraModifier,omitempty"`
	NoPhysicalDamageModifier *bool `json:"noPhysicalDamageModifier,omitempty"`

	VisibleToRadiant *bool `json:"visibleToRadiant,omitempty"`
	VisibleToDire    *bool `json:"visibleToDire,omitempty"`
	/**
	 * 548 entries carry a neutral-camp triple. `neutralCampType` is the opaque
	 * int `CreepDeath` already banks; `unitStatusLabel` is opaque in a second
	 * way and worse — it may be an index into THIS replay's name table, which
	 * would make it replay-local. Banked because a `.dem` gives no second
	 * chance, and marked here so nothing consumes it before that is measured.
	 */
	NeutralCampTeam *uint32 `json:"neutralCampTeam,omitempty"`
	NeutralCampType *uint32 `json:"neutralCampType,omitempty"`
	UnitStatusLabel *uint32 `json:"unitStatusLabel,omitempty"`

	// Working state, never on the wire.
	effectiveTicks int64
	rawTimestamp   float64
}

// modifierEventName maps the three modifier entry types onto OUR discriminator
// and answers, in one place, whether an entry belongs to this stream at all.
//
// A closed switch rather than a name derived from `type.String()`: the wire's
// own names would put `DOTA_COMBATLOG_MODIFIER_ADD` in the column, and a new
// modifier type appearing in some future build would then silently join the
// stream under a value nothing downstream knows. Here it is simply not a
// modifier event until somebody adds it deliberately.
func modifierEventName(kind dota.DOTA_COMBATLOG_TYPES) (string, bool) {
	switch kind {
	case dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MODIFIER_ADD:
		return "add", true
	case dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MODIFIER_REMOVE:
		return "remove", true
	case dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MODIFIER_STACK_EVENT:
		return "stack", true
	default:
		return "", false
	}
}

// resolveDamageEvents fills in the hero ids and the two clocks once the parse
// is over and the name map is complete — the same two-phase shape as the item
// streams, and for the same reason: an entry can be logged before
// PlayerResource has said which hero belongs to which slot.
//
// Unlike its siblings it reports nothing unresolved, because nothing is
// dropped: an unattributable side keeps its unit name and loses only the id.
func resolveDamageEvents(
	events []DamageEvent,
	byName map[string]int32,
	clock func(effectiveTicks int64) int,
	startTime float64,
) {
	for i := range events {
		events[i].TimeSeconds = events[i].rawTimestamp - startTime
		events[i].ClockSeconds = clock(events[i].effectiveTicks)
		events[i].AttackerHeroID = heroIDOrNil(byName, events[i].AttackerUnit)
		events[i].TargetHeroID = heroIDOrNil(byName, events[i].TargetUnit)
	}
}

// resolveModifierEvents is the same pass for the other family.
//
// Deliberately a second function rather than one generic over both: the two
// resolve DIFFERENTLY-NAMED columns from differently-named wire fields, and
// folding them together is how a later «simplification» would put the bearer in
// the attacker's column. The rule of three is not reached.
func resolveModifierEvents(
	events []ModifierEvent,
	byName map[string]int32,
	clock func(effectiveTicks int64) int,
	startTime float64,
) {
	for i := range events {
		events[i].TimeSeconds = events[i].rawTimestamp - startTime
		events[i].ClockSeconds = clock(events[i].effectiveTicks)
		events[i].BearerHeroID = heroIDOrNil(byName, events[i].BearerUnit)
		events[i].SourceHeroID = heroIDOrNil(byName, events[i].SourceUnit)
	}
}

// heroIDOrNil returns a pointer to the hero id, or nil when the name belongs to
// no hero of this match. Nil rather than 0 is the whole point: 0 is a hero id
// nobody has, and emitting it would be the fabricated attribution the creep
// stream refuses.
func heroIDOrNil(byName map[string]int32, unit string) *int32 {
	id, found := byName[normalizeUnitName(unit)]
	if !found || id == 0 {
		return nil
	}
	return &id
}

func flushDamageEvents(events []DamageEvent, emit func(DamageEvent) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

func flushModifierEvents(events []ModifierEvent, emit func(ModifierEvent) error) error {
	for _, event := range events {
		if err := emit(event); err != nil {
			return err
		}
	}
	return nil
}

// The four copy helpers below exist because manta hands us the message's own
// pointers, and a message is reused across callbacks. Storing the pointer would
// alias memory the next entry overwrites; storing a copy of the VALUE keeps the
// set/unset distinction without the aliasing.

func copyBool(p *bool) *bool {
	if p == nil {
		return nil
	}
	value := *p
	return &value
}

func copyUint32(p *uint32) *uint32 {
	if p == nil {
		return nil
	}
	value := *p
	return &value
}

func copyFloat32(p *float32) *float32 {
	if p == nil {
		return nil
	}
	value := *p
	return &value
}

// optionalName resolves a name-table index only when the wire sent one.
//
// An index that does not resolve becomes `<unresolved N>` rather than
// disappearing — `combatLogName`'s existing behaviour, kept here on purpose:
// the number survives inside the string, so a later reader can still tell what
// the wire carried.
func optionalName(p *uint32, name func(uint32) string) *string {
	if p == nil {
		return nil
	}
	resolved := name(*p)
	return &resolved
}
