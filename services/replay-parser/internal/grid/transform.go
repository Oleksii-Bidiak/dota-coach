// Package grid converts Source 2 cell coordinates to the STRATZ playback
// grid — the coordinate space every tier-3 detector consumes (SPEC-0029
// regions; playable band 60..196 per packages/core/src/analysis/regions.ts).
package grid

// FromCell converts one Source 2 cell/offset axis to the STRATZ grid.
//
// Derivation, then measurement (SPEC-0033 Stage 1 diff, 2026-08-04):
// Source 2 networks a position as cell*128 + vec − 16384 world units, so the
// naive grid = world/128 + 128 collapses to cell + vec/128. The diff against
// STRATZ playback of the same match measured a CONSTANT +1.006/+1.003 bias
// on both axes (Pearson r 0.9998, clock sweep won at Δ=0) — STRATZ's grid
// origin sits one cell higher, so the true mapping is world/128 + 127.
// After the correction the pooled bias is ~0 and only rounding noise
// remains. This function is the single place that constant lives.
func FromCell(cell uint64, vec float64) float64 {
	return float64(cell) + vec/128 - 1
}
