// Package messages code-generates internal/parse/messages_gen.go — the
// layer-3 table of every one of manta's message-callback registrations —
// from manta's own vendored source (Task 1, 01.3-12, D-04).
//
// manta offers no generic dispatch hook for this layer: callbacks.go's
// callByDemoType switches on an unexported int32, so a caller cannot walk
// "every callback" through any public API. The 282 On<Name> registration
// methods are the only public door, and this package reads them out of
// manta's own callbacks.go via go/ast rather than transcribing them by
// hand — a hand-written list of 282 rots the day manta is bumped
// (`callbacks.go`'s own switch has no analog for this package to call, and
// ADR-0015/SPEC-0035 already ban a hand-written name table of this shape
// for the same reason).
//
// Stdlib only: go/ast, go/format, go/parser, go/token, os/exec,
// encoding/json (indirectly, through nothing here — the rendered file is Go
// source, not JSON). No new module.
package messages

import (
	"fmt"
	"go/ast"
	"go/format"
	"go/parser"
	"go/token"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// MantaDir resolves the vendored manta module's directory and its resolved
// VERSION via `go list -m`, run with dir as the working directory (the
// parser module, whose go.mod requires manta). Never a hardcoded
// module-cache path — GOMODCACHE differs by machine and by CI runner.
//
// A failure here is fatal and says so: the module cache is populated by
// `go build ./...`, which the CI job (and every human workflow) runs
// first, so an error means a genuinely broken environment, not a
// condition to skip past.
func MantaDir(dir string) (path, version string, err error) {
	cmd := exec.Command("go", "list", "-m", "-f", "{{.Dir}}|{{.Version}}",
		"github.com/dotabuff/manta")
	cmd.Dir = dir
	out, runErr := cmd.Output()
	if runErr != nil {
		detail := runErr.Error()
		if exitErr, ok := runErr.(*exec.ExitError); ok {
			detail = strings.TrimSpace(string(exitErr.Stderr))
		}
		return "", "", fmt.Errorf(
			"resolving github.com/dotabuff/manta via `go list -m` in %s: %s "+
				"(is the module cache populated? run `go build ./...` first)",
			dir, detail)
	}
	parts := strings.SplitN(strings.TrimSpace(string(out)), "|", 2)
	if len(parts) != 2 || parts[0] == "" || parts[1] == "" {
		return "", "", fmt.Errorf("unexpected `go list -m` output: %q", strings.TrimSpace(string(out)))
	}
	return parts[0], parts[1], nil
}

// families is manta v1.5.0's seven declaring enums, exactly. An enum
// matching none of these is a HALT (resolveFamily), never a default
// bucket — a manta bump introducing an eighth family must surface as an
// error, not be silently absorbed into whichever family sorts first.
var families = []string{
	"EDemoCommands",
	"NET_Messages",
	"SVC_Messages",
	"EBaseUserMessages",
	"EBaseEntityMessages",
	"EBaseGameEvents",
	"EDotaUserMessages",
}

// Registration is one manta callback method, extracted from callbacks.go's
// own source (Callback/Message/Enum) and enriched with the facts this
// package derives from it (Family/Domain) and from our own source
// (Read, filled in by Render after ScanReadSites runs).
type Registration struct {
	// Callback is the method name, verbatim — e.g. "OnCDemoStop". 282
	// callbacks exist over 281 distinct Message types (OnCDemoSignonPacket
	// and OnCDemoPacket share CDemoPacket), so this is the unique key, not
	// Message.
	Callback string
	// Message is the dota.* type name, no package prefix — e.g. "CDemoStop".
	Message string
	// Enum is the declaring enum, verbatim from manta's own doc comment —
	// e.g. "EDemoCommands_DEM_Stop". The segregation's ONLY evidence; never
	// derived from the Go identifier (see resolveFamily).
	Enum string
	// Family is the longest-prefix match of Enum against the seven manta
	// v1.5.0 families declares. Never absent — an unmatched enum is a fatal
	// error from Extract, not a Registration with a blank Family.
	Family string
	// Domain is Family == "EDotaUserMessages" and nothing else. A LABEL,
	// never a filter: CDemoFileInfo sits in EDemoCommands (engine plumbing
	// by declaration) and carries Dota match content, so a filter would
	// drop exactly the row segregation exists to keep.
	Domain bool
	// Read is whether OUR OWN source (outside the generated table) already
	// registers this callback — derived by ScanReadSites, never typed.
	Read bool
}

// enumDocPattern matches manta's two doc-comment phrasings — "registers a
// callback ENUM" and "registers a callback for ENUM" — and captures ENUM,
// the final whitespace-delimited token.
var enumDocPattern = regexp.MustCompile(`registers a callback(?: for)? (\S+)\s*$`)

// Extract parses manta's callbacks.go and returns every qualifying
// registration, sorted by Callback. A node qualifies when: its receiver is
// a pointer to Callbacks; its name begins with "On"; its single parameter
// is itself a func type taking one *dota.<Message> argument and returning
// error. A qualifying declaration whose doc comment names no enum, or
// whose enum matches none of the seven known families, is a fatal error —
// never a row with a blank or default Family.
func Extract(mantaSrc []byte) ([]Registration, error) {
	fset := token.NewFileSet()
	file, err := parser.ParseFile(fset, "callbacks.go", mantaSrc, parser.ParseComments)
	if err != nil {
		return nil, fmt.Errorf("parsing callbacks.go: %w", err)
	}

	var out []Registration
	for _, decl := range file.Decls {
		fn, ok := decl.(*ast.FuncDecl)
		if !ok {
			continue
		}
		if !isCallbacksPointerMethod(fn) {
			continue
		}
		if !strings.HasPrefix(fn.Name.Name, "On") {
			continue
		}
		message, ok := qualifyingRegistration(fn.Type)
		if !ok {
			continue
		}
		enum, err := enumFromDoc(fn.Doc)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", fn.Name.Name, err)
		}
		family, err := resolveFamily(enum)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", fn.Name.Name, err)
		}
		out = append(out, Registration{
			Callback: fn.Name.Name,
			Message:  message,
			Enum:     enum,
			Family:   family,
			Domain:   family == "EDotaUserMessages",
		})
	}

	sort.Slice(out, func(i, j int) bool { return out[i].Callback < out[j].Callback })
	return out, nil
}

