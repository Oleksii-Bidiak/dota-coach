package parse

import "fmt"

/**
 * censussignature.go — D-08's per-field STATISTICAL SIGNATURE (Task 1,
 * 01.3-11): a fill rate with its denominator, a bounded value set that marks
 * its own overflow, and a range that refuses itself rather than guessing.
 * Built on `possession.go`'s counter idiom — bounded maps rendered through
 * `sortedCounts` (`possession.go:776`) — rather than a new counter shape.
 *
 * Interprets nothing, the same rule `census.go` and `censusjson.go` both
 * state in writing, on the two field misreadings that produced it: `value`
 * on a death entry is not gold (1.1% agreement), and `is_target_hero` is
 * false on a purchase whose target IS the buying hero. A bounded value set
 * is a value set and is never called an enum; a numeric range is a range
 * and is never called a unit.
 */

// propertySignature accumulates one property's shape across every sample it
// was observed on. Unexported: a caller only ever sees the rendered wire
// type, `censusPropertySignatureJSON` (censusjson.go).
type propertySignature struct {
	presentOn int
	// values is a BOUNDED map — at most censusValueSetCap distinct rendered
	// values — the same idiom possession.go's possessionTable already uses
	// for its own audit counters.
	values           map[string]int
	valuesOverflowed bool
	numericMin       float64
	numericMax       float64
	numericSeen      int
	nonNumeric       int
	// firstSample is the value observed on this property's FIRST sample —
	// the same one-sample-per-field idiom the combat-log census's `sample`
	// map already uses (censusjson.go's onCombatLogEntry).
	firstSample string
}

func newPropertySignature() *propertySignature {
	return &propertySignature{values: map[string]int{}}
}

/**
 * observe records one sampled value. The rendering (`fmt.Sprintf("%v", …)`)
 * is the SAME one `census.go`'s classCensus.keys and censusjson.go's
 * combat-log sample already use, so a property's rendered form does not
 * depend on which counter is reading it.
 *
 * A key already at censusValueSetCap distinct entries does not grow further
 * — a NEW distinct value found once the cap is reached sets
 * valuesOverflowed and is otherwise not counted; a value that is ALREADY
 * one of the cap's keys keeps incrementing normally, cap or no cap.
 */
func (s *propertySignature) observe(value any) {
	s.presentOn++
	rendered := fmt.Sprintf("%v", value)
	if s.presentOn == 1 {
		s.firstSample = rendered
	}
	if _, known := s.values[rendered]; known {
		s.values[rendered]++
	} else if len(s.values) < censusValueSetCap {
		s.values[rendered] = 1
	} else {
		// The value set is already at its cap and this is a NEW distinct
		// value — mark the overflow rather than growing the map further or
		// silently dropping the fact that more values exist.
		s.valuesOverflowed = true
	}

	// The numeric test switches on the WIRE TYPE manta delivered, never on
	// the rendered string above — parsing the display back is how "0007"
	// becomes the number seven. Bool is deliberately NOT a case here and
	// falls to default: a bool is not a number and must not be silently
	// coerced to 0/1.
	switch v := value.(type) {
	case uint64:
		s.foldNumeric(float64(v))
	case uint32:
		s.foldNumeric(float64(v))
	case int64:
		s.foldNumeric(float64(v))
	case int32:
		s.foldNumeric(float64(v))
	case float64:
		s.foldNumeric(v)
	case float32:
		s.foldNumeric(float64(v))
	default:
		s.nonNumeric++
	}
}

func (s *propertySignature) foldNumeric(v float64) {
	if s.numericSeen == 0 {
		s.numericMin, s.numericMax = v, v
	} else {
		if v < s.numericMin {
			s.numericMin = v
		}
		if v > s.numericMax {
			s.numericMax = v
		}
	}
	s.numericSeen++
}

/**
 * renderPropertySignature turns the accumulator into the wire shape
 * (censusjson.go's censusPropertySignatureJSON), bounded and paired exactly
 * as the artifact's own verify gate checks: `presentOn`/`ofSamples` are the
 * pair (no precomputed percentage is emitted anywhere — `rate()`
 * (possession.go:721) is what a human renderer calls), `valueSet` and
 * `distinctAtLeast` are mutually exclusive, and `min`/`max` are emitted only
 * when EVERY observed value parsed as numeric.
 */
func renderPropertySignature(
	s *propertySignature, ofSamples int, mode censusKeyUnionMode,
) censusPropertySignatureJSON {
	out := censusPropertySignatureJSON{
		PresentOn:     s.presentOn,
		OfSamples:     ofSamples,
		Sample:        s.firstSample,
		SignatureMode: mode.String(),
	}
	if s.valuesOverflowed {
		out.DistinctAtLeast = censusValueSetCap
	} else {
		out.ValueSet = sortedCounts(s.values)
	}
	if s.numericSeen > 0 && s.nonNumeric == 0 {
		min, max := s.numericMin, s.numericMax
		out.Min = &min
		out.Max = &max
	} else {
		out.RangeUnavailable = "values are not all numeric"
	}
	return out
}
