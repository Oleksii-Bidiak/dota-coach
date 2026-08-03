// Package dem opens replay files for reading, transparently unwrapping the
// bzip2 container Valve serves (.dem.bz2).
//
// Post-match files only: this module never touches the game client, the
// network, or live game state (fair-play invariant — .claude/rules/fair-play.md).
package dem

import (
	"compress/bzip2"
	"io"
	"os"
	"strings"
)

// Open returns a reader over the raw .dem bytes. The caller owns Close —
// closing releases the underlying file; the stdlib bzip2 wrapper has no
// Close of its own.
func Open(path string) (io.ReadCloser, error) {
	file, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	if strings.HasSuffix(path, ".bz2") {
		return &wrappedReader{Reader: bzip2.NewReader(file), closer: file}, nil
	}
	return file, nil
}

type wrappedReader struct {
	io.Reader
	closer io.Closer
}

func (w *wrappedReader) Close() error { return w.closer.Close() }
