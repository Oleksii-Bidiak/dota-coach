package parse

import (
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"

	"github.com/dotabuff/manta/dota"
)

/**
 * combatlogreads.go — the READ column, scanned out of the parser's OWN
 * source rather than remembered (Task 2, 01.3-10, D-01/D-16). Uses only
 * `go/parser`, `go/ast`, `go/token` and `reflect` from the standard library —
 * no new dependency in either toolchain.
 *
 * BankedReadFiles and InventoryAndDumpFiles PARTITION every non-test `.go`
 * file in this package. The first names files whose combat-log reads end up
 * in a BANKED stream; the second names files whose reads serve an operator
 * dump or the census itself and reach no row of `match_replay_derived`.
 * `TestEveryParseFileIsClassified` fails when a file exists that neither map
 * names, or when a mapped file no longer exists — the classification cannot
 * rot into a list of ghosts.
 */
var BankedReadFiles = map[string]string{
	"combatlogfloor.go": "struct definitions AND the newXxxEvent constructors " +
		"for the eleven SPEC-0086 read-floor streams — the reads happen here, " +
		"in top-level functions taking *dota.CMsgDOTACombatLogEntry",
	"creeps.go": "the ONE combat-log dispatcher (register()) — every banked " +
		"type/field this parser reads reaches a stream through it",
	"damage.go": "struct definitions for the damage/modifier streams, plus " +
		"modifierEventName's own MODIFIER_* type reads",
	"entity.go":     "the entity-read seam (Get/Map) — no combat-log reads of its own",
	"goldlost.go":   "entity-state reads off CDOTA_Data* — no combat-log reads",
	"herodeaths.go": "struct definition for the hero-death stream; the reads happen in creeps.go's dispatcher",
	"items.go":      "struct definitions for the item purchase/use streams; the reads happen in creeps.go's dispatcher",
	"ownership.go":  "entity-state reads (m_hOwnerNPC/m_hOwnerEntity) — no combat-log reads",
	"positions.go":  "the Extract entry point and entity-state reads — no combat-log reads of its own",
	"possession.go": "entity-state reads (item/ability handle arrays) — no combat-log reads",
	"ranks.go":      "entity-state reads (m_iRankTier) — no combat-log reads",
	"resources.go":  "entity-state reads (m_iHealth etc.) — no combat-log reads",
}

var InventoryAndDumpFiles = map[string]string{
	"census.go":     "CensusEntities/CensusCombatLog — human-readable operator dumps, bank nothing",
	"censusjson.go": "the census collector itself — the inventory's own reads, not a banked stream",
	"censussignature.go": "D-08's per-property statistical signature (Task 1, 01.3-11) — " +
		"operates on entity property maps, not *dota.CMsgDOTACombatLogEntry; no combat-log reads of its own",
	"combatlog.go": "DumpCombatLog/DumpGold — operator dumps, bank nothing",
	"combatlogdeclared.go": "the DECLARED column, reflected out of the pinned library — " +
		"no combat-log reads of its own",
	"declared.go": "the ONE aggregation of combatlogdeclared.go's declared-set derivation " +
		"(Plan 13, 01.3-13) plus the static drift baseline's own JSON shape — no combat-log " +
		"reads of its own",
	"combatlogreads.go": "this file — the READ-column SCANNER itself. Scanning is not reading; " +
		"it never touches a live replay stream",
	"cooldowns.go": "DumpCooldowns — an operator dump, banks nothing",
	"units.go": "DumpUnits — an operator dump; reads DOTA_COMBATLOG_UNIT_SUMMONED, " +
		"which reaches no banked row, which is exactly why a naive whole-directory " +
		"scan over-reports the read column by this one type",
	"messages.go": "the layer-3 (Task 2, 01.3-12) hand-written surface — MessageSink/" +
		"DeclaredMessage/RegisterAllMessageCallbacks — no combat-log reads of its own",
	"messagecensus.go": "the layer-3 census collector itself (Task 2, 01.3-12) — reads " +
		"net/demo/game messages via protoreflect, not *dota.CMsgDOTACombatLogEntry; " +
		"no combat-log reads of its own",
	"messages_gen.go": "the GENERATED 282-row message-callback table (Task 1, 01.3-12) — " +
		"no combat-log reads at all, and this scanner must not read it either " +
		"(internal/gen/messages.ScanReadSites excludes it by name for the same reason)",
	"metadatafile.go": "01.5-02 (D-01) — the message-layer scoreboard decoder, reading " +
		"*dota.CDOTAMatchMetadataFile (the message layer) rather than " +
		"*dota.CMsgDOTACombatLogEntry. Unlike every other entry in this map, its OWN " +
		"reads DO reach a banked stream (MatchMetadataPlayer, via MessageSinks) — " +
		"this map only tracks the COMBAT-LOG read column specifically, and this file " +
		"has zero combat-log reads to report, which is why it lands here rather than " +
		"in BankedReadFiles",
	"gameevents.go": "01.5-04 (D-02) — the game-events decoder, reading " +
		"*dota.CMsgSource1LegacyGameEvent / *dota.CMsgSource1LegacyGameEventList " +
		"(the message layer's own game-event mechanism) rather than " +
		"*dota.CMsgDOTACombatLogEntry. On metadatafile.go's own precedent: its OWN " +
		"reads DO reach a banked stream (GameEvent, via MessageSinks) — this map " +
		"only tracks the COMBAT-LOG read column specifically, and this file has " +
		"zero combat-log reads to report, which is why it lands here rather than " +
		"in BankedReadFiles",
}

