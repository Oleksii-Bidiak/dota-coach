// Package grid converts Source 2 cell coordinates to the STRATZ playback
// grid — the coordinate space every tier-3 detector consumes (SPEC-0029
// regions; playable band 60..196 per packages/core/src/analysis/regions.ts).
package grid

// FromCell converts one Source 2 cell/offset axis to the STRATZ grid.
//
// Derivation (VALIDATED by the SPEC-0033 Stage 1 diff, never assumed):
// Source 2 networks a position as cell*128 + vec − 16384 world units, the
// world spanning ±16384. The STRATZ grid is world/128 + 128 (a ~0..256
// square), which collapses to cell + vec/128 — one division, no offset
// constants to mistune. If the diff shows a constant bias or an axis flip,
// this is the one function to fix.
func FromCell(cell uint64, vec float64) float64 {
	return float64(cell) + vec/128
}
