package messages

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// moduleRoot resolves the parser module's own root from this package's
// location (internal/gen/messages) — three levels up — rather than
// assuming a working directory, so `go test ./...` from any directory
// finds the same files.
func moduleRoot(t *testing.T) string {
	t.Helper()
	wd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	return filepath.Join(wd, "..", "..", "..")
}

// renderCommitted re-renders messages_gen.go from the module cache exactly
// as `go run ./internal/gen/messages/cmd` would, without writing anything
// — the shared setup TestMessagesGenIsUpToDate and the two family/vacuity
// tests below all need.
func renderCommitted(t *testing.T) (rendered []byte, mantaVersion, parseDir string) {
	t.Helper()
	root := moduleRoot(t)
	mantaDir, version, err := MantaDir(root)
	if err != nil {
		t.Fatalf("resolving manta: %v", err)
	}
	parseDir = filepath.Join(root, "internal", "parse")
	rendered, err = Render(mantaDir, version, parseDir)
	if err != nil {
		t.Fatalf("rendering: %v", err)
	}
	return rendered, version, parseDir
}

// TestMessagesGenIsUpToDate re-renders from the module cache and
// byte-compares against the committed file. A mismatch names the exact
// rebuild-and-rerun command rather than leaving a reader to guess it.
//
// This pin was DEMONSTRATED failing, not merely trusted: during
// development, one row was deleted from the committed messages_gen.go and
// this test was re-run, confirmed to FAIL with this file's own error
// message, and the file was restored before committing — recorded in
// 01.3-12-SUMMARY.md rather than left as an unverified claim.
func TestMessagesGenIsUpToDate(t *testing.T) {
	rendered, mantaVersion, parseDir := renderCommitted(t)
	committedPath := filepath.Join(parseDir, "messages_gen.go")
	committed, err := os.ReadFile(committedPath)
	if err != nil {
		t.Fatalf("reading committed %s: %v", committedPath, err)
	}
	if !bytes.Equal(rendered, committed) {
		t.Fatalf(
			"messages_gen.go is STALE relative to manta %s.\n"+
				"Rebuild and re-run:\n"+
				"  go run ./internal/gen/messages/cmd -out internal/parse/messages_gen.go\n",
			mantaVersion)
	}
}

// TestEveryRegistrationNamesAKnownFamily asserts every extracted row has a
// non-empty enum and a family from the seven manta v1.5.0 declares.
func TestEveryRegistrationNamesAKnownFamily(t *testing.T) {
	root := moduleRoot(t)
	mantaDir, _, err := MantaDir(root)
	if err != nil {
		t.Fatalf("resolving manta: %v", err)
	}
	src, err := os.ReadFile(filepath.Join(mantaDir, "callbacks.go"))
	if err != nil {
		t.Fatal(err)
	}
	registrations, err := Extract(src)
	if err != nil {
		t.Fatalf("Extract: %v", err)
	}
	if len(registrations) == 0 {
		t.Fatal("Extract returned zero registrations")
	}
	for _, r := range registrations {
		if r.Enum == "" {
			t.Errorf("%s: empty enum", r.Callback)
		}
		known := false
		for _, family := range families {
			if r.Family == family {
				known = true
				break
			}
		}
		if !known {
			t.Errorf("%s: family %q is not one of the seven known families", r.Callback, r.Family)
		}
	}
}

// TestTheGeneratedTableIsNotVacuous copies TestTheContractIsNotEmpty's own
// guard (cmd/replay-parser/contract_test.go): fewer than 250 rows means the
// extractor matched nothing real and a green test over an empty parse is
// not a pin.
func TestTheGeneratedTableIsNotVacuous(t *testing.T) {
	root := moduleRoot(t)
	mantaDir, _, err := MantaDir(root)
	if err != nil {
		t.Fatalf("resolving manta: %v", err)
	}
	src, err := os.ReadFile(filepath.Join(mantaDir, "callbacks.go"))
	if err != nil {
		t.Fatal(err)
	}
	registrations, err := Extract(src)
	if err != nil {
		t.Fatalf("Extract: %v", err)
	}
	if len(registrations) < 250 {
		t.Fatalf("extractor matched only %d registrations — too few to be the real callbacks.go",
			len(registrations))
	}
}

// TestExtractHaltsOnAnUnknownFamily is the permanent, regression form of
// the acceptance criterion "an enum outside the seven families halts the
// generator with a message naming the enum and the callback" — a
// fabricated eighth-family registration, fed to Extract exactly as a real
// callbacks.go would be, must return a non-nil error rather than a row
// with a guessed or blank Family. Kept as a standing test rather than a
// one-time manual demonstration, so a future refactor of resolveFamily
// cannot silently reopen the default-bucket failure mode this exists to
// prevent.
func TestExtractHaltsOnAnUnknownFamily(t *testing.T) {
	src := []byte(`package manta

import "github.com/dotabuff/manta/dota"

// OnFakeMessage registers a callback EEighthFamily_FAKE_Message
func (c *Callbacks) OnFakeMessage(fn func(*dota.CDemoStop) error) {
	c.onFakeMessage = append(c.onFakeMessage, fn)
}
`)
	_, err := Extract(src)
	if err == nil {
		t.Fatal("expected Extract to halt on an enum outside the seven known families, got nil error")
	}
	if !strings.Contains(err.Error(), "OnFakeMessage") || !strings.Contains(err.Error(), "EEighthFamily_FAKE_Message") {
		t.Errorf("error does not name both the callback and the enum: %v", err)
	}
}
