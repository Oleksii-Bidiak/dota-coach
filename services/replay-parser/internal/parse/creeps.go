package parse

import (
	"errors"
	"fmt"
	"sort"
	"strings"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
)

// The interned name table combat log entries index into. Entry names arrive as
// uint32 indices, not strings — resolving them is what DumpCombatLog measured
// before this file existed.
const combatLogNames = "CombatLogNames"

// CreepDeath is one non-hero, non-building unit death credited to a hero —
// the last-hit/deny stream, which is what STRATZ serves as `csEvents`.
//
// SPEC-0037 §F prescribes joining these to `csEvents` by (time, position,
// owner). That key is IMPOSSIBLE on current builds: `location_x`/`location_y`
// are 0.0 on every combat log entry (measured 2026-08-05, commit 241f89a). The
// fields here are therefore the candidates for the key that replaces it, and
// which of them survive into the stored payload is decided by the join
// measurement, not by this struct.
type CreepDeath struct {
	// The combat log's own `timestamp`, minus the horn — match clock if that
	// timestamp is server time. (`timestamp_raw` is not carried: measured
	// identical to `timestamp` on all 1,527 entries of match 8926607048.)
	TimeSeconds float64 `json:"timeSeconds"`
	// The extractor's clock at the moment the entry arrived — the same
	// pause-corrected formula the position samples use. Carried NEXT TO
	// TimeSeconds rather than instead of it because which of the two is the
	// match clock is a measurement: if the log timestamp were already
	// pause-corrected game time, subtracting the horn would be wrong, and only
	// comparing them says so.
	ClockSeconds int `json:"clockSeconds"`
	// Valve's own unit key, e.g. `npc_dota_creep_badguys_melee` — the decode
	// target §F exists for.
	Target string `json:"target"`
	// Resolved from the replay itself (see heroIDByName), never from an
	// external table. 0 when the attacker name matched no hero in this match,
	// which Extract reports rather than hides.
	AttackerHeroID     int32 `json:"attackerHeroId"`
	AttackerIsIllusion bool  `json:"attackerIsIllusion"`
	// Attacker and target shared a team. Measured to be the single most
	// important field here: STRATZ's `csEvents` exclude denies, and leaving ours
	// in shifts every later event of that hero by one, which turned 2 npcIds
	// self-contradictory. Excluding them: 62 unanimous / 0 contradicted.
	IsDeny bool `json:"isDeny"`
	// The combat log's `value`, under the wire's own name. NOT gold — see
	// DerivedCreepDeath in packages/core for the measurement that refused it.
	Value uint32 `json:"value"`
	// The attacker's running last-hit counter at this entry. Not a join field:
	// it is the completeness check, since the final value per hero must equal
	// the number of events we extracted for that hero.
	LastHits        uint32 `json:"lastHits"`
	EventLocation   uint32 `json:"eventLocation"`
	NeutralCampType uint32 `json:"neutralCampType"`

	// The log's spelling of the attacker when the killer was NOT the hero
	// itself but a unit the hero owns (`npc_dota_lone_druid_bear1`). Absent on
	// the ordinary case, so a consumer that never asks the question is not made
	// to carry it — but present where §F's join needs to know that an event
	// belongs to a hero without the hero having been there.
	AttackerUnit string `json:"attackerUnit,omitempty"`

	// The log's spelling of the attacker, kept only long enough to resolve the
	// heroId at flush time.
	attacker string
	// The log's `attacker_team`, kept for the same span. It carries more than
	// it looks: a unit's NAME is not unique — `npc_dota_wraith_king_skeleton_warrior`
	// appears on both teams of one match (the Wraith King's, and Rubick's after
	// he stole the ability) and `npc_dota_neutral_enraged_wildkin` appears as
	// both wild (team 4) and dominated (team 2). The pair (name, team) is the
	// unit; the name alone is not.
	attackerTeam uint32
	// Whether the log flagged the killer a hero. Load-bearing for the REFUSAL,
	// not for the attribution: an attacker the log calls a hero and nothing can
	// place is the Spirit Bear defect and withholds the stream, while an
	// unplaceable non-hero killer is just a creep that killed a creep and is
	// dropped in silence.
	attackerIsHero bool
}