// isCallbacksPointerMethod reports whether fn has exactly one receiver of
// type *Callbacks.
func isCallbacksPointerMethod(fn *ast.FuncDecl) bool {
	if fn.Recv == nil || len(fn.Recv.List) != 1 {
		return false
	}
	star, ok := fn.Recv.List[0].Type.(*ast.StarExpr)
	if !ok {
		return false
	}
	ident, ok := star.X.(*ast.Ident)
	return ok && ident.Name == "Callbacks"
}

// qualifyingRegistration matches the shape `func(fn func(*dota.X) error)`
// and returns X. funcType is the OUTER method's signature — its single
// parameter must itself be a func type over exactly one *dota.<X> argument
// returning error.
func qualifyingRegistration(funcType *ast.FuncType) (string, bool) {
	if funcType.Params == nil || len(funcType.Params.List) != 1 {
		return "", false
	}
	inner, ok := funcType.Params.List[0].Type.(*ast.FuncType)
	if !ok {
		return "", false
	}
	if inner.Params == nil || len(inner.Params.List) != 1 {
		return "", false
	}
	star, ok := inner.Params.List[0].Type.(*ast.StarExpr)
	if !ok {
		return "", false
	}
	sel, ok := star.X.(*ast.SelectorExpr)
	if !ok {
		return "", false
	}
	pkg, ok := sel.X.(*ast.Ident)
	if !ok || pkg.Name != "dota" {
		return "", false
	}
	if inner.Results == nil || len(inner.Results.List) != 1 {
		return "", false
	}
	errIdent, ok := inner.Results.List[0].Type.(*ast.Ident)
	if !ok || errIdent.Name != "error" {
		return "", false
	}
	return sel.Sel.Name, true
}

// enumFromDoc extracts the declaring enum from a registration's doc
// comment. A qualifying declaration with no doc comment, or a doc comment
// that does not match either phrasing, is an ERROR — the enum is the
// segregation's only evidence, and a blank one would silently create an
// eighth, unnamed bucket.
func enumFromDoc(doc *ast.CommentGroup) (string, error) {
	if doc == nil {
		return "", fmt.Errorf("no doc comment naming the declaring enum")
	}
	text := strings.TrimSpace(doc.Text())
	match := enumDocPattern.FindStringSubmatch(text)
	if match == nil || match[1] == "" {
		return "", fmt.Errorf("doc comment %q does not name a declaring enum", text)
	}
	return match[1], nil
}

