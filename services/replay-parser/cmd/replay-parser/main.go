// replay-parser — the SPEC-0033 Stage 1 CLI, shape pinned by the spec:
//
//	replay-parser <file.dem|file.dem.bz2> --out positions.jsonl
//	replay-parser <file> --dump   # print the property names this build uses
//
// Emits one JSON line per alive hero per second of match clock,
// {timeSeconds, heroId, x, y}, normalized to the STRATZ playback grid.
// One binary, no server, no network (fair-play reviewed; see README).
package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"dotacoach/replay-parser/internal/dem"
	"dotacoach/replay-parser/internal/parse"
)

func main() {
	var file, out string
	var dump, dumpClock, dumpCombatLog bool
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
		case a == "--out":
			i++
			if i >= len(args) {
				usage()
			}
			out = args[i]
		case strings.HasPrefix(a, "--out="):
			out = strings.TrimPrefix(a, "--out=")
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
	if err := run(file, out, dump, dumpClock, dumpCombatLog); err != nil {
		fmt.Fprintf(os.Stderr, "replay-parser: %v\n", err)
		os.Exit(1)
	}
}

func usage() {
	fmt.Fprintln(os.Stderr,
		"usage: replay-parser <file.dem|file.dem.bz2> --out positions.jsonl | --dump")
	os.Exit(2)
}

func run(path, out string, dump, dumpClock, dumpCombatLog bool) error {
	reader, container, err := dem.Open(path)
	if err != nil {
		return err
	}
	defer reader.Close()
	fmt.Fprintf(os.Stderr, "container: %s\n", container)

	if dumpCombatLog {
		return parse.DumpCombatLog(reader, os.Stdout, 8)
	}
	if dumpClock {
		return parse.DumpClock(reader, os.Stdout)
	}
	if dump {
		return parse.Dump(reader, os.Stdout)
	}

	outFile, err := os.Create(out)
	if err != nil {
		return err
	}
	writer := bufio.NewWriterSize(outFile, 1<<20)
	encoder := json.NewEncoder(writer)
	samples := 0
	if err := parse.Extract(reader, func(s parse.Sample) error {
		samples++
		return encoder.Encode(s)
	}); err != nil {
		_ = outFile.Close()
		return err
	}
	if err := writer.Flush(); err != nil {
		_ = outFile.Close()
		return err
	}
	if err := outFile.Close(); err != nil {
		return err
	}
	fmt.Fprintf(os.Stderr, "samples: %d → %s\n", samples, out)
	return nil
}
