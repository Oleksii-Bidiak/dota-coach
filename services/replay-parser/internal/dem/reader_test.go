package dem

import (
	"bytes"
	"compress/gzip"
	"encoding/hex"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/klauspost/compress/zstd"
)

// The body every fixture below compresses. It starts with the raw-demo magic
// on purpose: a sniffer that peeked past the container and found "PBDEMS2"
// anyway would pass a weaker test.
const body = "PBDEMS2\x00tiny replay body for the sniff test"

// bzip2Fixture is `printf '<body>' | bzip2 -9`, captured 2026-08-08 and
// embedded rather than generated: Go's compress/bzip2 is a DECODER only, so
// there is no writer to round-trip against. 85 bytes.
const bzip2Fixture = "425a68393141592653594c0295640000065f80400040001000160248003765dc2020003141a34" +
	"683203422348f51a78532662833456744bf872ba67d1926cacf589e63af8ee02420f129f8bb92" +
	"29c284826014ab20"

func writeFixture(t *testing.T, name string, content []byte) string {
	t.Helper()
	// Every fixture is named `.dem.bz2` whatever it actually holds. That IS the
	// test: Valve served a zstd stream under this exact extension (2026-08-04),
	// so a reader that trusted the name would have failed silently on fresh
	// replays and worked on stale ones.
	path := filepath.Join(t.TempDir(), name+".dem.bz2")
	if err := os.WriteFile(path, content, 0o600); err != nil {
		t.Fatalf("writing fixture: %v", err)
	}
	return path
}