// resolveFamily matches enum against the seven manta v1.5.0 families by
// LONGEST-PREFIX, requiring the following "_" so "NET_Messages_net_NOP"
// resolves to "NET_Messages" rather than a first-underscore split
// producing "NET". An enum matching none of the seven is a fatal error
// naming the enum: a manta bump introducing an eighth family must halt
// here, never be absorbed into a default.
func resolveFamily(enum string) (string, error) {
	best := ""
	for _, family := range families {
		if strings.HasPrefix(enum, family+"_") && len(family) > len(best) {
			best = family
		}
	}
	if best == "" {
		return "", fmt.Errorf(
			"enum %q matches none of the seven known manta v1.5.0 families (%s) — "+
				"a manta bump may have introduced an eighth family, and this must "+
				"surface as a halt rather than be absorbed into a default",
			enum, strings.Join(families, ", "))
	}
	return best, nil
}

// generatedReadScanExclusions names the files ScanReadSites must NOT scan:
// the generated table itself (every row's Register closure calls its own
// On<Name> method, so scanning it would make every callback read as READ
// — the column would report the census back to itself) and the two
// hand-written files that exist only to register it.
var generatedReadScanExclusions = map[string]bool{
	"messages_gen.go":  true,
	"messages.go":      true,
	"messagecensus.go": true,
}

// ScanReadSites reads every non-test .go file directly under parseDir
// except generatedReadScanExclusions, and records which Callbacks.On<Name>
// selectors our own production and census code calls (the first return
// value), plus the literal string arguments of any .OnGameEvent(...) call
// (the second). go/ast rather than a text scan, so a name inside a comment
// or a string literal elsewhere cannot count as a registration.
func ScanReadSites(parseDir string) (map[string]bool, []string, error) {
	entries, err := os.ReadDir(parseDir)
	if err != nil {
		return nil, nil, fmt.Errorf("reading %s: %w", parseDir, err)
	}

	read := map[string]bool{}
	gameEvents := map[string]struct{}{}
	fset := token.NewFileSet()

	names := make([]string, 0, len(entries))
	for _, entry := range entries {
		names = append(names, entry.Name())
	}
	sort.Strings(names)

	for _, name := range names {
		if !strings.HasSuffix(name, ".go") || strings.HasSuffix(name, "_test.go") {
			continue
		}
		if generatedReadScanExclusions[name] {
			continue
		}
		path := filepath.Join(parseDir, name)
		src, err := os.ReadFile(path)
		if err != nil {
			return nil, nil, fmt.Errorf("reading %s: %w", path, err)
		}
		file, err := parser.ParseFile(fset, path, src, 0)
		if err != nil {
			return nil, nil, fmt.Errorf("parsing %s: %w", path, err)
		}
		ast.Inspect(file, func(n ast.Node) bool {
			call, ok := n.(*ast.CallExpr)
			if !ok {
				return true
			}
			sel, ok := call.Fun.(*ast.SelectorExpr)
			if !ok {
				return true
			}
			if sel.Sel.Name == "OnGameEvent" {
				if len(call.Args) > 0 {
					if lit, ok := call.Args[0].(*ast.BasicLit); ok && lit.Kind == token.STRING {
						if value, err := strconv.Unquote(lit.Value); err == nil {
							gameEvents[value] = struct{}{}
						}
					}
				}
				return true
			}
			if strings.HasPrefix(sel.Sel.Name, "On") {
				read[sel.Sel.Name] = true
			}
			return true
		})
	}

	gameEventNames := make([]string, 0, len(gameEvents))
	for name := range gameEvents {
		gameEventNames = append(gameEventNames, name)
	}
	sort.Strings(gameEventNames)
	return read, gameEventNames, nil
}

// Render composes Extract and ScanReadSites over mantaDir/parseDir and
// emits internal/parse/messages_gen.go's Go source, formatted through
// go/format so the CI gofmt gate cannot fail on it. Rows are sorted by
// callback name (Extract's own contract), so a manta insertion in the
// middle produces a one-row diff rather than a reflow.
func Render(mantaDir, mantaVersion, parseDir string) ([]byte, error) {
	src, err := os.ReadFile(filepath.Join(mantaDir, "callbacks.go"))
	if err != nil {
		return nil, fmt.Errorf("reading manta's callbacks.go: %w", err)
	}
	registrations, err := Extract(src)
	if err != nil {
		return nil, err
	}
	read, gameEventNames, err := ScanReadSites(parseDir)
	if err != nil {
		return nil, err
	}
	for i := range registrations {
		registrations[i].Read = read[registrations[i].Callback]
	}

	source := renderSource(mantaVersion, registrations, gameEventNames)
	formatted, err := format.Source([]byte(source))
	if err != nil {
		return nil, fmt.Errorf("gofmt on the rendered source: %w\n---\n%s", err, source)
	}
	return formatted, nil
}

