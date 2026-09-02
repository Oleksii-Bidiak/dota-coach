// replay-parser — the SPEC-0033 Stage 1 CLI, shape pinned by the spec:
//
//	replay-parser <file.dem|file.dem.bz2> --out positions.jsonl
//	      [--creeps-out creeps.jsonl] [--deaths-out deaths.jsonl]
//	      [--items-out items.jsonl] [--item-uses-out item-uses.jsonl]
//	      [--damage-out damage.jsonl] [--modifiers-out modifiers.jsonl]
//	      [--ranks-out ranks.jsonl] [--gold-lost-out gold-lost.jsonl]
//	      [--resources-out resources.jsonl] [--item-state-out item-state.jsonl]
//	      [--item-state-descriptors-out item-state-descriptors.jsonl]
//	      [--owned-unit-samples-out owned-unit-samples.jsonl]
//	      [--census-out census.json]
//	      [--match-metadata-out match-metadata.jsonl]
//	      [--game-events-out game-events.jsonl]
//	      [--heal-out heal.jsonl] [--ability-out ability.jsonl]
//	      [--ability-trigger-out ability-trigger.jsonl]
//	      [--critical-damage-out critical-damage.jsonl]
//	      [--player-stats-out player-stats.jsonl]
//	      [--team-building-kill-out team-building-kill.jsonl]
//	      [--killstreak-out killstreak.jsonl] [--multikill-out multikill.jsonl]
//	      [--buyback-out buyback.jsonl] [--first-blood-out first-blood.jsonl]
//	      [--game-state-out game-state.jsonl]
//	replay-parser <file> --dump   # print the property names this build uses
//	replay-parser <file> --dump-units[=ClassSubstring]   # who owns what
//	replay-parser <file> --dump-gold                     # one line per GOLD entry
//	replay-parser <file> --dump-cooldowns[=ClassSubstring]
//	                                # one line per CHANGE of an ability's or
//	                                # item's cooldown state (Phase 1.1 §A)
//
// Emits one JSON line per alive hero per second of match clock,
// {timeSeconds, heroId, x, y}, normalized to the STRATZ playback grid, and —
// with --creeps-out — one line per hero-credited creep death (SPEC-0037 §F),
// and with --deaths-out one line per HERO death with its killer named, even
// when the killer is not a hero (SPEC-0041), and with --items-out /
// --item-uses-out one line per item BOUGHT (SPEC-0042) and per item USED
// (SPEC-0044) — two different events, and only the second says a player had
// the item — and with --damage-out / --modifiers-out the two largest families
// in the log verbatim (SPEC-0045), which together say what STATE a hero was in
// when damage landed, and with --ranks-out one line per occupied
// `m_vecPlayerData` slot carrying that player's `m_iRankTier` (SPEC-0050 — the
// only stream here that comes from entity state rather than the combat log),
// and with --gold-lost-out one line per positive step of a player's
// `m_iGoldLostToDeath` — the steps verbatim, never the per-death deltas, so the
// ±5 s alignment stays revisable long after the replay is gone (SPEC-0067),
// and with --resources-out one line per ALIVE hero per second carrying that
// hero's own `m_iHealth`/`m_iMaxHealth` — the third stream read off entity
// state, and the first that rides the position stream's own cadence rather
// than the combat log's (Phase 1.1 Tier A), and with
// --item-state-descriptors-out the STATIC half of the possession stream —
// one row per DISTINCT (hero, slot, class, level, manaCost, cooldownLength,
// owner) tuple, minted once and referenced by `ref` from every item-state
// sample that needs it (SPEC-0085, 01.3-06). Passing --item-state-out without
// this flag is refused: a sample's refs would resolve to nothing, and with
// --owned-unit-samples-out one line per ALIVE hero per second naming which
// specific unit(s), by identity, that hero currently owns — the time-aware
// sibling of the aggregate --dump-units census, off the SAME per-second
// cadence as --resources-out and --item-state-out (SPEC-0086 Task 2,
// 01.3-09). Not named --owned-units-out: that flag-shaped name already
// belongs to the STDOUT `owned-units: ` marker for the aggregate, which is
// unchanged and stays findable. And with
// --heal-out / --ability-out / --ability-trigger-out / --critical-damage-out /
// --player-stats-out / --team-building-kill-out / --killstreak-out /
// --multikill-out / --buyback-out / --first-blood-out / --game-state-out the
// eleven SPEC-0086 read-floor combat-log types — `HEAL`, `ABILITY`,
// `ABILITY_TRIGGER`, `CRITICAL_DAMAGE`, `PLAYERSTATS`, `TEAM_BUILDING_KILL`,
// `KILLSTREAK`, `MULTIKILL`, `BUYBACK`, `FIRST_BLOOD`, `GAME_STATE` — every
// field of each, banked and read by nobody yet (01.3-08). And with
// --census-out the same document --census-json prints, folded onto this
// SAME pass instead of a second read of the stream (Task 1, 01.3-10, D-10)
// — the accumulated inventory this feeds is
// docs/generated/replay-inventory-combatlog.json. And with
// --match-metadata-out ten typed rows per replay — one per player, both
// teams — decoded from `OnCDOTAMatchMetadataFile`, the Dota client's own
// post-match scoreboard (Phase 1.5, 01.5-02, D-01/D-04): the FIRST stream
// out of the MESSAGE layer rather than the combat log, keyed by match and
// player where the message census (`--census-messages`) carries no
// per-instance key at all. And with --game-events-out one line per
// CMsgSource1LegacyGameEvent fire, resolved to a NAMED key bag through the
// replay's OWN runtime descriptor table (Phase 1.5, 01.5-04, D-02) — 364
// event names declared by the replay itself, none of them known to a
// compiled proto, so the key SET is dynamic per event rather than a fixed
// Go struct. The second stream out of the MESSAGE layer, joining the same
// MessageSinks struct --match-metadata-out already opened.
// All twenty-six streams (positions plus the twenty-five optional sinks
// above) come out of ONE manta pass.
// One binary, no server, no network (fair-play reviewed; see README).
package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"dotacoach/replay-parser/internal/dem"
	"dotacoach/replay-parser/internal/parse"
)