// combatLogTypesEnumPrefix is the prefix Go's protoc-gen-go plugin gives
// every generated DOTA_COMBATLOG_TYPES constant (DOTA_COMBATLOG_TYPES_ +
// the wire's own enum value spelling). DERIVED from the enum type's own Go
// name via reflection — never typed by hand — so this scanner cannot itself
// carry the class of hard-coded name table ADR-0015 and SPEC-0035 ban.
var combatLogTypesEnumPrefix = reflect.TypeOf(dota.DOTA_COMBATLOG_TYPES(0)).Name() + "_"

/**
 * ScanCombatLogReads parses every file BankedReadFiles names inside dir and
 * returns the union of what it finds.
 *
 * TYPES: every DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_* identifier referenced
 * ANYWHERE in those files, reduced to its wire enum spelling
 * (DOTA_COMBATLOG_*).
 *
 * FIELDS: for every top-level function declaration and function literal in
 * those files whose parameter list names a *dota.CMsgDOTACombatLogEntry, the
 * parameter's identifier is noted and every selector expression on that
 * identifier is collected. A `Get`-prefixed selector has the prefix
 * stripped; the remainder (or the bare selector, for a direct field access)
 * is looked up as a Go field name of CMsgDOTACombatLogEntry by reflection
 * and reduced to its wire name via protoName. A selector matching no field
 * of the struct (String, Reset, ProtoReflect, ...) is returned in `unmapped`
 * rather than silently dropped.
 *
 * Both `types` and `fields` come back sorted and de-duplicated.
 */
