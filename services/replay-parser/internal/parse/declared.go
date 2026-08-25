package parse

import (
	"reflect"
	"sort"

	"github.com/dotabuff/manta/dota"
)

/**
 * declared.go — the ONE exported derivation of what the pinned manta
 * declares (Plan 13, 01.3-13, D-07/D-09), built ONLY from
 * `combatlogdeclared.go`'s existing `DeclaredCombatLogTypes` /
 * `DeclaredCombatLogFields` / `MantaVersion` — never a second reflection
 * walk. `combatlogdeclared.go`'s own doc comment already names this file as
 * the expected caller: "Plan 13 ... is expected to CALL these three
 * functions rather than re-enumerate the proto a second time." This file is
 * the aggregation point both of this plan's consumers now share — the
 * static baseline test (declared_test.go) and censusjson.go's `declared`
 * column — so there is exactly one place in the Go tree that answers "what
 * does the pinned manta declare".
 *
 * Which mechanism the type half uses (Types): manta's protoc-generated
 * `dota.DOTA_COMBATLOG_TYPES_name`, a `map[int32]string` — the enum's own
 * generated name map, read in `combatlogdeclared.go`. Nothing here re-reads
 * it a second way.
 *
 * The field half (Fields) reflects over `dota.CMsgDOTACombatLogEntry`'s own
 * struct tags via `protoName` (census.go) — referenced here by name, not
 * only transitively, so a reader of this file sees which proto message it
 * is about without following a call chain.
 */

// DeclaredSet is the stable, sorted declared-set snapshot this plan's static
// drift leg and the accumulated inventory's `declared` column both consume.
// Nothing here interprets a name: it reports names and a count.
type DeclaredSet struct {
	// Manta is the vendored manta module version this snapshot was read
	// from (MantaVersion — build info, never transcribed).
	Manta string
	// Message names the proto message CMsgDOTACombatLogEntry — the wire
	// message whose FIELD names make up the Fields half below.
	Message string
	// Types is every DOTA_COMBATLOG_* name the pinned manta declares,
	// sorted alphabetically (not by enum number — DeclaredCombatLogTypes's
	// own ordering is enum-number ascending, a different, unrelated
	// contract for its own callers) so two runs over the same manta
	// version produce byte-identical output regardless of enum numbering.
	Types []string
	// Fields is every wire name of CMsgDOTACombatLogEntry's tagged
	// fields, sorted alphabetically for the same reason.
	Fields []string
}

// Declared derives the current declared set from the pinned manta. It is
// the ONE call site in the Go tree that produces this answer — declared.go
// exists so a repo asking "what does the proto declare" gets exactly one
// answer, never two that could quietly disagree.
func Declared() DeclaredSet {
	types := append([]string(nil), DeclaredCombatLogTypes()...)
	fields := append([]string(nil), DeclaredCombatLogFields()...)
	sort.Strings(types)
	sort.Strings(fields)
	return DeclaredSet{
		Manta:   MantaVersion(),
		Message: reflect.TypeOf(dota.CMsgDOTACombatLogEntry{}).Name(),
		Types:   types,
		Fields:  fields,
	}
}

// --- testdata/declared-baseline.json's own shape ---------------------------
//
// Exported here, rather than declared privately inside declared_test.go or
// cmd/gendeclaredbaseline, so there is exactly ONE definition of what an
// acknowledgement and a baseline file ARE — the test (which reads and
// compares) and the generator command (which reads and writes) import the
// SAME type from the SAME place, and cannot silently drift into two
// different ideas of the file's shape.

// DeclaredAcknowledgement is one recorded D-09 halt: it names the manta
// version the change was seen at, the exact names added and removed, and a
// written REASON. It applies ONLY to that exact set difference — the same
// falsifiability ABSENT_BY_RECORD already carries
// (apps/api/src/scripts/docsFieldAudit.ts): the moment the difference it
// describes stops matching what Declared() now produces, the entry is
// STALE, and TestDeclaredSetMatchesBaseline (declared_test.go) fails on it.
// An empty Reason is not an acknowledgement and fails the same way.
type DeclaredAcknowledgement struct {
	MantaVersion  string   `json:"mantaVersion"`
	AddedTypes    []string `json:"addedTypes,omitempty"`
	RemovedTypes  []string `json:"removedTypes,omitempty"`
	AddedFields   []string `json:"addedFields,omitempty"`
	RemovedFields []string `json:"removedFields,omitempty"`
	Reason        string   `json:"reason"`
}

// DeclaredBaseline is testdata/declared-baseline.json's own shape — the
// checked-in static drift leg baseline. Types/Fields/MantaVersion are
// GENERATED (never hand-written) by cmd/gendeclaredbaseline; only
// Acknowledgements is ever meant to be hand-edited.
type DeclaredBaseline struct {
	Comment          []string                  `json:"$comment"`
	MantaVersion     string                    `json:"mantaVersion"`
	Types            []string                  `json:"types"`
	Fields           []string                  `json:"fields"`
	Acknowledgements []DeclaredAcknowledgement `json:"acknowledgements"`
}
