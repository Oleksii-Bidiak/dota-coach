package parse

import (
	"strings"
	"testing"
)

// The dump is a diagnostic, so its whole contract is «what came off the wire,
// once per change, attributed to the right entity». These fixtures pin the four
// parts of that sentence which a replay could not pin durably: a replay dies
// inside 57 days (ADR-0013), and the index-reuse case below in particular
// cannot be summoned on demand from a real one.

func cooldownEntity(class string, index, serial int32, props map[string]any) fakeEntity {
	return fakeEntity{class: class, index: index, serial: serial, props: props}
}

// dataRows drops the header and the `#` trailer, leaving the emitted rows.
func dataRows(out string) []string {
	rows := []string{}
	for _, line := range strings.Split(strings.TrimSpace(out), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") ||
			strings.HasPrefix(line, "tick\t") {
			continue
		}
		rows = append(rows, line)
	}
	return rows
}

func field(t *testing.T, row string, column string) string {
	t.Helper()
	cells := strings.Split(row, "\t")
	for i, name := range cooldownColumns {
		if name != column {
			continue
		}
		if i >= len(cells) {
			t.Fatalf("row has %d cells, column %q is at %d: %q", len(cells), column, i, row)
		}
		return cells[i]
	}
	t.Fatalf("no column named %q", column)
	return ""
}

func TestDumpCooldownsEmitsOnFirstSighting(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	dump.writeHeader()
	if err := dump.observe(cooldownEntity("CDOTA_Item_BlinkDagger", 7, 1, map[string]any{
		"m_fCooldown":        float32(4.3),
		"m_flCooldownLength": float32(15.000458),
		"m_iLevel":           int32(1),
		"m_iPlayerOwnerID":   uint32(12),
	}), 9000); err != nil {
		t.Fatalf("observe: %v", err)
	}
	rows := dataRows(out.String())
	if len(rows) != 1 {
		t.Fatalf("want 1 row on first sighting, got %d: %q", len(rows), out.String())
	}
	if got := field(t, rows[0], "class"); got != "CDOTA_Item_BlinkDagger" {
		t.Fatalf("class column = %q", got)
	}
	if got := field(t, rows[0], "tick"); got != "9000" {
		t.Fatalf("tick column = %q", got)
	}
	if got := field(t, rows[0], "m_flCooldownLength"); got != "15.000458" {
		t.Fatalf("m_flCooldownLength = %q, want the wire's own value", got)
	}
}

func TestDumpCooldownsStaysSilentWhenNothingChanged(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	props := map[string]any{
		"m_fCooldown":        float32(0),
		"m_flCooldownLength": float32(15),
		// A property that DOES move between the two updates. It must not
		// produce a row: the change filter watches the two cooldown values and
		// nothing else, and this is what keeps 394,674 entity updates from
		// becoming 394,674 lines.
		"m_iLevel": int32(1),
	}
	entity := cooldownEntity("CDOTA_Item_BlinkDagger", 7, 1, props)
	if err := dump.observe(entity, 100); err != nil {
		t.Fatalf("observe: %v", err)
	}
	props["m_iLevel"] = int32(2)
	if err := dump.observe(entity, 130); err != nil {
		t.Fatalf("observe: %v", err)
	}
	if rows := dataRows(out.String()); len(rows) != 1 {
		t.Fatalf("want 1 row for an unchanged cooldown, got %d: %q", len(rows), out.String())
	}
}

func TestDumpCooldownsEmitsWhenCooldownChanges(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	props := map[string]any{
		"m_fCooldown":        float32(15),
		"m_flCooldownLength": float32(15),
	}
	entity := cooldownEntity("CDOTA_Item_BlinkDagger", 7, 1, props)
	if err := dump.observe(entity, 100); err != nil {
		t.Fatalf("observe: %v", err)
	}
	props["m_fCooldown"] = float32(14)
	if err := dump.observe(entity, 130); err != nil {
		t.Fatalf("observe: %v", err)
	}
	rows := dataRows(out.String())
	if len(rows) != 2 {
		t.Fatalf("want 2 rows across a change, got %d: %q", len(rows), out.String())
	}
	if got := field(t, rows[1], "m_fCooldown"); got != "14.000000" {
		t.Fatalf("second row m_fCooldown = %q", got)
	}
}

// The reuse defense, and the one case a real replay cannot be made to produce
// on demand: Source 2 hands a destroyed entity's INDEX to its successor, so a
// table keyed by index alone would read the second entity's first sighting as
// the first entity's «unchanged» update and print nothing at all.
func TestDumpCooldownsKeepsRecycledIndexesApart(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	shared := map[string]any{
		"m_fCooldown":        float32(0),
		"m_flCooldownLength": float32(15),
	}
	if err := dump.observe(
		cooldownEntity("CDOTA_Item_BlinkDagger", 7, 1, shared), 100); err != nil {
		t.Fatalf("observe: %v", err)
	}
	// Same index, next serial — a different entity by Source 2's own rules,
	// carrying values identical to its predecessor's.
	if err := dump.observe(
		cooldownEntity("CDOTA_Item_BlinkDagger", 7, 2, shared), 200); err != nil {
		t.Fatalf("observe: %v", err)
	}
	rows := dataRows(out.String())
	if len(rows) != 2 {
		t.Fatalf("want 2 rows for two entities sharing an index, got %d: %q",
			len(rows), out.String())
	}
	if field(t, rows[0], "identity") == field(t, rows[1], "identity") {
		t.Fatalf("both rows carry identity %q — the index was used as the key",
			field(t, rows[0], "identity"))
	}
}