// floorPaths collects the eleven SPEC-0086 read-floor output paths into ONE
// struct so `run`'s signature grows by ONE parameter rather than eleven — it
// already carries twenty-three (01.3-08).
type floorPaths struct {
	healOut, abilityOut, abilityTriggerOut, criticalDamageOut string
	playerStatsOut, teamBuildingKillOut, killStreakOut        string
	multiKillOut, buybackOut, firstBloodOut, gameStateOut     string
}

func main() {
	var file, out, creepsOut, deathsOut, itemsOut, itemUsesOut, dumpUnits string
	var damageOut, modifiersOut, ranksOut, goldLostOut, resourcesOut, itemStateOut string
	var itemStateDescriptorsOut string
	var ownedUnitSamplesOut string
	// Task 1 (01.3-10, D-10). The folded census sink, sibling of the other
	// --*-out flags; --census-json (the standalone dump) is untouched.
	var censusOut string
	// 01.5-02 (D-01). The message-layer sink — the Dota client's own
	// post-match scoreboard, one row per player. Sibling of censusOut, not
	// of floorPaths: it is not one of the eleven SPEC-0086 combat-log
	// types, it is the first stream out of the MESSAGE layer.
	var matchMetadataOut string
	// 01.5-04 (D-02). The second message-layer sink — the dynamic
	// game-events key bag. Sibling of matchMetadataOut, not of floorPaths,
	// for the identical reason.
	var gameEventsOut string
	var floor floorPaths
	var census, cooldownFocus string
	// Task 2 (01.3-11, D-03). Defaults to "adaptive" — the shipped default
	// for every entity census — and is resolved to a parse.censusKeyUnionMode
	// by parse.ParseCensusKeyUnionMode inside run(), which refuses an
	// unrecognised value rather than silently falling back.
	censusKeyUnion := "adaptive"
	// Task 4 (01.3-11, D-03). Empty by default — an unscoped `--census-json`
	// run, unchanged from before this flag existed.
	var censusFocus string
	// Task 2 (01.3-12, D-04). Opt-in layer 3, OFF by default — composes
	// with --census-json exactly like --census-focus (no side effect of
	// its own, mutually exclusive with nothing).
	var censusMessages bool
	var hasCensus, censusLog, censusJSON bool
	var dump, dumpClock, dumpCombatLog, dumpGold, dumpCooldowns bool
	// Parsed by hand: the spec pins `replay-parser <file> --out x.jsonl`,
	// and Go's flag package stops at the first positional argument.
	args := os.Args[1:]
	for i := 0; i < len(args); i++ {
		switch a := args[i]; {
		case a == "--dump":
			dump = true
		case a == "--dump-clock":
			dump = true
			dumpClock = true
		case a == "--dump-combatlog":
			dump = true
			dumpCombatLog = true
		case a == "--dump-gold":
			dump = true
			dumpGold = true
		case a == "--census-combatlog":
			dump = true
			censusLog = true
		case a == "--census-json":
			dump = true
			censusJSON = true
		case strings.HasPrefix(a, "--census-entities"):
			dump = true
			hasCensus = true
			// `--census-entities` censuses every class and prints the full key
			// list for the three the extractor uses; `=Item` also prints it for
			// every class whose name contains "Item".
			if value, found := strings.CutPrefix(a, "--census-entities="); found {
				census = value
			}
		// Task 2 (01.3-11, D-03). --census-key-union=sampled|adaptive|exhaustive,
		// beside --census-entities/--census-json. `exhaustive` calls Map() on
		// EVERY entity update — millions per match, each allocating — and is a
		// MEASUREMENT mode, never one anything routine runs in; if it does not
		// finish inside a wall clock the operator is willing to spend, narrow
		// the run first with --census-entities=<substring> to see which
		// classes are expensive. Rejected values are refused in run(), not
		// silently defaulted.
		case strings.HasPrefix(a, "--census-key-union="):
			censusKeyUnion = strings.TrimPrefix(a, "--census-key-union=")
		// Task 4 (01.3-11, D-03). Scopes a `--census-json` run's ENTITY
		// COLLECTION (not only what a text census prints) to the classes
		// `censusMatches` selects for this substring — the fallback
		// `CensusJSON`'s own doc comment describes for an exhaustive pass
		// that does not finish inside a wall clock an operator is willing
		// to spend. Distinct from `--census-entities=`, which triggers the
		// TEXT dump (`hasCensus`) and is mutually exclusive with
		// `--census-json` in the dispatch below; `--census-focus` carries
		// no such side effect and composes with `--census-json` directly.
		case strings.HasPrefix(a, "--census-focus="):
			censusFocus = strings.TrimPrefix(a, "--census-focus=")
		// Task 2 (01.3-12, D-04). Layer 3, opt-in and OFF by default: when
		// set, registers manta's 282 message callbacks plus the two
		// game-event registrations on the SAME --census-json pass. Never
		// set on Extract's production path (no --census-out equivalent
		// exists for this flag, deliberately).
		case a == "--census-messages":
			censusMessages = true
		case strings.HasPrefix(a, "--dump-cooldowns"):
			dump = true
			dumpCooldowns = true
			// `--dump-cooldowns` alone watches every ability and item class;
			// `--dump-cooldowns=BlinkDagger` narrows to the classes whose name
			// contains that substring. An empty value stays "every class",
			// which is what an operator who typed a trailing `=` meant.
			if value, found := strings.CutPrefix(a, "--dump-cooldowns="); found {
				cooldownFocus = value
			}
		case strings.HasPrefix(a, "--dump-units"):
			dump = true
			// `--dump-units` alone censuses every non-hero unit class;
			// `--dump-units=SpiritBear` also dumps that class in full.
			dumpUnits = "all"
			// An empty value (`--dump-units=`) stays "all" rather than
			// becoming "", which would fall through to the generic --dump.
			if value, found := strings.CutPrefix(a, "--dump-units="); found &&
				value != "" {
				dumpUnits = value
			}
		case a == "--out":
			i++
			if i >= len(args) {
				usage()
			}
			out = args[i]
		case strings.HasPrefix(a, "--out="):
			out = strings.TrimPrefix(a, "--out=")
		case a == "--creeps-out":
			i++
			if i >= len(args) {
				usage()
			}
			creepsOut = args[i]
		case strings.HasPrefix(a, "--creeps-out="):
			creepsOut = strings.TrimPrefix(a, "--creeps-out=")
		case a == "--deaths-out":
			i++
			if i >= len(args) {
				usage()
			}
			deathsOut = args[i]
		case strings.HasPrefix(a, "--deaths-out="):
			deathsOut = strings.TrimPrefix(a, "--deaths-out=")
		case a == "--items-out":
			i++
			if i >= len(args) {
				usage()
			}
			itemsOut = args[i]
		case strings.HasPrefix(a, "--items-out="):
			itemsOut = strings.TrimPrefix(a, "--items-out=")
		case a == "--item-uses-out":
			i++
			if i >= len(args) {
				usage()
			}
			itemUsesOut = args[i]
		case strings.HasPrefix(a, "--item-uses-out="):
			itemUsesOut = strings.TrimPrefix(a, "--item-uses-out=")
		case a == "--damage-out":
			i++
			if i >= len(args) {
				usage()
			}
			damageOut = args[i]
		case strings.HasPrefix(a, "--damage-out="):
			damageOut = strings.TrimPrefix(a, "--damage-out=")
		case a == "--modifiers-out":
			i++
			if i >= len(args) {
				usage()
			}
			modifiersOut = args[i]
		case strings.HasPrefix(a, "--modifiers-out="):
			modifiersOut = strings.TrimPrefix(a, "--modifiers-out=")
		case a == "--ranks-out":
			i++
			if i >= len(args) {
				usage()
			}
			ranksOut = args[i]
		case strings.HasPrefix(a, "--ranks-out="):
			ranksOut = strings.TrimPrefix(a, "--ranks-out=")
		case a == "--gold-lost-out":
			i++
			if i >= len(args) {
				usage()
			}
			goldLostOut = args[i]
		case strings.HasPrefix(a, "--gold-lost-out="):
			goldLostOut = strings.TrimPrefix(a, "--gold-lost-out=")
		case a == "--resources-out":
			i++
			if i >= len(args) {
				usage()
			}
			resourcesOut = args[i]
		case strings.HasPrefix(a, "--resources-out="):
			resourcesOut = strings.TrimPrefix(a, "--resources-out=")
		case a == "--item-state-out":
			i++
			if i >= len(args) {
				usage()
			}
			itemStateOut = args[i]
		case strings.HasPrefix(a, "--item-state-out="):
			itemStateOut = strings.TrimPrefix(a, "--item-state-out=")
		case a == "--item-state-descriptors-out":
			i++
			if i >= len(args) {
				usage()
			}
			itemStateDescriptorsOut = args[i]
		case strings.HasPrefix(a, "--item-state-descriptors-out="):
			itemStateDescriptorsOut = strings.TrimPrefix(a, "--item-state-descriptors-out=")
		// SPEC-0086 Task 2 (01.3-09). Deliberately NOT --owned-units-out:
		// that name already belongs to the aggregate's STDOUT marker.
		case a == "--owned-unit-samples-out":
			i++
			if i >= len(args) {
				usage()
			}
			ownedUnitSamplesOut = args[i]
		case strings.HasPrefix(a, "--owned-unit-samples-out="):
			ownedUnitSamplesOut = strings.TrimPrefix(a, "--owned-unit-samples-out=")
		// Task 1 (01.3-10, D-10). Parsed exactly like --item-state-out.
		case a == "--census-out":
			i++
			if i >= len(args) {
				usage()
			}
			censusOut = args[i]
		case strings.HasPrefix(a, "--census-out="):
			censusOut = strings.TrimPrefix(a, "--census-out=")
		// 01.5-02 (D-01). Parsed exactly like --census-out.
		case a == "--match-metadata-out":
			i++
			if i >= len(args) {
				usage()
			}
			matchMetadataOut = args[i]
		case strings.HasPrefix(a, "--match-metadata-out="):
			matchMetadataOut = strings.TrimPrefix(a, "--match-metadata-out=")
		// 01.5-04 (D-02). Parsed exactly like --match-metadata-out.
		case a == "--game-events-out":
			i++
			if i >= len(args) {
				usage()
			}
			gameEventsOut = args[i]
		case strings.HasPrefix(a, "--game-events-out="):
			gameEventsOut = strings.TrimPrefix(a, "--game-events-out=")
		// SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor flags, in
		// both shapes the loop above already parses.
		case a == "--heal-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.healOut = args[i]
		case strings.HasPrefix(a, "--heal-out="):
			floor.healOut = strings.TrimPrefix(a, "--heal-out=")
		case a == "--ability-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.abilityOut = args[i]
		case strings.HasPrefix(a, "--ability-out="):
			floor.abilityOut = strings.TrimPrefix(a, "--ability-out=")
		case a == "--ability-trigger-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.abilityTriggerOut = args[i]
		case strings.HasPrefix(a, "--ability-trigger-out="):
			floor.abilityTriggerOut = strings.TrimPrefix(a, "--ability-trigger-out=")
		case a == "--critical-damage-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.criticalDamageOut = args[i]
		case strings.HasPrefix(a, "--critical-damage-out="):
			floor.criticalDamageOut = strings.TrimPrefix(a, "--critical-damage-out=")
		case a == "--player-stats-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.playerStatsOut = args[i]
		case strings.HasPrefix(a, "--player-stats-out="):
			floor.playerStatsOut = strings.TrimPrefix(a, "--player-stats-out=")
		case a == "--team-building-kill-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.teamBuildingKillOut = args[i]
		case strings.HasPrefix(a, "--team-building-kill-out="):
			floor.teamBuildingKillOut = strings.TrimPrefix(a, "--team-building-kill-out=")
		case a == "--killstreak-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.killStreakOut = args[i]
		case strings.HasPrefix(a, "--killstreak-out="):
			floor.killStreakOut = strings.TrimPrefix(a, "--killstreak-out=")
		case a == "--multikill-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.multiKillOut = args[i]
		case strings.HasPrefix(a, "--multikill-out="):
			floor.multiKillOut = strings.TrimPrefix(a, "--multikill-out=")
		case a == "--buyback-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.buybackOut = args[i]
		case strings.HasPrefix(a, "--buyback-out="):
			floor.buybackOut = strings.TrimPrefix(a, "--buyback-out=")
		case a == "--first-blood-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.firstBloodOut = args[i]
		case strings.HasPrefix(a, "--first-blood-out="):
			floor.firstBloodOut = strings.TrimPrefix(a, "--first-blood-out=")
		case a == "--game-state-out":
			i++
			if i >= len(args) {
				usage()
			}
			floor.gameStateOut = args[i]
		case strings.HasPrefix(a, "--game-state-out="):
			floor.gameStateOut = strings.TrimPrefix(a, "--game-state-out=")
		case strings.HasPrefix(a, "-"):
			usage()
		case file == "":
			file = a
		default:
			usage()
		}
	}
	if file == "" || (out == "" && !dump) {
		usage()
	}
	if err := run(file, out, creepsOut, deathsOut, itemsOut, itemUsesOut, damageOut, modifiersOut, ranksOut, goldLostOut, resourcesOut, itemStateOut, itemStateDescriptorsOut, ownedUnitSamplesOut, censusOut, matchMetadataOut, gameEventsOut, floor, dumpUnits, census, cooldownFocus, censusKeyUnion, censusFocus, dump, hasCensus, censusLog, censusJSON, censusMessages, dumpClock, dumpCombatLog, dumpGold, dumpCooldowns); err != nil {
		fmt.Fprintf(os.Stderr, "replay-parser: %v\n", err)
		os.Exit(1)
	}
}

