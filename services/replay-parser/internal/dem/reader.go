// Package dem opens replay files for reading, transparently unwrapping the
// bzip2 container Valve serves (.dem.bz2).
//
// Post-match files only: this module never touches the game client, the
// network, or live game state (fair-play invariant — .claude/rules/fair-play.md).
package dem

import (
	"bytes"
	"compress/bzip2"
	"compress/gzip"
	"encoding/hex"
	"io"
	"os"

	"github.com/klauspost/compress/zstd"
)

// Container names what the first bytes of the file actually were. Measured
// during SPEC-0033 Stage 0: Valve served one fresh replay as a raw .dem
// under a .dem.bz2 URL, so the extension cannot be trusted.
type Container string

const (
	ContainerBzip2   Container = "bzip2"
	ContainerGzip    Container = "gzip"
	ContainerZstd    Container = "zstd"
	ContainerRawDem  Container = "raw-dem"
	ContainerUnknown Container = "unknown"
)

// zstdMagic — 0xFD2FB528 little-endian. Measured on 2026-08-04: a replay
// downloaded fresh (age 1d) arrived zstd-compressed under the .dem.bz2 URL,
// while a 14d one was still bzip2 — Valve changed the container recently,
// so the extension is decoration and only the magic is truth.
var zstdMagic = []byte{0x28, 0xb5, 0x2f, 0xfd}

// Open returns a reader over the raw .dem bytes, sniffing the container from
// the magic bytes: "BZh" = bzip2, "PBDEMS2" = raw Source 2 demo. The caller
// owns Close — closing releases the underlying file.
func Open(path string) (io.ReadCloser, Container, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, ContainerUnknown, err
	}
	head := make([]byte, 8)
	n, err := io.ReadFull(file, head)
	if err != nil && err != io.ErrUnexpectedEOF {
		_ = file.Close()
		return nil, ContainerUnknown, err
	}
	prefixed := io.MultiReader(bytes.NewReader(head[:n]), file)
	switch {
	case bytes.HasPrefix(head[:n], []byte("BZh")):
		return &wrappedReader{Reader: bzip2.NewReader(prefixed), close: file.Close},
			ContainerBzip2, nil
	case bytes.HasPrefix(head[:n], []byte("PBDEMS2")):
		return &wrappedReader{Reader: prefixed, close: file.Close},
			ContainerRawDem, nil
	case bytes.HasPrefix(head[:n], []byte{0x1f, 0x8b}):
		unzipped, err := gzip.NewReader(prefixed)
		if err != nil {
			_ = file.Close()
			return nil, ContainerUnknown, err
		}
		return &wrappedReader{Reader: unzipped, close: func() error {
			gzErr := unzipped.Close()
			if fileErr := file.Close(); fileErr != nil {
				return fileErr
			}
			return gzErr
		}}, ContainerGzip, nil
	case bytes.HasPrefix(head[:n], zstdMagic):
		decoder, err := zstd.NewReader(prefixed)
		if err != nil {
			_ = file.Close()
			return nil, ContainerUnknown, err
		}
		// decoder.Close is what stops the decoder's background goroutines —
		// closing only the file would leak one per opened replay, which the
		// Stage-1 parser (many replays per process) cannot afford.
		return &wrappedReader{Reader: decoder, close: func() error {
			decoder.Close()
			return file.Close()
		}}, ContainerZstd, nil
	default:
		// The 8-byte signature is format metadata, not replay content — it
		// is the one thing worth surfacing when sniffing fails.
		return &wrappedReader{Reader: prefixed, close: file.Close},
			Container("unknown(" + hex.EncodeToString(head[:n]) + ")"), nil
	}
}

type wrappedReader struct {
	io.Reader
	close func() error
}

func (w *wrappedReader) Close() error { return w.close() }