func ScanCombatLogReads(dir string) (types, fields, unmapped []string, err error) {
	typeSet := map[string]struct{}{}
	fieldSet := map[string]struct{}{}
	unmappedSet := map[string]struct{}{}

	goFieldByName := map[string]reflect.StructField{}
	entryType := reflect.TypeOf(dota.CMsgDOTACombatLogEntry{})
	for i := 0; i < entryType.NumField(); i++ {
		field := entryType.Field(i)
		if !field.IsExported() {
			continue
		}
		goFieldByName[field.Name] = field
	}

	fset := token.NewFileSet()
	names := make([]string, 0, len(BankedReadFiles))
	for name := range BankedReadFiles {
		names = append(names, name)
	}
	sort.Strings(names)

	for _, name := range names {
		path := filepath.Join(dir, name)
		src, readErr := os.ReadFile(path)
		if readErr != nil {
			return nil, nil, nil, fmt.Errorf("reading %s: %w", path, readErr)
		}
		file, parseErr := parser.ParseFile(fset, path, src, 0)
		if parseErr != nil {
			return nil, nil, nil, fmt.Errorf("parsing %s: %w", path, parseErr)
		}

		// TYPES — every DOTA_COMBATLOG_TYPES_DOTA_COMBATLOG_* identifier
		// referenced anywhere in the file, whichever expression shape holds
		// it (a switch case, an equality test, a function argument). The
		// prefix is DERIVED from the enum's own Go type name via reflection
		// (combatLogTypesEnumPrefix, below) rather than transcribed as a
		// literal — a hand-typed enum name here would be exactly the defect
		// ADR-0015 bans, applied to the scanner meant to catch it.
		ast.Inspect(file, func(n ast.Node) bool {
			ident, ok := n.(*ast.Ident)
			if !ok {
				return true
			}
			if strings.HasPrefix(ident.Name, combatLogTypesEnumPrefix) {
				typeSet[strings.TrimPrefix(ident.Name, combatLogTypesEnumPrefix)] = struct{}{}
			}
			return true
		})

		// FIELDS — every top-level FuncDecl and every FuncLit whose
		// parameter list names a *dota.CMsgDOTACombatLogEntry.
		ast.Inspect(file, func(n ast.Node) bool {
			var funcType *ast.FuncType
			var body *ast.BlockStmt
			switch decl := n.(type) {
			case *ast.FuncDecl:
				funcType, body = decl.Type, decl.Body
			case *ast.FuncLit:
				funcType, body = decl.Type, decl.Body
			default:
				return true
			}
			if funcType == nil || body == nil {
				return true
			}
			for _, param := range entryParamNames(funcType) {
				collectFieldSelectors(body, param, goFieldByName, fieldSet, unmappedSet)
			}
			return true
		})
	}

	// sortedKeys is units.go's own generic helper — reused rather than
	// redefined, since this package already has one.
	return sortedKeys(typeSet), sortedKeys(fieldSet), sortedKeys(unmappedSet), nil
}

// entryParamNames returns the identifier of every parameter of funcType
// whose type is exactly *dota.CMsgDOTACombatLogEntry.
func entryParamNames(funcType *ast.FuncType) []string {
	var names []string
	if funcType.Params == nil {
		return names
	}
	for _, field := range funcType.Params.List {
		if !isCombatLogEntryPointer(field.Type) {
			continue
		}
		for _, name := range field.Names {
			if name.Name != "_" {
				names = append(names, name.Name)
			}
		}
	}
	return names
}

// isCombatLogEntryPointer matches the AST shape of `*dota.CMsgDOTACombatLogEntry`.
func isCombatLogEntryPointer(expr ast.Expr) bool {
	star, ok := expr.(*ast.StarExpr)
	if !ok {
		return false
	}
	selector, ok := star.X.(*ast.SelectorExpr)
	if !ok {
		return false
	}
	pkg, ok := selector.X.(*ast.Ident)
	if !ok {
		return false
	}
	return pkg.Name == "dota" && selector.Sel.Name == "CMsgDOTACombatLogEntry"
}

// collectFieldSelectors walks body for every `paramName.Selector` expression
// and resolves Selector against the struct's Go field names — stripping a
// leading `Get` first, since every read in this package goes through either
// the generated getter or a direct field access.
func collectFieldSelectors(
	body *ast.BlockStmt,
	paramName string,
	goFieldByName map[string]reflect.StructField,
	fieldSet, unmappedSet map[string]struct{},
) {
	ast.Inspect(body, func(n ast.Node) bool {
		selector, ok := n.(*ast.SelectorExpr)
		if !ok {
			return true
		}
		ident, ok := selector.X.(*ast.Ident)
		if !ok || ident.Name != paramName {
			return true
		}
		goName := strings.TrimPrefix(selector.Sel.Name, "Get")
		if goName == "" {
			goName = selector.Sel.Name
		}
		field, found := goFieldByName[goName]
		if !found {
			unmappedSet[selector.Sel.Name] = struct{}{}
			return true
		}
		fieldSet[protoName(field)] = struct{}{}
		return true
	})
}
