package grid

import "testing"

// The whole point of this package is one constant, and the constant is a
// MEASUREMENT (+127, not the derived +128 — SPEC-0033 Stage 1, bias
// +1.006/+1.003 on both axes). A test that only re-stated the formula would
// pass just as happily on the derived value, so this one pins the difference
// between them explicitly.
func TestOriginIsTheMeasuredOneNotTheDerivedOne(t *testing.T) {
	const worldOriginCell = 128 // world 0 sits at cell 128 (world = cell*128 + vec − 16384)
	got := FromCell(worldOriginCell, 0)
	if got != 127 {
		t.Errorf("FromCell(%d, 0) = %v, want 127", worldOriginCell, got)
	}
	if got == 128 {
		t.Error("the derived +128 origin is back — re-check with `pnpm probe:replay-diff` " +
			"before changing it, and expect a constant +1 bias on both axes")
	}
}

// vec is a Source 2 sub-cell offset in world units, so a full 128 of it is
// exactly one cell. If this ever fails, positions drift by a cell somewhere in
// the middle of the map while the origin still looks right — the kind of error
// the pooled bias would average away.
func TestAFullVecAdvancesExactlyOneCell(t *testing.T) {
	for cell := uint64(60); cell <= 196; cell++ {
		if FromCell(cell, 128) != FromCell(cell+1, 0) {
			t.Fatalf("cell %d + full vec = %v, but cell %d + 0 = %v",
				cell, FromCell(cell, 128), cell+1, FromCell(cell+1, 0))
		}
	}
}

// Region lookup (packages/core/src/analysis/regions.ts) reads these numbers as
// ordered coordinates, so the transform has to be strictly increasing in both
// inputs. A sign error would still return a plausible number for every sample
// and every region lookup would still answer SOMETHING — silently, and
// mirrored across the map.
func TestStrictlyIncreasingInBothInputs(t *testing.T) {
	previous := FromCell(60, 0)
	for cell := uint64(60); cell <= 196; cell++ {
		for _, vec := range []float64{0, 1, 63.5, 127} {
			got := FromCell(cell, vec)
			if cell == 60 && vec == 0 {
				continue
			}
			if got <= previous {
				t.Fatalf("FromCell(%d, %v) = %v did not advance past %v", cell, vec, got, previous)
			}
			previous = got
		}
	}
}

// The measured manta output on the probe replay spanned x 59.3..193.7 and
// y 59.6..189.7 — inside the detectors' playable band of 60..196 at both ends
// but only just. This pins the scale: a factor of 128 in either direction puts
// every position off the map, which no single-sample check would notice.
func TestPlayableCellsLandInTheDetectorBand(t *testing.T) {
	const bandLow, bandHigh = 59.0, 197.0
	for cell := uint64(61); cell <= 196; cell++ {
		got := FromCell(cell, 64)
		if got < bandLow || got > bandHigh {
			t.Fatalf("FromCell(%d, 64) = %v, outside the playable band %v..%v",
				cell, got, bandLow, bandHigh)
		}
	}
}
