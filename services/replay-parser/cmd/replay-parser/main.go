// replay-parser — the SPEC-0033 Stage 1 CLI, shape pinned by the spec:
//
//	replay-parser <file.dem|file.dem.bz2> --out positions.jsonl
//	      [--creeps-out creeps.jsonl] [--deaths-out deaths.jsonl]
//	      [--items-out items.jsonl] [--item-uses-out item-uses.jsonl]
//	replay-parser <file> --dump   # print the property names this build uses
//	replay-parser <file> --dump-units[=ClassSubstring]   # who owns what
//	replay-parser <file> --dump-gold                     # one line per GOLD entry
//
// Emits one JSON line per alive hero per second of match clock,
// {timeSeconds, heroId, x, y}, normalized to the STRATZ playback grid, and —
// with --creeps-out — one line per hero-credited creep death (SPEC-0037 §F),
// and with --deaths-out one line per HERO death with its killer named, even
// when the killer is not a hero (SPEC-0041), and with --items-out /
// --item-uses-out one line per item BOUGHT (SPEC-0042) and per item USED
// (SPEC-0044) — two different events, and only the second says a player had
// the item. All five streams come out of ONE manta pass.
// One binary, no server, no network (fair-play reviewed; see README).
package main

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"strings"

	"dotacoach/replay-parser/internal/dem"
	"dotacoach/replay-parser/internal/parse"
)

func main() {
	var file, out, creepsOut, deathsOut, itemsOut, itemUsesOut, dumpUnits string
	var census string
	var hasCensus, censusLog bool
	var dump, dumpClock, dumpCombatLog, dumpGold bool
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
		case strings.HasPrefix(a, "--census-entities"):
			dump = true
			hasCensus = true
			// `--census-entities` censuses every class and prints the full key
			// list for the three the extractor uses; `=Item` also prints it for
			// every class whose name contains "Item".
			if value, found := strings.CutPrefix(a, "--census-entities="); found {
				census = value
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
	if err := run(file, out, creepsOut, deathsOut, itemsOut, itemUsesOut, dumpUnits, census, dump, hasCensus, censusLog, dumpClock, dumpCombatLog, dumpGold); err != nil {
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

func run(path, out, creepsOut, deathsOut, itemsOut, itemUsesOut, dumpUnits, census string, dump, hasCensus, censusLog, dumpClock, dumpCombatLog, dumpGold bool) error {
	reader, container, err := dem.Open(path)
	if err != nil {
		return err
	}
	defer reader.Close()
	fmt.Fprintf(os.Stderr, "container: %s\n", container)

	// Before the other dumps: this is the OPEN question (what is in here at
	// all), and every dump below answers a closed one.
	if hasCensus {
		return parse.CensusEntities(reader, os.Stdout, census)
	}
	if censusLog {
		return parse.CensusCombatLog(reader, os.Stdout)
	}
	if dumpUnits != "" {
		focus := dumpUnits
		if focus == "all" {
			focus = ""
		}
		return parse.DumpUnits(reader, os.Stdout, focus)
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
	// Discarding is the default: the combat log is collected either way (one
	// manta pass), and a caller that did not ask for creeps pays a nil write
	// rather than a file.
	emitCreep := func(parse.CreepDeath) error { return nil }
	var creeps *jsonlSink
	if creepsOut != "" {
		creeps, err = createJSONL(creepsOut)
		if err != nil {
			_ = positions.close()
			return err
		}
		emitCreep = func(d parse.CreepDeath) error { return creeps.encode(d) }
	}
	// Same discard-by-default posture as the creep sink: the hero deaths are
	// collected either way in the one manta pass, and a caller that did not ask
	// for them pays a nil write rather than a file.
	emitHeroDeath := func(parse.HeroDeath) error { return nil }
	var deaths *jsonlSink
	if deathsOut != "" {
		deaths, err = createJSONL(deathsOut)
		if err != nil {
			_ = positions.close()
			if creeps != nil {
				_ = creeps.close()
			}
			return err
		}
		emitHeroDeath = func(d parse.HeroDeath) error { return deaths.encode(d) }
	}

	// Third sink, same discard-by-default posture (SPEC-0042 §A): the purchases
	// ride the one combat-log pass either way.
	emitItem := func(parse.ItemPurchase) error { return nil }
	var items *jsonlSink
	if itemsOut != "" {
		items, err = createJSONL(itemsOut)
		if err != nil {
			_ = positions.close()
			if creeps != nil {
				_ = creeps.close()
			}
			if deaths != nil {
				_ = deaths.close()
			}
			return err
		}
		emitItem = func(p parse.ItemPurchase) error { return items.encode(p) }
	}

	// Fourth sink, same posture again (SPEC-0044 §A): the uses ride the one
	// combat-log pass whether or not anybody asked for the file.
	emitItemUse := func(parse.ItemUse) error { return nil }
	var itemUses *jsonlSink
	if itemUsesOut != "" {
		itemUses, err = createJSONL(itemUsesOut)
		if err != nil {
			_ = positions.close()
			if creeps != nil {
				_ = creeps.close()
			}
			if deaths != nil {
				_ = deaths.close()
			}
			if items != nil {
				_ = items.close()
			}
			return err
		}
		emitItemUse = func(u parse.ItemUse) error { return itemUses.encode(u) }
	}

	result, parseErr := parse.Extract(
		reader,
		func(s parse.Sample) error { return positions.encode(s) },
		emitCreep,
		emitHeroDeath,
		emitItem,
		emitItemUse,
	)
	// Both files close whatever the parse did — the first error wins, so a
	// parse failure is never masked by a flush that also failed.
	if err := positions.close(); err != nil && parseErr == nil {
		parseErr = err
	}
	if creeps != nil {
		if err := creeps.close(); err != nil && parseErr == nil {
			parseErr = err
		}
	}
	if deaths != nil {
		if err := deaths.close(); err != nil && parseErr == nil {
			parseErr = err
		}
	}
	if items != nil {
		if err := items.close(); err != nil && parseErr == nil {
			parseErr = err
		}
	}
	if itemUses != nil {
		if err := itemUses.close(); err != nil && parseErr == nil {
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
