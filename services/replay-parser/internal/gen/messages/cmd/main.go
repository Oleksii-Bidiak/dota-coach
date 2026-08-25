// Command messages-gen re-renders internal/parse/messages_gen.go from
// manta's own vendored callbacks.go (Task 1, 01.3-12, D-04).
//
//	go run ./internal/gen/messages/cmd [-out path/to/messages_gen.go]
//
// Lives under internal/ so it never ships in the parser binary while
// `go build ./...` still compiles it — a broken generator breaks CI. Run
// from the parser module root (services/replay-parser); resolves the
// manta module directory and version via `go list -m`, so the module
// cache must already be populated (`go build ./...` does that).
package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"dotacoach/replay-parser/internal/gen/messages"
)

func main() {
	outPath := ""
	args := os.Args[1:]
	for i := 0; i < len(args); i++ {
		switch a := args[i]; {
		case a == "-out" || a == "--out":
			i++
			if i >= len(args) {
				usage()
			}
			outPath = args[i]
		case strings.HasPrefix(a, "-out=") || strings.HasPrefix(a, "--out="):
			outPath = a[strings.Index(a, "=")+1:]
		default:
			usage()
		}
	}

	wd, err := os.Getwd()
	if err != nil {
		fail(err)
	}
	mantaDir, mantaVersion, err := messages.MantaDir(wd)
	if err != nil {
		fail(err)
	}
	parseDir := filepath.Join(wd, "internal", "parse")
	rendered, err := messages.Render(mantaDir, mantaVersion, parseDir)
	if err != nil {
		fail(err)
	}
	if outPath == "" {
		outPath = filepath.Join(parseDir, "messages_gen.go")
	}
	if err := os.WriteFile(outPath, rendered, 0o644); err != nil {
		fail(err)
	}
	rows := strings.Count(string(rendered), "Callback: \"")
	fmt.Printf("wrote %s from manta %s (%d rows)\n", outPath, mantaVersion, rows)
}

func fail(err error) {
	fmt.Fprintln(os.Stderr, err)
	os.Exit(1)
}

func usage() {
	fmt.Fprintln(os.Stderr, "usage: go run ./internal/gen/messages/cmd [-out path/to/messages_gen.go]")
	os.Exit(2)
}