// creepCollector buffers hero-credited unit deaths during the parse and
// resolves the attacker's heroId once the parse is over.
//
// Buffered rather than emitted inline because the resolution needs a map that
// is only complete at the end: a death can be logged before PlayerResource has
// told us which hero entity belongs to which slot. Cost is bounded — ~2,600
// entries on a 30-minute match.
type creepCollector struct {
	parser *manta.Parser
	clock  *extractor
	deaths []CreepDeath
	/** Hero deaths from the same pass (SPEC-0041) — the branch below skips. */
	heroDeaths []HeroDeath
	/** (unit name, team) → owner, as `attributeOwned` resolved it. Kept so the
	 * hero-death stream reuses that audited join instead of deriving a second. */
	ownedBy map[unitKey]int32
	/** Item purchases from the same pass (SPEC-0042 §A). */
	itemPurchases []ItemPurchase
	/** Item USES from the same pass (SPEC-0044 §A) — ~700 per match. */
	itemUses []ItemUse
	/**
	 * The two largest families in the log, from the same pass (SPEC-0045 §A):
	 * ~28,000 damage entries and ~15,900 modifier ones. Buffered like every
	 * other stream here, and the cost is bounded — tens of thousands of structs
	 * against a parse that already holds the whole position stream.
	 */
	damageEvents   []DamageEvent
	modifierEvents []ModifierEvent
	/**
	 * SPEC-0086, D-13 part 1 (01.3-08). The eleven observed-but-unread
	 * combat-log types, from the same pass. `HEAL` (~9,755 entries per
	 * match) is in the same league as the streams already buffered above;
	 * the other ten are ~2,000 entries between them, per the measured
	 * per-type counts in combatlogfloor.go's package comment.
	 */
	heals             []HealEvent
	abilityCasts      []AbilityCast
	abilityTriggers   []AbilityTrigger
	criticalDamage    []CriticalDamage
	playerStats       []PlayerStatsEvent
	teamBuildingKills []TeamBuildingKill
	killStreaks       []KillStreak
	multiKills        []MultiKill
	buybacks          []Buyback
	firstBloods       []FirstBlood
	gameStates        []GameStateEvent
}

