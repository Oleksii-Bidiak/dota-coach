package parse

import (
	"reflect"
	"runtime/debug"
	"sort"

	"github.com/dotabuff/manta/dota"
)

/**
 * combatlogdeclared.go — the DECLARED column, reflected out of the pinned
 * manta rather than transcribed by hand (Task 2, 01.3-10, D-01/D-16).
 *
 * Every name below comes from manta's own generated proto, never from a hand
 * list — a hand-written table of combat-log names is exactly the defect
 * ADR-0015 and SPEC-0035 ban, a third list nobody keeps in sync with the
 * wire. `TestCombatlogdeclaredCarriesNoTranscribedName` asserts that neither
 * function below contains a `DOTA_COMBATLOG_*` string literal.
 *
 * Plan 13 (01.3-13)'s static drift leg (`declared.go` +
 * `testdata/declared-baseline.json`) is expected to CALL these three
 * functions rather than re-enumerate the proto a second time.
 */

// DeclaredCombatLogTypes returns every DOTA_COMBATLOG_* name the pinned
// manta declares, sorted by enum number ascending, with the -1 sentinel
// excluded — INVALID is what an unset enum reads as on the wire, never
// something the client sends. Today: 45 names.
func DeclaredCombatLogTypes() []string {
	numbers := make([]int32, 0, len(dota.DOTA_COMBATLOG_TYPES_name))
	for number := range dota.DOTA_COMBATLOG_TYPES_name {
		if number < 0 {
			continue // DOTA_COMBATLOG_INVALID — a sentinel, not a wire type
		}
		numbers = append(numbers, number)
	}
	sort.Slice(numbers, func(i, j int) bool { return numbers[i] < numbers[j] })
	out := make([]string, 0, len(numbers))
	for _, number := range numbers {
		out = append(out, dota.DOTA_COMBATLOG_TYPES_name[number])
	}
	return out
}

// DeclaredCombatLogFields returns the WIRE name (protoName) of every tagged
// field of CMsgDOTACombatLogEntry, in declaration order. Today: 82 — 81 of
// them pointers and exactly one, assist_players, a repeated []int32 slice;
// see censusjson.go's onCombatLogEntry for why that shape matters to the
// census collector.
func DeclaredCombatLogFields() []string {
	value := reflect.TypeOf(dota.CMsgDOTACombatLogEntry{})
	out := make([]string, 0, value.NumField())
	for i := 0; i < value.NumField(); i++ {
		field := value.Field(i)
		if !field.IsExported() {
			continue
		}
		out = append(out, protoName(field))
	}
	return out
}

// MantaVersion is the vendored manta version, read out of the running
// binary's own build info rather than a constant this file would have to
// keep in sync with go.mod by hand. "unknown" when build info is
// unavailable (e.g. a test binary built with `go test -c` on some
// toolchains) rather than a guess or a hardcoded version string — a declared
// column labelled with the wrong library version would be the drift check's
// own baseline lying about itself.
func MantaVersion() string {
	info, ok := debug.ReadBuildInfo()
	if !ok {
		return "unknown"
	}
	for _, dep := range info.Deps {
		if dep.Path == "github.com/dotabuff/manta" {
			return dep.Version
		}
	}
	return "unknown"
}
