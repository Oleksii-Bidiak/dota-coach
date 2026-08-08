package parse

import (
	"math"
	"testing"
)

// These four coercers are the module's only interface{} boundary, and the
// comment they carry says why they exist: "manta returns properties as
// whatever width the wire used, and widths move between game builds". That is
// a claim about a moving target, so what matters is not that today's width
// works — it is that EVERY plausible width works and everything else reports
// absence rather than a zero.
//
// The distinction is load-bearing everywhere upstream: `ok == false` means the
// property is missing, and callers such as slotFor and the ownership census
// branch on it. A coercer that returned (0, true) for an unexpected width
// would turn "not networked in this build" into "the value is 0" — silently,
// and only on the build that changed.

func TestCoerceUintAcceptsEveryUnsignedWidthAndNonNegativeSigned(t *testing.T) {
	cases := map[string]struct {
		value any
		want  uint64
	}{
		"uint64":             {uint64(16777215), 16777215},
		"uint32":             {uint32(6804), 6804},
		"int32 non-negative": {int32(120), 120},
		"int64 non-negative": {int64(120), 120},
		"zero":               {uint32(0), 0},
		"max uint64":         {uint64(math.MaxUint64), math.MaxUint64},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			got, ok := coerceUint(test.value)
			if !ok {
				t.Fatalf("coerceUint(%#v) reported absence", test.value)
			}
			if got != test.want {
				t.Errorf("coerceUint(%#v) = %d, want %d", test.value, got, test.want)
			}
		})
	}
}

// A negative value is not a small unsigned one. Wrapping it would hand
// slotFor an enormous entity index that no lookup would match, which reads
// downstream as "hero not found" rather than as a bug.
func TestCoerceUintRefusesNegativeAndUnrelatedTypes(t *testing.T) {
	for name, value := range map[string]any{
		"negative int32": int32(-1),
		"negative int64": int64(-1),
		"float":          float32(120.5),
		"string":         "npc_dota_hero_lion",
		"bool":           true,
		"absent":         nil,
	} {
		t.Run(name, func(t *testing.T) {
			if got, ok := coerceUint(value); ok {
				t.Errorf("coerceUint(%#v) = (%d, true), want absence", value, got)
			}
		})
	}
}

func TestCoerceIntAcceptsBothSignsAndBothWidths(t *testing.T) {
	cases := map[string]struct {
		value any
		want  int64
	}{
		"int64":           {int64(-9), -9},
		"int32":           {int32(-9), -9},
		"uint32":          {uint32(6804), 6804},
		"uint64 in range": {uint64(6804), 6804},
		"max int64":       {int64(math.MaxInt64), math.MaxInt64},
	}
	for name, test := range cases {
		t.Run(name, func(t *testing.T) {
			got, ok := coerceInt(test.value)
			if !ok {
				t.Fatalf("coerceInt(%#v) reported absence", test.value)
			}
			if got != test.want {
				t.Errorf("coerceInt(%#v) = %d, want %d", test.value, got, test.want)
			}
		})
	}
}

// A uint64 past MaxInt64 has no int64 to become. Reporting absence is the only
// answer that cannot lie: the alternative wraps to a negative, and m_iTeamNum
// or m_iPlayerID reading negative would silently disable a slot.
func TestCoerceIntRefusesAUint64ItCannotHold(t *testing.T) {
	if got, ok := coerceInt(uint64(math.MaxInt64) + 1); ok {
		t.Errorf("coerceInt(MaxInt64+1) = (%d, true), want absence", got)
	}
}

func TestCoerceIntRefusesUnrelatedTypes(t *testing.T) {
	for name, value := range map[string]any{
		"float":  float64(1),
		"string": "1",
		"bool":   false,
		"absent": nil,
	} {
		t.Run(name, func(t *testing.T) {
			if got, ok := coerceInt(value); ok {
				t.Errorf("coerceInt(%#v) = (%d, true), want absence", value, got)
			}
		})
	}
}

// The position vectors arrive as float32 on the wire and the grid transform
// takes float64. This widening is where m_vecX/m_vecY pass through, so a
// missed case here loses every position in the match.
func TestCoerceFloatWidensFloat32AndKeepsFloat64(t *testing.T) {
	if got, ok := coerceFloat(float32(64.5)); !ok || got != 64.5 {
		t.Errorf("coerceFloat(float32 64.5) = (%v, %v), want (64.5, true)", got, ok)
	}
	if got, ok := coerceFloat(float64(226.80)); !ok || got != 226.80 {
		t.Errorf("coerceFloat(float64 226.80) = (%v, %v), want (226.8, true)", got, ok)
	}
}

// Integers are NOT floats here, deliberately: every caller of coerceFloat
// wants a networked float property, and accepting an int would mask a rename
// that made the property arrive as something else entirely.
func TestCoerceFloatRefusesIntegersAndAbsence(t *testing.T) {
	for name, value := range map[string]any{
		"int32":  int32(226),
		"uint64": uint64(226),
		"string": "226.80",
		"absent": nil,
	} {
		t.Run(name, func(t *testing.T) {
			if got, ok := coerceFloat(value); ok {
				t.Errorf("coerceFloat(%#v) = (%v, true), want absence", value, got)
			}
		})
	}
}

// m_bGamePaused is the one bool the clock reads, and false-because-absent and
// false-because-not-paused are different facts: the first means this build
// stopped networking the property, which would freeze the pause accounting
// without any error.
func TestCoerceBoolSeparatesFalseFromAbsent(t *testing.T) {
	if got, ok := coerceBool(true); !ok || !got {
		t.Errorf("coerceBool(true) = (%v, %v), want (true, true)", got, ok)
	}
	if got, ok := coerceBool(false); !ok || got {
		t.Errorf("coerceBool(false) = (%v, %v), want (false, true)", got, ok)
	}
	for name, value := range map[string]any{
		"absent":   nil,
		"int zero": int32(0),
		"int one":  int32(1),
		"string":   "true",
	} {
		t.Run(name, func(t *testing.T) {
			if _, ok := coerceBool(value); ok {
				t.Errorf("coerceBool(%#v) reported presence, want absence", value)
			}
		})
	}
}