// Marker line for "positions are sound, creep deaths could not be attributed".
//
// On STDOUT and with exit code 0, which is not a style choice: this binary runs
// through `go run` (Smart App Control blocks built binaries — see
// apps/api/src/corpus/replayParse.ts), and `go run` does NOT propagate a child
// exit code. It exits 1 for any non-zero child and prints "exit status N" to
// its own stderr, so an exit-code protocol is invisible to the caller —
// measured 2026-08-05, after trying exactly that. Stdout passes through
// untouched.
const creepDeathsUnavailablePrefix = "creep-deaths-unavailable: "

// Marker line for the ownership census — same stdout channel and for the same
// reason, one JSON array on one line.
const ownedUnitsPrefix = "owned-units: "

func printOwnedUnits(result parse.Result) error {
	// Emitted even when empty (`[]`), which is a true statement — no hero owned
	// a non-hero unit — and distinguishable from an older parser that never
	// looked, which prints no line at all.
	owned := result.OwnedUnits
	if owned == nil {
		owned = []parse.OwnedUnit{}
	}
	encoded, err := json.Marshal(owned)
	if err != nil {
		return err
	}
	fmt.Printf("%s%s\n", ownedUnitsPrefix, encoded)
	return nil
}

func usage() {
	fmt.Fprintln(os.Stderr,
		"usage: replay-parser <file.dem|file.dem.bz2> --out positions.jsonl | --dump")
	os.Exit(2)
}