// renderSource builds messages_gen.go as plain text — no text/template,
// since the payload is Go source and a template's own escaping would only
// add a second place for a stray backtick or brace to go wrong. Every
// value is either a Go string literal built with %q (safe against quotes
// and backslashes in a proto message name — none exist today, and %q
// makes that an invariant rather than an assumption) or one of the
// generator's own closed vocabularies (Family, "true"/"false").
func renderSource(mantaVersion string, registrations []Registration, gameEventNames []string) string {
	var b strings.Builder

	fmt.Fprintf(&b, "// Code generated by internal/gen/messages/cmd from manta %s's own\n", mantaVersion)
	fmt.Fprintf(&b, "// callbacks.go. DO NOT EDIT.\n")
	b.WriteString("//\n")
	b.WriteString("// A fix belongs in the generator (internal/gen/messages), never here — see\n")
	b.WriteString("// internal/parse/messages.go for the hand-written surface this table plugs\n")
	b.WriteString("// into. manta offers no generic dispatch hook for message callbacks\n")
	b.WriteString("// (callbacks.go's callByDemoType switches on an unexported int32), so\n")
	b.WriteString("// every one of manta's On<Name> registration methods is transcribed here\n")
	b.WriteString("// by TOOL, not by hand. Re-render with:\n")
	b.WriteString("//   go run ./internal/gen/messages/cmd -out internal/parse/messages_gen.go\n")
	b.WriteString("package parse\n\n")
	b.WriteString("import (\n")
	b.WriteString("\t\"github.com/dotabuff/manta\"\n")
	b.WriteString("\t\"github.com/dotabuff/manta/dota\"\n")
	b.WriteString("\t\"google.golang.org/protobuf/proto\"\n")
	b.WriteString(")\n\n")

	fmt.Fprintf(&b, "// MantaVersionRendered is the manta version this table was rendered\n")
	fmt.Fprintf(&b, "// from. TestMessagesGenIsUpToDate re-renders from the module cache and\n")
	fmt.Fprintf(&b, "// byte-compares against this file — a mismatch names the rebuild command,\n")
	fmt.Fprintf(&b, "// never a hand edit here.\n")
	fmt.Fprintf(&b, "const MantaVersionRendered = %q\n\n", mantaVersion)

	fmt.Fprintf(&b, "// DeclaredMessageCount is len(DeclaredMessages), named so a reader (and a\n")
	fmt.Fprintf(&b, "// test) does not have to count.\n")
	fmt.Fprintf(&b, "const DeclaredMessageCount = %d\n\n", len(registrations))

	b.WriteString("// GameEventNamesRead is every game-event NAME (never a TypeName() value\n")
	b.WriteString("// — see messagecensus.go) our own source registers an OnGameEvent\n")
	b.WriteString("// handler for, derived by scanning internal/parse itself rather than\n")
	b.WriteString("// typed in.\n")
	b.WriteString("var GameEventNamesRead = []string{\n")
	for _, name := range gameEventNames {
		fmt.Fprintf(&b, "\t%q,\n", name)
	}
	b.WriteString("}\n\n")

	fmt.Fprintf(&b, "// DeclaredMessages is every one of manta %s's %d message-callback\n", mantaVersion, len(registrations))
	b.WriteString("// registrations, sorted by callback name. GENERATED — see this file's own\n")
	b.WriteString("// header.\n")
	b.WriteString("var DeclaredMessages = []DeclaredMessage{\n")
	for _, r := range registrations {
		fmt.Fprintf(&b, "\t{\n")
		fmt.Fprintf(&b, "\t\tCallback: %q,\n", r.Callback)
		fmt.Fprintf(&b, "\t\tMessage:  %q,\n", r.Message)
		fmt.Fprintf(&b, "\t\tEnum:     %q,\n", r.Enum)
		fmt.Fprintf(&b, "\t\tFamily:   %q,\n", r.Family)
		fmt.Fprintf(&b, "\t\tDomain:   %t,\n", r.Domain)
		fmt.Fprintf(&b, "\t\tRead:     %t,\n", r.Read)
		fmt.Fprintf(&b, "\t\tNew:      func() proto.Message { return &dota.%s{} },\n", r.Message)
		fmt.Fprintf(&b, "\t\tRegister: func(c *manta.Callbacks, sink MessageSink) {\n")
		fmt.Fprintf(&b, "\t\t\tc.%s(func(m *dota.%s) error {\n", r.Callback, r.Message)
		fmt.Fprintf(&b, "\t\t\t\treturn sink(%q, m)\n", r.Callback)
		fmt.Fprintf(&b, "\t\t\t})\n")
		fmt.Fprintf(&b, "\t\t},\n")
		fmt.Fprintf(&b, "\t},\n")
	}
	b.WriteString("}\n")

	return b.String()
}
