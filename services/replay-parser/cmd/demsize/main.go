// demsize — SPEC-0033 Stage 0 sizing helper (plan decision D1).
//
// Streams each replay through the bzip2 reader and counts bytes, so the
// probe report can record compressed + unpacked sizes without Node needing
// a bzip2 dependency. No parsing, no manta: the file is an opaque byte
// stream to this tool.
package main

import (
	"fmt"
	"io"
	"os"
	"path/filepath"

	"dotacoach/replay-parser/internal/dem"
)

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: demsize <file.dem|file.dem.bz2> [...]")
		os.Exit(2)
	}
	fmt.Println("| file | container | on disk | unpacked | ratio |")
	fmt.Println("| --- | --- | --- | --- | --- |")
	exit := 0
	for _, path := range os.Args[1:] {
		if err := report(path); err != nil {
			fmt.Fprintf(os.Stderr, "%s: %v\n", path, err)
			exit = 1
		}
	}
	os.Exit(exit)
}

func report(path string) error {
	info, err := os.Stat(path)
	if err != nil {
		return err
	}
	reader, container, err := dem.Open(path)
	if err != nil {
		return err
	}
	defer reader.Close()
	unpacked, err := io.Copy(io.Discard, reader)
	if err != nil {
		return err
	}
	fmt.Printf("| %s | %s | %.1f MB | %.1f MB | %.2fx |\n",
		filepath.Base(path),
		container,
		float64(info.Size())/1024/1024,
		float64(unpacked)/1024/1024,
		float64(unpacked)/float64(info.Size()))
	return nil
}