func run(path, out, creepsOut, deathsOut, itemsOut, itemUsesOut, damageOut, modifiersOut, ranksOut, goldLostOut, resourcesOut, itemStateOut, itemStateDescriptorsOut, ownedUnitSamplesOut, censusOut, matchMetadataOut, gameEventsOut string, floor floorPaths, dumpUnits, census, cooldownFocus, censusKeyUnion, censusFocus string, dump, hasCensus, censusLog, censusJSON, censusMessages, dumpClock, dumpCombatLog, dumpGold, dumpCooldowns bool) error {
	reader, container, err := dem.Open(path)
	if err != nil {
		return err
	}
	defer reader.Close()
	fmt.Fprintf(os.Stderr, "container: %s\n", container)

	// Task 2 (01.3-11, D-03). Resolved once, here, rather than at the flag
	// loop — an unrecognised value is refused with a named error, never
	// silently defaulted to "adaptive".
	keyUnionMode, err := parse.ParseCensusKeyUnionMode(censusKeyUnion)
	if err != nil {
		return err
	}

	// Before the other dumps: this is the OPEN question (what is in here at
	// all), and every dump below answers a closed one.
	if hasCensus {
		return parse.CensusEntities(reader, os.Stdout, census, keyUnionMode)
	}
	if censusLog {
		return parse.CensusCombatLog(reader, os.Stdout)
	}
	// The same census as the two above, as an artifact instead of a read: it is
	// generated into docs/generated/replay-schema.json so "does the replay carry
	// field X" is settled by grep rather than by anybody's recall.
	if censusJSON {
		return parse.CensusJSON(reader, os.Stdout, filepath.Base(path), string(container), keyUnionMode, censusFocus, censusMessages)
	}
	if dumpUnits != "" {
		focus := dumpUnits
		if focus == "all" {
			focus = ""
		}
		return parse.DumpUnits(reader, os.Stdout, focus)
	}
	if dumpCooldowns {
		return parse.DumpCooldowns(reader, os.Stdout, cooldownFocus)
	}
	if dumpGold {
		return parse.DumpGold(reader, os.Stdout)
	}
	if dumpCombatLog {
		return parse.DumpCombatLog(reader, os.Stdout, 8)
	}
	if dumpClock {
		return parse.DumpClock(reader, os.Stdout)
	}
	if dump {
		return parse.Dump(reader, os.Stdout)
	}

	positions, err := createJSONL(out)
	if err != nil {
		return err
	}
	// Every optional sink used to carry its own cascade closing each sink opened
	// before it, which grew as the square of the stream count and had to be
	// re-read on every addition. SPEC-0045 adds the sixth and seventh, which is
	// where it stopped being readable: the open sinks are tracked once here and
	// closed in one place below.
	opened := []*jsonlSink{positions}
	openSink := func(path string) (*jsonlSink, error) {
		sink, createErr := createJSONL(path)
		if createErr != nil {
			for _, open := range opened {
				_ = open.close()
			}
			return nil, createErr
		}
		opened = append(opened, sink)
		return sink, nil
	}

	// Discarding is the default for every stream below: the combat log is
	// collected either way (one manta pass), and a caller that did not ask for a
	// file pays a nil write rather than a file.
	emitCreep := func(parse.CreepDeath) error { return nil }
	var creeps *jsonlSink
	if creepsOut != "" {
		if creeps, err = openSink(creepsOut); err != nil {
			return err
		}
		emitCreep = func(d parse.CreepDeath) error { return creeps.encode(d) }
	}
	emitHeroDeath := func(parse.HeroDeath) error { return nil }
	var deaths *jsonlSink
	if deathsOut != "" {
		if deaths, err = openSink(deathsOut); err != nil {
			return err
		}
		emitHeroDeath = func(d parse.HeroDeath) error { return deaths.encode(d) }
	}
	// SPEC-0042 §A.
	emitItem := func(parse.ItemPurchase) error { return nil }
	var items *jsonlSink
	if itemsOut != "" {
		if items, err = openSink(itemsOut); err != nil {
			return err
		}
		emitItem = func(p parse.ItemPurchase) error { return items.encode(p) }
	}
	// SPEC-0044 §A.
	emitItemUse := func(parse.ItemUse) error { return nil }
	var itemUses *jsonlSink
	if itemUsesOut != "" {
		if itemUses, err = openSink(itemUsesOut); err != nil {
			return err
		}
		emitItemUse = func(u parse.ItemUse) error { return itemUses.encode(u) }
	}
	// SPEC-0045 §A.1 and §A.2 — by far the largest two, ~28,000 and ~15,900
	// entries a match against the item streams' hundreds.
	emitDamage := func(parse.DamageEvent) error { return nil }
	var damage *jsonlSink
	if damageOut != "" {
		if damage, err = openSink(damageOut); err != nil {
			return err
		}
		emitDamage = func(d parse.DamageEvent) error { return damage.encode(d) }
	}
	emitModifier := func(parse.ModifierEvent) error { return nil }
	var modifiers *jsonlSink
	if modifiersOut != "" {
		if modifiers, err = openSink(modifiersOut); err != nil {
			return err
		}
		emitModifier = func(m parse.ModifierEvent) error { return modifiers.encode(m) }
	}
	// SPEC-0050 §A — by far the SMALLEST, at most eleven lines, and the only one
	// read off entity state rather than the combat log.
	emitPlayerRank := func(parse.PlayerRank) error { return nil }
	var ranks *jsonlSink
	if ranksOut != "" {
		if ranks, err = openSink(ranksOut); err != nil {
			return err
		}
		emitPlayerRank = func(r parse.PlayerRank) error { return ranks.encode(r) }
	}
	// SPEC-0067 §A — the second stream read off entity state, and the first that
	// is a TIME SERIES rather than a final total: one line per positive step of
	// `m_iGoldLostToDeath`, not one line per slot.
	emitGoldLostStep := func(parse.GoldLostStep) error { return nil }
	var goldLost *jsonlSink
	if goldLostOut != "" {
		if goldLost, err = openSink(goldLostOut); err != nil {
			return err
		}
		emitGoldLostStep = func(g parse.GoldLostStep) error { return goldLost.encode(g) }
	}
	// Phase 1.1 Tier A — the third stream read off entity state, and the first
	// that rides the POSITION stream's cadence rather than the combat log's:
	// one line per alive hero per second, so its size tracks match length the
	// way the positions do rather than tracking events.
	emitResourceSample := func(parse.ResourceSample) error { return nil }
	var resources *jsonlSink
	if resourcesOut != "" {
		if resources, err = openSink(resourcesOut); err != nil {
			return err
		}
		emitResourceSample = func(s parse.ResourceSample) error { return resources.encode(s) }
	}
	// Phase 1.1 Tier B — possession and readiness, on the same per-second
	// cadence again. It is the WIDEST stream this parser writes: a row carries
	// every occupied slot of both handle arrays, so its size tracks match
	// length AND inventory depth. Bounded by construction all the same — 10
	// heroes × at most 51 occupied slots × match seconds, inside the existing
	// `maxMatchSeconds` ceiling.
	// A run that asks for the samples but not their descriptors would write
	// refs that resolve to nothing — the two files are one stream
	// (SPEC-0085, 01.3-06).
	if itemStateOut != "" && itemStateDescriptorsOut == "" {
		return fmt.Errorf(
			"--item-state-out requires --item-state-descriptors-out: without it, " +
				"every slot's ref would resolve to nothing")
	}
	emitItemStateSample := func(parse.ItemStateSample) error { return nil }
	var itemState *jsonlSink
	if itemStateOut != "" {
		if itemState, err = openSink(itemStateOut); err != nil {
			return err
		}
		emitItemStateSample = func(s parse.ItemStateSample) error { return itemState.encode(s) }
	}
	// SPEC-0085 (01.3-06). The static-descriptor half of the same stream —
	// one row per distinct tuple, minted once and referenced by `ref` from
	// every item-state sample above that needs it.
	emitItemStateDescriptorSample := func(parse.SlotDescriptor) error { return nil }
	var itemStateDescriptors *jsonlSink
	if itemStateDescriptorsOut != "" {
		if itemStateDescriptors, err = openSink(itemStateDescriptorsOut); err != nil {
			return err
		}
		emitItemStateDescriptorSample = func(d parse.SlotDescriptor) error {
			return itemStateDescriptors.encode(d)
		}
	}
	// SPEC-0086 Task 2 (01.3-09). The third per-second sink, on
	// emitResourceSample/emitItemStateSample's own terms.
	emitOwnedUnitSample := func(parse.OwnedUnitSample) error { return nil }
	var ownedUnitSamples *jsonlSink
	if ownedUnitSamplesOut != "" {
		if ownedUnitSamples, err = openSink(ownedUnitSamplesOut); err != nil {
			return err
		}
		emitOwnedUnitSample = func(s parse.OwnedUnitSample) error { return ownedUnitSamples.encode(s) }
	}

	// Task 1 (01.3-10, D-10). The folded census sink, opened through the
	// same `opened` discipline as every sink above so a later sink's
	// failure still closes it. WriteCensusDocument writes ONE indented JSON
	// object rather than JSONL, so `census.writer` (the buffered writer,
	// not `.encode`) is what Extract's WithCensus option is given.
	var extractOpts []parse.ExtractOption
	var censusSink *jsonlSink
	if censusOut != "" {
		if censusSink, err = openSink(censusOut); err != nil {
			return err
		}
		extractOpts = append(extractOpts,
			parse.WithCensus(censusSink.writer, filepath.Base(path), string(container)))
	}

	// SPEC-0086, D-13 part 1 (01.3-08). The eleven read-floor sinks, opened
	// through one table iterated once rather than eleven copy-pasted blocks.
	// `floorEmitter` returns a nil emitter for an unopened sink;
	// `parse.FloorSinks.withDefaults()` turns that nil into a no-op inside
	// `Extract`, so main.go carries no "discarding is the default" block of
	// its own for any of the eleven — unlike the ten streams above it, which
	// predate `FloorSinks` and still guard themselves individually.
	var heal, abilityCast, abilityTrigger, criticalDamage *jsonlSink
	var playerStatsSink, teamBuildingKill, killStreak *jsonlSink
	var multiKill, buyback, firstBlood, gameState *jsonlSink
	floorSinkTable := []struct {
		path  string
		label string
		dest  **jsonlSink
	}{
		{floor.healOut, "heal", &heal},
		{floor.abilityOut, "ability casts", &abilityCast},
		{floor.abilityTriggerOut, "ability triggers", &abilityTrigger},
		{floor.criticalDamageOut, "critical damage", &criticalDamage},
		{floor.playerStatsOut, "player stats", &playerStatsSink},
		{floor.teamBuildingKillOut, "team building kills", &teamBuildingKill},
		{floor.killStreakOut, "kill streaks", &killStreak},
		{floor.multiKillOut, "multikills", &multiKill},
		{floor.buybackOut, "buybacks", &buyback},
		{floor.firstBloodOut, "first blood", &firstBlood},
		{floor.gameStateOut, "game state", &gameState},
	}
	for _, entry := range floorSinkTable {
		if entry.path == "" {
			continue
		}
		sink, sinkErr := openSink(entry.path)
		if sinkErr != nil {
			return sinkErr
		}
		*entry.dest = sink
	}
	floorSinks := parse.FloorSinks{
		EmitHeal:             floorEmitter[parse.HealEvent](heal),
		EmitAbilityCast:      floorEmitter[parse.AbilityCast](abilityCast),
		EmitAbilityTrigger:   floorEmitter[parse.AbilityTrigger](abilityTrigger),
		EmitCriticalDamage:   floorEmitter[parse.CriticalDamage](criticalDamage),
		EmitPlayerStats:      floorEmitter[parse.PlayerStatsEvent](playerStatsSink),
		EmitTeamBuildingKill: floorEmitter[parse.TeamBuildingKill](teamBuildingKill),
		EmitKillStreak:       floorEmitter[parse.KillStreak](killStreak),
		EmitMultiKill:        floorEmitter[parse.MultiKill](multiKill),
		EmitBuyback:          floorEmitter[parse.Buyback](buyback),
		EmitFirstBlood:       floorEmitter[parse.FirstBlood](firstBlood),
		EmitGameState:        floorEmitter[parse.GameStateEvent](gameState),
	}

	// 01.5-02 (D-01). The message-layer sink, opened through the same
	// `openSink` discipline as every sink above; `floorEmitter` returns a
	// nil emitter for an unopened sink, and `parse.MessageSinks.withDefaults()`
	// turns that nil into a no-op inside Extract.
	var matchMetadata *jsonlSink
	if matchMetadataOut != "" {
		if matchMetadata, err = openSink(matchMetadataOut); err != nil {
			return err
		}
	}
	// 01.5-04 (D-02). The second message-layer sink, opened through the
	// identical discipline as matchMetadata just above.
	var gameEvents *jsonlSink
	if gameEventsOut != "" {
		if gameEvents, err = openSink(gameEventsOut); err != nil {
			return err
		}
	}
	messageSinks := parse.MessageSinks{
		EmitMatchMetadataPlayer: floorEmitter[parse.MatchMetadataPlayer](matchMetadata),
		EmitGameEvent:           floorEmitter[parse.GameEvent](gameEvents),
	}

	result, parseErr := parse.Extract(
		reader,
		func(s parse.Sample) error { return positions.encode(s) },
		emitCreep,
		emitHeroDeath,
		emitItem,
		emitItemUse,
		emitDamage,
		emitModifier,
		emitPlayerRank,
		emitGoldLostStep,
		emitResourceSample,
		emitItemStateSample,
		emitItemStateDescriptorSample,
		emitOwnedUnitSample,
		floorSinks,
		messageSinks,
		extractOpts...,
	)
	// Every sink closes whatever the parse did — the first error wins, so a
	// parse failure is never masked by a flush that also failed.
	for _, sink := range opened {
		if err := sink.close(); err != nil && parseErr == nil {
			parseErr = err
		}
	}
	// A withheld creep stream is a PARTIAL success, not a failure: the samples
	// are complete and are what the acquisition loop exists for.
	unavailable := errors.Is(parseErr, parse.ErrCreepDeathsUnavailable)
	if parseErr != nil && !unavailable {
		return parseErr
	}

	// Printed before the withheld-stream branch returns, because the census is
	// most useful precisely on the match whose stream was withheld: it names
	// the units that made the attribution ambiguous.
	if err := printOwnedUnits(result); err != nil {
		return err
	}

	fmt.Fprintf(os.Stderr, "samples: %d → %s\n", positions.lines, out)
	// Printed BEFORE the withheld-stream branch returns, like the census above:
	// the rank rows are flushed before the parser reaches that verdict, so
	// reporting them after it would hide a stream that is actually there.
	if ranks != nil {
		fmt.Fprintf(os.Stderr, "player ranks: %d → %s\n", ranks.lines, ranksOut)
	}
	// Same placement, same reason: the entity-state streams are flushed before
	// the parser reaches the creep verdict, so reporting them after it would
	// hide a stream that is actually there.
	if goldLost != nil {
		fmt.Fprintf(os.Stderr, "gold-lost steps: %d → %s\n", goldLost.lines, goldLostOut)
	}
	// Same placement and the same reason again: this stream is flushed inline
	// with the positions, long before the parser reaches the creep verdict, so
	// reporting it after the withheld-stream branch would hide a stream that is
	// actually there.
	if resources != nil {
		fmt.Fprintf(os.Stderr, "resource samples: %d → %s\n", resources.lines, resourcesOut)
	}
	if itemState != nil {
		fmt.Fprintf(os.Stderr, "item-state samples: %d → %s\n", itemState.lines, itemStateOut)
	}
	if itemStateDescriptors != nil {
		fmt.Fprintf(os.Stderr, "item-state descriptors: %d → %s\n",
			itemStateDescriptors.lines, itemStateDescriptorsOut)
	}
	// SPEC-0086 Task 2 (01.3-09). Same placement and the same reason as the
	// entity-state streams above: this stream is flushed inline with the
	// positions, long before the parser reaches the creep verdict.
	if ownedUnitSamples != nil {
		fmt.Fprintf(os.Stderr, "owned-unit samples: %d → %s\n",
			ownedUnitSamples.lines, ownedUnitSamplesOut)
	}
	// Task 1 (01.3-10, D-10). Same placement and the same reason as the
	// entity-state streams above: the census is written inline with the
	// positions (right after parser.Start() returns), long before the
	// parser reaches the creep-stream verdict.
	if censusSink != nil {
		fmt.Fprintf(os.Stderr, "census: %s\n", censusOut)
	}
	// 01.5-02 (D-01). Same placement and the same reason as the entity-state
	// streams above: the message-layer sink is flushed inline, before the
	// parser reaches the creep-stream verdict.
	if matchMetadata != nil {
		fmt.Fprintf(os.Stderr, "match metadata: %d → %s\n", matchMetadata.lines, matchMetadataOut)
	}
	// 01.5-04 (D-02). Same placement and the same reason as matchMetadata
	// just above.
	if gameEvents != nil {
		fmt.Fprintf(os.Stderr, "game events: %d → %s\n", gameEvents.lines, gameEventsOut)
	}
	// SPEC-0086, D-13 part 1 (01.3-08). Same placement and the same reason as
	// the entity-state streams above: the eleven read-floor streams are
	// flushed before the parser reaches the creep-stream verdict, so
	// reporting them after the withheld-stream branch would hide a stream
	// that is actually there. One loop over the same table used to open them.
	for _, entry := range floorSinkTable {
		sink := *entry.dest
		if sink == nil {
			continue
		}
		fmt.Fprintf(os.Stderr, "%s: %d → %s\n", entry.label, sink.lines, entry.path)
	}
	// The join audit, on the same terms as the unresolved-buyer lines below:
	// printed ALWAYS rather than only on disagreement, because «0 disagreed» is
	// a claim about the resolution and a silent parse is not. Printed before
	// the withheld-stream branch, like every entity-state line above it.
	if result.PossessionJoin != nil {
		fmt.Fprintln(os.Stderr, parse.DescribePossessionJoin(*result.PossessionJoin))
	}
	if unavailable {
		fmt.Printf("%s%s\n", creepDeathsUnavailablePrefix,
			strings.TrimPrefix(parseErr.Error(),
				parse.ErrCreepDeathsUnavailable.Error()+": "))
		return nil
	}
	if creeps != nil {
		fmt.Fprintf(os.Stderr, "creep deaths: %d → %s\n", creeps.lines, creepsOut)
	}
	if deaths != nil {
		fmt.Fprintf(os.Stderr, "hero deaths: %d → %s\n", deaths.lines, deathsOut)
	}
	if items != nil {
		fmt.Fprintf(os.Stderr, "item purchases: %d → %s\n", items.lines, itemsOut)
	}
	if len(result.UnresolvedItemBuyers) > 0 {
		fmt.Fprintf(os.Stderr,
			"item purchases: dropped, buyer matched no hero of this match: %s\n",
			strings.Join(result.UnresolvedItemBuyers, ", "))
	}
	if itemUses != nil {
		fmt.Fprintf(os.Stderr, "item uses: %d → %s\n", itemUses.lines, itemUsesOut)
	}
	// Expected to be non-empty and printed anyway — couriers and summons use
	// items and belong to no hero's build, so this line is the difference
	// between an ordinary parse and one that lost a player.
	if len(result.UnresolvedItemUsers) > 0 {
		fmt.Fprintf(os.Stderr,
			"item uses: dropped, user matched no hero of this match: %s\n",
			strings.Join(result.UnresolvedItemUsers, ", "))
	}
	// No "dropped" line for the two below, and the absence is the design: these
	// streams drop nothing. A side that matches no hero keeps its unit name and
	// loses only its id, so there is no leftover to report.
	if damage != nil {
		fmt.Fprintf(os.Stderr, "damage: %d → %s\n", damage.lines, damageOut)
	}
	if modifiers != nil {
		fmt.Fprintf(os.Stderr, "modifiers: %d → %s\n", modifiers.lines, modifiersOut)
	}
	return nil
}

// jsonlSink writes one JSON object per line, buffered.
type jsonlSink struct {
	file    *os.File
	writer  *bufio.Writer
	encoder *json.Encoder
	lines   int
}

func createJSONL(path string) (*jsonlSink, error) {
	file, err := os.Create(path)
	if err != nil {
		return nil, err
	}
	writer := bufio.NewWriterSize(file, 1<<20)
	return &jsonlSink{file: file, writer: writer, encoder: json.NewEncoder(writer)}, nil
}

func (s *jsonlSink) encode(v any) error {
	s.lines++
	return s.encoder.Encode(v)
}

func (s *jsonlSink) close() error {
	if err := s.writer.Flush(); err != nil {
		_ = s.file.Close()
		return err
	}
	return s.file.Close()
}

// floorEmitter returns a typed emitter over a jsonlSink, or nil when the
// stream was not opened. `parse.FloorSinks.withDefaults()` turns that nil
// into a no-op inside `Extract` — the one generic helper that lets the
// eleven typed assignments above stay one line each, since their function
// types genuinely differ (01.3-08).
func floorEmitter[T any](sink *jsonlSink) func(T) error {
	if sink == nil {
		return nil
	}
	return func(v T) error { return sink.encode(v) }
}