func (c *creepCollector) register() {
	c.parser.Callbacks.OnCMsgDOTACombatLogEntry(
		func(m *dota.CMsgDOTACombatLogEntry) error {
			// SPEC-0042 §A. Deliberately does NOT test `is_target_hero`: that
			// flag is FALSE on every purchase entry even though the target IS
			// the buying hero (measured on match 8934399513). Filtering on it
			// would silently produce an empty stream — the same shape as the
			// `is_attacker_hero` mistake that cost 76 hero-matches their
			// summon last-hits, which is why the ban is a test and not a note.
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_PURCHASE {
				c.itemPurchases = append(c.itemPurchases, ItemPurchase{
					// Times stay RAW here and are converted once the horn is
					// known — see ItemPurchase.effectiveTicks.
					// The ITEM is `value`, resolved through the same name table
					// the unit names come from. See ItemPurchase.Item.
					Item:           c.name(m.GetValue()),
					buyerName:      c.name(m.GetTargetName()),
					effectiveTicks: c.clock.effectiveTicks(),
					rawTimestamp:   float64(m.GetTimestamp()),
				})
				return nil
			}
			// SPEC-0044 §A. The fields are the MIRROR of a purchase and were
			// read off a dump rather than assumed: the item is
			// `inflictor_name` and already a name, while the user is
			// `attacker_name` — the opposite field to a purchase's buyer.
			//
			// Deliberately does NOT test `is_attacker_hero`, which is the
			// third costume of the same mistake in this file: the flag cost 76
			// hero-matches their summon last-hits on deaths, is false on every
			// purchase entry, and filtering uses by it would silently drop
			// whatever this build does not flag. Attribution goes through the
			// name map like every other stream, and a user that resolves to no
			// hero is dropped and counted.
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_ITEM {
				c.itemUses = append(c.itemUses, ItemUse{
					Item:           c.name(m.GetInflictorName()),
					userName:       c.name(m.GetAttackerName()),
					effectiveTicks: c.clock.effectiveTicks(),
					rawTimestamp:   float64(m.GetTimestamp()),
				})
				return nil
			}
			// SPEC-0045 §A.1. Every entry, nothing filtered — the flags below
			// are BANKED as data and never consulted as a question, which is
			// the fourth time this file has had to say so.
			if m.GetType() ==
				dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DAMAGE {
				c.damageEvents = append(c.damageEvents, DamageEvent{
					AttackerUnit:         c.name(m.GetAttackerName()),
					TargetUnit:           c.name(m.GetTargetName()),
					AttackerTeam:         m.GetAttackerTeam(),
					TargetTeam:           m.GetTargetTeam(),
					Value:                m.GetValue(),
					Health:               m.GetHealth(),
					DamageType:           m.GetDamageType(),
					DamageCategory:       m.GetDamageCategory(),
					Networth:             m.GetNetworth(),
					LastHits:             m.GetLastHits(),
					DamageSource:         c.name(m.GetDamageSourceName()),
					TargetSource:         c.name(m.GetTargetSourceName()),
					Inflictor:            optionalName(m.InflictorName, c.name),
					AttackerIsHero:       m.GetIsAttackerHero(),
					AttackerIsIllusion:   m.GetIsAttackerIllusion(),
					AttackerHasScepter:   m.GetAttackerHasScepter(),
					TargetIsHero:         m.GetIsTargetHero(),
					TargetIsIllusion:     m.GetIsTargetIllusion(),
					TargetIsBuilding:     m.GetIsTargetBuilding(),
					TargetIsSelf:         m.GetTargetIsSelf(),
					AtNightTime:          m.GetAtNightTime(),
					IsUltimateAbility:    copyBool(m.IsUltimateAbility),
					SpellGeneratedAttack: copyBool(m.SpellGeneratedAttack),
					VisibleToRadiant:     copyBool(m.IsVisibleRadiant),
					VisibleToDire:        copyBool(m.IsVisibleDire),
					BuildingType:         copyUint32(m.BuildingType),
					SpellEvaded:          copyBool(m.SpellEvaded),
					LongRangeKill:        copyBool(m.LongRangeKill),
					effectiveTicks:       c.clock.effectiveTicks(),
					rawTimestamp:         float64(m.GetTimestamp()),
				})
				return nil
			}
			// SPEC-0045 §A.2. `target_name` is the BEARER and `attacker_name`
			// the SOURCE — read off the census, where `is_target_hero` and
			// `target_team` travel with `target_name`, not assumed from the
			// damage entry above.
			if event, isModifier := modifierEventName(m.GetType()); isModifier {
				c.modifierEvents = append(c.modifierEvents, ModifierEvent{
					Event:                    event,
					Modifier:                 c.name(m.GetInflictorName()),
					BearerUnit:               c.name(m.GetTargetName()),
					SourceUnit:               c.name(m.GetAttackerName()),
					BearerTeam:               m.GetTargetTeam(),
					SourceTeam:               m.GetAttackerTeam(),
					Health:                   m.GetHealth(),
					BearerIsHero:             m.GetIsTargetHero(),
					BearerIsIllusion:         m.GetIsTargetIllusion(),
					BearerIsSelf:             m.GetTargetIsSelf(),
					SourceIsHero:             m.GetIsAttackerHero(),
					SourceIsIllusion:         m.GetIsAttackerIllusion(),
					HiddenModifier:           m.GetHiddenModifier(),
					ModifierHidden:           m.GetModifierHidden(),
					StackCount:               m.GetStackCount(),
					ModifierAbility:          optionalName(m.ModifierAbility, c.name),
					DamageSource:             optionalName(m.DamageSourceName, c.name),
					ModifierDuration:         copyFloat32(m.ModifierDuration),
					StunDuration:             copyFloat32(m.StunDuration),
					SlowDuration:             copyFloat32(m.SlowDuration),
					ModifierElapsedDuration:  copyFloat32(m.ModifierElapsedDuration),
					ModifierPurged:           copyBool(m.ModifierPurged),
					ModifierPurgeAbility:     optionalName(m.ModifierPurgeAbility, c.name),
					ModifierPurgeNPC:         optionalName(m.ModifierPurgeNpc, c.name),
					ModifierPurgedDuration:   copyFloat32(m.ModifierPurgedDuration),
					SilenceModifier:          copyBool(m.SilenceModifier),
					RootModifier:             copyBool(m.RootModifier),
					InvisibilityModifier:     copyBool(m.InvisibilityModifier),
					ArmorDebuffModifier:      copyBool(m.ArmorDebuffModifier),
					MotionControllerModifier: copyBool(m.MotionControllerModifier),
					AuraModifier:             copyBool(m.AuraModifier),
					NoPhysicalDamageModifier: copyBool(m.NoPhysicalDamageModifier),
					VisibleToRadiant:         copyBool(m.IsVisibleRadiant),
					VisibleToDire:            copyBool(m.IsVisibleDire),
					NeutralCampTeam:          copyUint32(m.NeutralCampTeam),
					NeutralCampType:          copyUint32(m.NeutralCampType),
					UnitStatusLabel:          copyUint32(m.UnitStatusLabel),
					effectiveTicks:           c.clock.effectiveTicks(),
					rawTimestamp:             float64(m.GetTimestamp()),
				})
				return nil
			}
			// SPEC-0086, D-13 part 1 (01.3-08). Eleven sibling branches, each
			// testing the type and nothing else — no conjunction, no hero
			// flag, no team test. combatlogfloor.go's package comment names
			// the ONLY admissible source for every field each constructor
			// reads: docs/generated/replay-schema.json.
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_HEAL {
				c.heals = append(c.heals, newHealEvent(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_ABILITY {
				c.abilityCasts = append(c.abilityCasts, newAbilityCast(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_ABILITY_TRIGGER {
				c.abilityTriggers = append(c.abilityTriggers, newAbilityTrigger(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_CRITICAL_DAMAGE {
				c.criticalDamage = append(c.criticalDamage, newCriticalDamage(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_PLAYERSTATS {
				c.playerStats = append(c.playerStats, newPlayerStatsEvent(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_TEAM_BUILDING_KILL {
				c.teamBuildingKills = append(c.teamBuildingKills, newTeamBuildingKill(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_KILLSTREAK {
				c.killStreaks = append(c.killStreaks, newKillStreak(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_MULTIKILL {
				c.multiKills = append(c.multiKills, newMultiKill(m, c.name, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_BUYBACK {
				c.buybacks = append(c.buybacks, newBuyback(m, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_FIRST_BLOOD {
				c.firstBloods = append(c.firstBloods, newFirstBlood(m, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() == dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_GAME_STATE {
				c.gameStates = append(c.gameStates, newGameStateEvent(m, c.clock.effectiveTicks()))
				return nil
			}
			if m.GetType() != dota.DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_DEATH {
				return nil
			}
			// ANY killer of a non-hero, non-building unit — the attacker filter
			// used to be `is_attacker_hero` and that flag is measured to be the
			// wrong question. A hero's summons last-hit for them and Valve
			// credits the player, but the log does NOT flag those entries: on
			// match 8919981737 the Wraith King's skeletons take 82 kills and
			// Invoker's forged spirits 5, none of them hero-flagged, and the
			// corpus-wide cost was 76 hero-matches missing 25+ last hits.
			//
			// Everything is buffered and the OWNER decides what survives
			// (attributeOwned); a lane creep killing a lane creep resolves to
			// nobody and never reaches the output. Illusions are KEPT and
			// flagged: an illusion's last hit credits its owner in Dota, so
			// dropping them here would undercount before anything measured
			// whether STRATZ counts them.
			// A hero target is the OTHER stream, not a discard (SPEC-0041).
			// Same pass, same clock: a second manta pass would double a
			// per-match cost the acquisition loop pays once per replay.
			if m.GetIsTargetHero() {
				// SPEC-0086 Task 1 (01.3-09). Population only — every field this
				// DEATH entry carries, in the struct's own victim/killer/blow/
				// context order. The branch's condition and the two flags this
				// file has warned about four times over (`is_attacker_hero`,
				// `is_target_hero`) are still never consulted as a filter here —
				// they are read once, above, to decide which STREAM a death joins,
				// and are otherwise banked as data like everything else below.
				c.heroDeaths = append(c.heroDeaths, HeroDeath{
					TimeSeconds:  float64(m.GetTimestamp()) - c.clock.startTime,
					ClockSeconds: c.clock.matchClock(),

					VictimUnit:       c.name(m.GetTargetName()),
					VictimTeam:       m.GetTargetTeam(),
					VictimIsHero:     m.GetIsTargetHero(),
					VictimIsIllusion: m.GetIsTargetIllusion(),
					VictimIsBuilding: m.GetIsTargetBuilding(),

					KillerTeam:       m.GetAttackerTeam(),
					KillerUnit:       c.name(m.GetAttackerName()),
					KillerIsHero:     m.GetIsAttackerHero(),
					KillerIsIllusion: m.GetIsAttackerIllusion(),

					Value:                m.GetValue(),
					Health:               m.GetHealth(),
					Networth:             m.GetNetworth(),
					LastHits:             m.GetLastHits(),
					DamageType:           m.GetDamageType(),
					DamageCategory:       m.GetDamageCategory(),
					DamageSource:         c.name(m.GetDamageSourceName()),
					TargetSource:         c.name(m.GetTargetSourceName()),
					Inflictor:            optionalName(m.InflictorName, c.name),
					IsUltimateAbility:    copyBool(m.IsUltimateAbility),
					SpellGeneratedAttack: copyBool(m.SpellGeneratedAttack),
					LongRangeKill:        copyBool(m.LongRangeKill),

					TargetIsSelf:        m.GetTargetIsSelf(),
					AtNightTime:         m.GetAtNightTime(),
					AttackerHasScepter:  m.GetAttackerHasScepter(),
					WillReincarnate:     m.GetWillReincarnate(),
					EventLocation:       m.GetEventLocation(),
					VisibleToRadiant:    copyBool(m.IsVisibleRadiant),
					VisibleToDire:       copyBool(m.IsVisibleDire),
					NeutralCampTeam:     copyUint32(m.NeutralCampTeam),
					NeutralCampType:     copyUint32(m.NeutralCampType),
					BuildingType:        copyUint32(m.BuildingType),
					TotalUnitDeathCount: copyUint32(m.TotalUnitDeathCount),
					TimestampRaw:        float64(m.GetTimestampRaw()),
				})
				return nil
			}
			if m.GetIsTargetBuilding() {
				return nil
			}
			c.deaths = append(c.deaths, CreepDeath{
				TimeSeconds:        float64(m.GetTimestamp()) - c.clock.startTime,
				ClockSeconds:       c.clock.matchClock(),
				Target:             c.name(m.GetTargetName()),
				AttackerIsIllusion: m.GetIsAttackerIllusion(),
				IsDeny:             m.GetAttackerTeam() == m.GetTargetTeam(),
				Value:              m.GetValue(),
				LastHits:           m.GetLastHits(),
				EventLocation:      m.GetEventLocation(),
				NeutralCampType:    m.GetNeutralCampType(),
				attacker:           c.name(m.GetAttackerName()),
				attackerTeam:       m.GetAttackerTeam(),
				attackerIsHero:     m.GetIsAttackerHero(),
			})
			return nil
		})
}

func (c *creepCollector) name(index uint32) string {
	return combatLogName(c.parser, index)
}

// combatLogName resolves a combat-log name index against the replay's own
// string table.
//
// One copy, because there were three character-for-character identical ones —
// here, in combatlog.go and in units.go — and the two diagnostic copies are
// exactly the ones that would go stale unnoticed: nothing runs them, so a
// changed table name would be discovered in production and not in a dump.
//
// The `<unresolved N>` form is deliberate and is not an error: it reaches
// `formatUnresolved`, whose output lands in a run log an operator reads, so
// the index has to survive into the message it is diagnosed from.
func combatLogName(parser *manta.Parser, index uint32) string {
	if s, ok := parser.LookupStringByIndex(combatLogNames, int32(index)); ok {
		return s
	}
	return fmt.Sprintf("<unresolved %d>", index)
}

// ErrCreepDeathsUnavailable means the positions are sound but the creep-death
// stream could not be attributed, so the caller must publish the first and
// withhold the second. Sentinel rather than a plain error because the two
// outcomes have to be told apart three layers up, where a failed parse and a
// partial one are handled completely differently.
var ErrCreepDeathsUnavailable = errors.New("creep deaths unavailable")

// probe resolves attacker heroIds against the replay's own hero map and
// returns the DISTINCT attacker names that did not resolve, with their counts.
//
// Separate from flush so nothing is emitted until the whole stream is known to
// be attributable: half a stream is worse than none, because the alignment
// §F builds on it would silently mistake a missing event for a shifted one.
// Named rather than merely counted because the name is the whole diagnosis —
// it says which unit the log calls an attacking hero that PlayerResource never
// listed (measured: `npc_dota_lone_druid_bear1`). What is left after
// attributeOwned has had its turn is what stays unresolved.
func (c *creepCollector) probe(byName map[string]int32) map[string]int {
	for i := range c.deaths {
		c.deaths[i].AttackerHeroID = byName[normalizeUnitName(c.deaths[i].attacker)]
	}
	return c.unattributedHeroes()
}

// unattributedHeroes lists the attackers the LOG calls heroes that nothing has
// been able to place, with their counts — the only kind of leftover that
// withholds the stream.
func (c *creepCollector) unattributedHeroes() map[string]int {
	unresolved := map[string]int{}
	for _, death := range c.deaths {
		if death.AttackerHeroID == 0 && death.attackerIsHero {
			unresolved[death.attacker]++
		}
	}
	return unresolved
}

// unitKey is the unit that made a kill: a NAME IS NOT ENOUGH. Measured on match
// 8919981737 — `npc_dota_wraith_king_skeleton_warrior` appears on team 3 (the
// Wraith King's) and team 2 (Rubick's, after stealing the ability) in the same
// game, and `npc_dota_neutral_enraged_wildkin` appears as both wild (team 4)
// and dominated (team 2). Attributing by name would merge two different units.
type unitKey struct {
	name string
	team uint32
}

// attributeOwned assigns every unresolved killer to the hero who owns it, by
// combining the TWO sources that each hold half the answer.
//
// Neither half is enough, which is why both are here (measured 2026-08-05 on
// match 8849297323):
//
//   - The ENTITY stream knows who owns non-hero units, but NOT what the combat
//     log calls them: a unit's `npc_dota_*` key is on no entity property and in
//     no string table. And it is not unique on its own — that match has TWO
//     Radiant heroes owning units (Lone Druid's bear, Shadow Shaman's wards).
//   - The COMBAT LOG knows the name, and its `last_hits` counter is the
//     OWNER's, not the unit's: `npc_dota_hero_lone_druid` has 111 events but a
//     counter reaching 396, and `npc_dota_lone_druid_bear1` supplies exactly the
//     285 in between. No other hero has a deficit of that shape.
//
// So the entity stream proposes the candidates and Valve's own counter picks
// one. **Exactly one survivor or nothing** — two heroes whose counters both
// admit the events is an ambiguity, and those events are left unattributed.
//
// DECIDE, THEN APPLY, over keys in sorted order. Neither is decoration: the
// candidate test reads `AttackerHeroID`, so resolving one unit before testing
// the next would fold its events into its owner's sequence and make the outcome
// a function of Go's randomized map order. One replay must parse to the same
// bytes twice.
func (c *creepCollector) attributeOwned(
	owned []OwnedUnit,
	teamOf map[int32]uint32,
) {
	resolved := map[unitKey]int32{}
	for _, key := range c.unresolvedUnits() {
		survivors := make([]int32, 0, 2)
		for _, heroID := range ownersOnTeam(owned, key.team, teamOf) {
			if c.counterAdmits(heroID, key) {
				survivors = append(survivors, heroID)
			}
		}
		if len(survivors) == 1 {
			resolved[key] = survivors[0]
		}
	}
	// Kept for the hero-death stream, which reuses this audited join rather
	// than deriving a second owner map of its own (SPEC-0041).
	c.ownedBy = resolved
	for i := range c.deaths {
		if c.deaths[i].AttackerHeroID != 0 {
			continue
		}
		key := unitKey{c.deaths[i].attacker, c.deaths[i].attackerTeam}
		if hero, ok := resolved[key]; ok {
			c.deaths[i].AttackerHeroID = hero
			c.deaths[i].AttackerUnit = key.name
		}
	}
}

// unresolvedUnits lists the (name, team) pairs worth testing, in a fixed order.
//
// **A pair qualifies only if some event of it reports a non-zero last-hit
// counter**, and that is a measurement rather than an optimisation: on match
// 8919981737 every lane creep, tower, siege unit, the fountain and every WILD
// neutral carry `last_hits = 0` on every entry, while an owned unit carries its
// owner's running count — forged spirits 27..56, a dominated mud golem 140..142,
// Wraith King skeletons 25..239. A unit that never reports a counter cannot be
// reading one, so testing it could only ever admit it vacuously.
func (c *creepCollector) unresolvedUnits() []unitKey {
	reportsCounter := map[unitKey]bool{}
	for _, death := range c.deaths {
		if death.AttackerHeroID != 0 {
			continue
		}
		key := unitKey{death.attacker, death.attackerTeam}
		reportsCounter[key] = reportsCounter[key] || death.LastHits > 0
	}
	keys := make([]unitKey, 0, len(reportsCounter))
	for key, reports := range reportsCounter {
		if reports {
			keys = append(keys, key)
		}
	}
	sort.Slice(keys, func(i, j int) bool {
		if keys[i].name != keys[j].name {
			return keys[i].name < keys[j].name
		}
		return keys[i].team < keys[j].team
	})
	return keys
}

// counterAdmits asks whether `hero` and `name` can be reading ONE last-hit
// counter: merged in combat-log order the values may never fall, and two
// non-denies may never report the same value, because each last hit advances
// the counter by one and a deny leaves it alone.
//
// Gaps are allowed on purpose. The counter runs ahead of our stream by 2–8 on
// most heroes even with nothing owned (measured across the ten of match
// 8849297323), because kills our filters drop still advance it. A test that
// demanded equality would fail on every hero; a test that forbids going
// BACKWARDS is what distinguishes one counter from two interleaved ones.
//
// **What this proves is "these CAN be one counter", not "these ARE".** A
// candidate whose own events all fall before the unit's and stay below its
// first value is admitted vacuously — nothing contradicts it. Pinned by a test
// rather than fixed, and the reasoning is worth keeping: the only failure it
// can produce is an extra survivor, which makes the stream WITHHELD. Bounding
// the gap would turn that into a calibrated threshold with no corpus behind it,
// and a bound tight enough to reject the vacuous candidate could also reject
// the true owner — trading a visible gap for a wrong attribution nothing
// downstream could catch. The refusal direction is the one to keep.
func (c *creepCollector) counterAdmits(hero int32, key unitKey) bool {
	var previous uint32
	started := false
	for _, death := range c.deaths {
		mine := death.AttackerHeroID == hero ||
			(death.AttackerHeroID == 0 && death.attacker == key.name &&
				death.attackerTeam == key.team)
		if !mine {
			continue
		}
		if started {
			if death.LastHits < previous {
				return false
			}
			if !death.IsDeny && death.LastHits == previous {
				return false
			}
		}
		previous, started = death.LastHits, true
	}
	return true
}

// flush emits the ATTRIBUTED deaths in combat-log order.
//
// The buffer holds every non-hero, non-building death of the match, most of
// which are creeps killing creeps and belong to nobody. Dropping them here
// rather than at collection time is what lets ownership decide: which killers
// are a player's is not knowable until the entity stream is complete.
func (c *creepCollector) flush(emit func(CreepDeath) error) error {
	for _, death := range c.deaths {
		if death.AttackerHeroID == 0 {
			continue
		}
		if err := emit(death); err != nil {
			return err
		}
	}
	return nil
}

// formatUnresolved renders the diagnosis deterministically: `name×count`,
// sorted, so two runs of the same replay produce the same message.
func formatUnresolved(unresolved map[string]int) string {
	names := make([]string, 0, len(unresolved))
	total := 0
	for name, count := range unresolved {
		names = append(names, fmt.Sprintf("%s×%d", name, count))
		total += count
	}
	sort.Strings(names)
	return fmt.Sprintf("%d creep death(s) name an attacker that matched no "+
		"hero of this match: %s", total, strings.Join(names, ", "))
}

// heroIDByName maps the combat log's hero unit names onto the heroIds
// PlayerResource reported, using nothing but this replay: entity class
// `CDOTA_Unit_Hero_DoomBringer` and log name `npc_dota_hero_doom_bringer` are
// two spellings of one Valve unit key, so both normalize to `doombringer`.
//
// Deriving the map instead of shipping a hero table is the point — §F's whole
// claim is that the decode comes from Valve's own data, and a hero table
// bought elsewhere would put an unverified source back in the middle of it.
func heroIDByName(classes [playerSlots]string, ids [playerSlots]int32) map[string]int32 {
	byName := make(map[string]int32, playerSlots)
	for p := 0; p < playerSlots; p++ {
		if classes[p] == "" || ids[p] <= 0 {
			continue
		}
		byName[normalizeUnitName(classes[p])] = ids[p]
	}
	return byName
}

// normalizeUnitName reduces either spelling of a unit key to its bare letters
// and digits: the two differ by a prefix, by case and by underscores, and by
// nothing else.
func normalizeUnitName(name string) string {
	name = strings.TrimPrefix(name, "CDOTA_Unit_Hero_")
	name = strings.TrimPrefix(name, "npc_dota_hero_")
	var b strings.Builder
	for _, r := range strings.ToLower(name) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	return b.String()
}