// «The wire said 0» and «the wire said nothing» are different answers.
// `m_iPlayerOwnerID` rides 174 of the 348 ability/item classes — items carry
// it, abilities do not — so a zero here would invent player 0 as the owner of
// every ability in the dump.
func TestDumpCooldownsPrintsAnAbsenceTokenNotAZero(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	if err := dump.observe(cooldownEntity("CDOTA_Ability_Nyx_Assassin_Impale", 11, 3,
		map[string]any{
			"m_fCooldown":        float32(0),
			"m_flCooldownLength": float32(13),
			"m_iManaCost":        int32(100),
		}), 500); err != nil {
		t.Fatalf("observe: %v", err)
	}
	rows := dataRows(out.String())
	if len(rows) != 1 {
		t.Fatalf("want 1 row, got %d", len(rows))
	}
	if got := field(t, rows[0], "m_iPlayerOwnerID"); got != cooldownAbsent {
		t.Fatalf("absent m_iPlayerOwnerID printed as %q, want %q", got, cooldownAbsent)
	}
	// The neighbouring bool is absent too, and must read the same way rather
	// than as `false` — a default that would be indistinguishable from a real
	// one on the wire.
	if got := field(t, rows[0], "m_bFrozenCooldown"); got != cooldownAbsent {
		t.Fatalf("absent m_bFrozenCooldown printed as %q", got)
	}
	// And the value that IS present must still print as itself.
	if got := field(t, rows[0], "m_iManaCost"); got != "100" {
		t.Fatalf("present m_iManaCost printed as %q", got)
	}
}

func TestDumpCooldownsIgnoresOtherClasses(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	for _, class := range []string{
		"CDOTA_Unit_Hero_Pudge",
		"CDOTA_BaseNPC_Creep_Lane",
		"CDOTAGamerulesProxy",
		"CDOTA_ItemStockInfo",
	} {
		if err := dump.observe(cooldownEntity(class, 1, 1, map[string]any{
			"m_fCooldown":        float32(1),
			"m_flCooldownLength": float32(2),
		}), 10); err != nil {
			t.Fatalf("observe: %v", err)
		}
	}
	if rows := dataRows(out.String()); len(rows) != 0 {
		t.Fatalf("want no rows for non-ability/item classes, got %d: %q",
			len(rows), out.String())
	}
	// Anti-vacuity: the same fixture on a watched class DOES emit, so the test
	// above is measuring the prefix filter rather than a broken writer.
	if err := dump.observe(cooldownEntity("CDOTA_Item_TeleportScroll", 1, 1,
		map[string]any{
			"m_fCooldown":        float32(1),
			"m_flCooldownLength": float32(2),
		}), 10); err != nil {
		t.Fatalf("observe: %v", err)
	}
	if rows := dataRows(out.String()); len(rows) != 1 {
		t.Fatalf("want 1 row for a watched class, got %d", len(rows))
	}
}

func TestDumpCooldownsHonoursTheFocusFilter(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "BlinkDagger")
	props := map[string]any{
		"m_fCooldown":        float32(1),
		"m_flCooldownLength": float32(15),
	}
	if err := dump.observe(
		cooldownEntity("CDOTA_Item_TeleportScroll", 1, 1, props), 10); err != nil {
		t.Fatalf("observe: %v", err)
	}
	if err := dump.observe(
		cooldownEntity("CDOTA_Item_BlinkDagger", 2, 1, props), 10); err != nil {
		t.Fatalf("observe: %v", err)
	}
	rows := dataRows(out.String())
	if len(rows) != 1 {
		t.Fatalf("want the focused class only, got %d rows", len(rows))
	}
	if got := field(t, rows[0], "class"); got != "CDOTA_Item_BlinkDagger" {
		t.Fatalf("focus let %q through", got)
	}
}

// fakeResolver stands in for manta's string-table lookup so the trailer — the
// only place a NAME appears in this file — can be exercised without a replay.
type fakeResolver map[string]map[int32]string

func (f fakeResolver) LookupStringByIndex(table string, index int32) (string, bool) {
	value, ok := f[table][index]
	return value, ok
}

func TestDumpCooldownsTrailerResolvesNamesFromValvesOwnTable(t *testing.T) {
	out := &strings.Builder{}
	dump := newCooldownDump(out, "")
	if err := dump.observe(cooldownEntity("CDOTA_Item_BlinkDagger", 7, 1,
		map[string]any{
			"m_fCooldown":                      float32(0),
			"m_flCooldownLength":               float32(15),
			"m_pEntity.m_nameStringTableIndex": int32(601),
		}), 100); err != nil {
		t.Fatalf("observe: %v", err)
	}
	dump.writeTrailer(
		fakeResolver{"EntityNames": {601: "the-wire's-own-key"}},
		[]string{"EntityNames", "ActiveModifiers"},
		226.8,
	)
	text := out.String()
	if !strings.Contains(text, "# name CDOTA_Item_BlinkDagger 601 EntityNames \"the-wire's-own-key\"") {
		t.Fatalf("trailer did not resolve the name index: %q", text)
	}
	if !strings.Contains(text, "# clock gameStartTime 226.800000 ticksPerSecond 30") {
		t.Fatalf("trailer did not state the horn: %q", text)
	}
	// Trailer lines must not be mistakable for data: a reader splitting on tabs
	// sees one field, which is what keeps them out of the class column.
	for _, line := range strings.Split(strings.TrimSpace(text), "\n") {
		if strings.HasPrefix(line, "#") && strings.Contains(line, "\t") {
			t.Fatalf("trailer line carries a tab: %q", line)
		}
	}
}