func gzipped(t *testing.T, content string) []byte {
	t.Helper()
	var buf bytes.Buffer
	writer := gzip.NewWriter(&buf)
	if _, err := writer.Write([]byte(content)); err != nil {
		t.Fatalf("gzip write: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("gzip close: %v", err)
	}
	return buf.Bytes()
}

func zstded(t *testing.T, content string) []byte {
	t.Helper()
	var buf bytes.Buffer
	writer, err := zstd.NewWriter(&buf)
	if err != nil {
		t.Fatalf("zstd writer: %v", err)
	}
	if _, err := writer.Write([]byte(content)); err != nil {
		t.Fatalf("zstd write: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("zstd close: %v", err)
	}
	return buf.Bytes()
}

func decodedBzip2Fixture(t *testing.T) []byte {
	t.Helper()
	raw, err := hex.DecodeString(bzip2Fixture)
	if err != nil {
		t.Fatalf("decoding the embedded bzip2 fixture: %v", err)
	}
	return raw
}

// The four containers Valve has actually served, plus the fallthrough. Each
// case reads the stream to the end, because a container that is merely NAMED
// right and unwraps to garbage is the failure this file exists to catch —
// `Open` is the one place in the module where a wrong magic byte produces
// nonsense instead of an error.
func TestOpenSniffsTheContainerAndUnwrapsIt(t *testing.T) {
	cases := []struct {
		name      string
		content   []byte
		container Container
	}{
		{"bzip2", decodedBzip2Fixture(t), ContainerBzip2},
		{"gzip", gzipped(t, body), ContainerGzip},
		{"zstd", zstded(t, body), ContainerZstd},
		{"raw", []byte(body), ContainerRawDem},
	}
	for _, test := range cases {
		t.Run(test.name, func(t *testing.T) {
			reader, container, err := Open(writeFixture(t, test.name, test.content))
			if err != nil {
				t.Fatalf("Open: %v", err)
			}
			defer reader.Close()
			if container != test.container {
				t.Errorf("container = %q, want %q", container, test.container)
			}
			got, err := io.ReadAll(reader)
			if err != nil {
				t.Fatalf("reading the stream: %v", err)
			}
			if string(got) != body {
				t.Errorf("unwrapped %q, want %q", got, body)
			}
		})
	}
}

// The raw case has a trap the compressed ones hide: Open consumes 8 bytes to
// sniff, and only an io.MultiReader puts them back. Without it a raw .dem
// loses its own header — and manta's first act is to read that header, so the
// failure would arrive as "not a demo file" on a file that is one.
func TestOpenPutsTheSniffedBytesBack(t *testing.T) {
	reader, _, err := Open(writeFixture(t, "raw", []byte(body)))
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer reader.Close()
	got, err := io.ReadAll(reader)
	if err != nil {
		t.Fatalf("reading the stream: %v", err)
	}
	if !bytes.HasPrefix(got, []byte("PBDEMS2")) {
		t.Errorf("stream starts %q, want it to still carry PBDEMS2", got[:min(8, len(got))])
	}
}

// A file shorter than the 8-byte sniff window is not an error: io.ReadFull
// reports ErrUnexpectedEOF and Open tolerates exactly that. "BZh" is three
// bytes and is still a complete bzip2 signature.
func TestOpenTolerantOfAFileShorterThanTheSniffWindow(t *testing.T) {
	reader, container, err := Open(writeFixture(t, "short", []byte("BZh")))
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer reader.Close()
	if container != ContainerBzip2 {
		t.Errorf("container = %q, want %q", container, ContainerBzip2)
	}
}

// An empty file returns io.EOF rather than ErrUnexpectedEOF, which is the one
// short-read Open must NOT swallow: a zero-byte replay is a failed download,
// and calling it "unknown container" would send it to manta to fail there.
func TestOpenRejectsAnEmptyFile(t *testing.T) {
	if _, _, err := Open(writeFixture(t, "empty", nil)); err == nil {
		t.Fatal("Open on an empty file returned no error")
	}
}

func TestOpenReportsAMissingFile(t *testing.T) {
	if _, _, err := Open(filepath.Join(t.TempDir(), "absent.dem.bz2")); err == nil {
		t.Fatal("Open on a missing file returned no error")
	}
}

// An unrecognised container still yields a reader — deliberately, so the
// caller can try anyway — and the container name carries the hex of the head.
// That hex is the whole diagnostic: it is what identified zstd the first time
// Valve switched, and a bare "unknown" would have identified nothing.
func TestUnknownContainerCarriesTheHeadAsHex(t *testing.T) {
	head := []byte{0xde, 0xad, 0xbe, 0xef, 0x00, 0x01, 0x02, 0x03}
	reader, container, err := Open(writeFixture(t, "unknown", head))
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer reader.Close()
	if !strings.HasPrefix(string(container), "unknown(") {
		t.Fatalf("container = %q, want an unknown(...) form", container)
	}
	if !strings.Contains(string(container), hex.EncodeToString(head)) {
		t.Errorf("container = %q, want it to name the head %s",
			container, hex.EncodeToString(head))
	}
}

// Close must release the underlying file for every container, not just the
// pass-through ones — the zstd and gzip branches wrap it in a closure and an
// early return in either would leak a descriptor per replay across a run that
// opens 149 of them. Removing the file is the assertion: Windows refuses to
// remove a file that is still open, so this fails loudly there and is merely
// cheap on the Linux runner.
func TestCloseReleasesTheFile(t *testing.T) {
	cases := map[string][]byte{
		"bzip2":   decodedBzip2Fixture(t),
		"gzip":    gzipped(t, body),
		"zstd":    zstded(t, body),
		"raw":     []byte(body),
		"unknown": {0xde, 0xad, 0xbe, 0xef},
	}
	for name, content := range cases {
		t.Run(name, func(t *testing.T) {
			path := writeFixture(t, name, content)
			reader, _, err := Open(path)
			if err != nil {
				t.Fatalf("Open: %v", err)
			}
			if err := reader.Close(); err != nil {
				t.Fatalf("Close: %v", err)
			}
			if err := os.Remove(path); err != nil {
				t.Errorf("file still held after Close: %v", err)
			}
		})
	}
}
