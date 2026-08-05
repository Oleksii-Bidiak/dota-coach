// replay-parser — the SPEC-0033 Stage 1 CLI, shape pinned by the spec:
//
//	replay-parser <file.dem|file.dem.bz2> --out positions.jsonl
//	      [--creeps-out creeps.jsonl]
//	replay-parser <file> --dump   # print the property names this build uses
//
// Emits one JSON line per alive hero per second of match clock,
// {timeSeconds, heroId, x, y}, normalized to the STRATZ playback grid, and —
// with --creeps-out — one line per hero-credited creep death (SPEC-0037 §F).
// One binary, no server, no network (fair-play reviewed; see README).
package main

import (
	"bufio"
	"errors"
	"encoding/json"
	"fmt"
	"os"
	"strings"

	"dotacoach/replay-parser/internal/dem"
	"dotacoach/replay-parser/internal/parse"
)

func main() {
	var file, out, creepsOut string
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
		case a == "--creeps-out":
			i++
			if i >= len(args) {
				usage()
			}
			creepsOut = args[i]
		case strings.HasPrefix(a, "--creeps-out="):
			creepsOut = strings.TrimPrefix(a, "--creeps-out=")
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
	if err := run(file, out, creepsOut, dump, dumpClock, dumpCombatLog); err != nil {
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

func usage() {
	fmt.Fprintln(os.Stderr,
		"usage: replay-parser <file.dem|file.dem.bz2> --out positions.jsonl | --dump")
	os.Exit(2)
}

func run(path, out, creepsOut string, dump, dumpClock, dumpCombatLog bool) error {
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

	parseErr := parse.Extract(
		reader,
		func(s parse.Sample) error { return positions.encode(s) },
		emitCreep,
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
	// A withheld creep stream is a PARTIAL success, not a failure: the samples
	// are complete and are what the acquisition loop exists for.
	unavailable := errors.Is(parseErr, parse.ErrCreepDeathsUnavailable)
	if parseErr != nil && !unavailable {
		return parseErr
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
