package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"
	"testing"

	"dotacoach/replay-parser/internal/parse"
)

// The Go half of the cross-language contract (../../contract.json). The
// TypeScript half is apps/api/src/corpus/parserContract.test.ts, and neither
// half is worth much alone: the point is that both read the SAME file, so a
// rename that satisfies one language still fails in the other.
//
// This is the only test in `cmd`, and it is here rather than in `internal`
// because the two stdout marker prefixes live in package main.

type streamContract struct {
	GoType    string            `json:"goType"`
	Required  []string          `json:"required"`
	Optional  []string          `json:"optional"`
	Questions map[string]string `json:"questions"`
}

type contract struct {
	Markers struct {
		CreepDeathsUnavailable string `json:"creepDeathsUnavailable"`
		OwnedUnits             string `json:"ownedUnits"`
	} `json:"markers"`
	Streams map[string]streamContract `json:"streams"`
}

func loadContract(t *testing.T) contract {
	t.Helper()
	path := filepath.Join("..", "..", "contract.json")
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("reading %s: %v", path, err)
	}
	var loaded contract
	if err := json.Unmarshal(raw, &loaded); err != nil {
		t.Fatalf("parsing %s: %v", path, err)
	}
	return loaded
}

// The prefixes are the whole status protocol. A stray character on either side
// turns "positions are sound, the creep stream is withheld" into a line the
// caller ignores, and the row is then banked as a complete parse.
func TestMarkerPrefixesMatchTheContract(t *testing.T) {
	c := loadContract(t)
	if creepDeathsUnavailablePrefix != c.Markers.CreepDeathsUnavailable {
		t.Errorf("creep-deaths marker = %q, contract says %q",
			creepDeathsUnavailablePrefix, c.Markers.CreepDeathsUnavailable)
	}
	if ownedUnitsPrefix != c.Markers.OwnedUnits {
		t.Errorf("owned-units marker = %q, contract says %q",
			ownedUnitsPrefix, c.Markers.OwnedUnits)
	}
}

// Every field the parser emits, and no field it does not. A tag added here
// without the contract would reach the store and be stripped by zod on read;
// a tag removed would leave the TypeScript side reading undefined.
func TestJSONTagsMatchTheContract(t *testing.T) {
	c := loadContract(t)
	types := map[string]reflect.Type{
		"positionSample": reflect.TypeOf(parse.Sample{}),
		"creepDeath":     reflect.TypeOf(parse.CreepDeath{}),
		"ownedUnit":      reflect.TypeOf(parse.OwnedUnit{}),
		// SPEC-0086 Task 2 (01.3-09). The time-aware sibling of ownedUnit.
		"ownedUnitSample": reflect.TypeOf(parse.OwnedUnitSample{}),
		"heroDeath":       reflect.TypeOf(parse.HeroDeath{}),
		"itemPurchase":    reflect.TypeOf(parse.ItemPurchase{}),
		"itemUse":         reflect.TypeOf(parse.ItemUse{}),
		"damage":          reflect.TypeOf(parse.DamageEvent{}),
		"modifierEvent":   reflect.TypeOf(parse.ModifierEvent{}),
		"playerRank":      reflect.TypeOf(parse.PlayerRank{}),
		"goldLostStep":    reflect.TypeOf(parse.GoldLostStep{}),
		"resourceSample":  reflect.TypeOf(parse.ResourceSample{}),
		"itemState":       reflect.TypeOf(parse.ItemStateSample{}),
		// Neither is a file-backed stream: they are the ELEMENT types of
		// `itemState.slots`'s two halves since SPEC-0085 (01.3-06) — the
		// static descriptor and the volatile per-tick delta. Both are covered
		// here because `tagsOf` reflects over TOP-LEVEL tags only, so a
		// nested struct left out of this map is held in sync by nothing.
		"itemStateDescriptor": reflect.TypeOf(parse.SlotDescriptor{}),
		"itemStateDelta":      reflect.TypeOf(parse.SlotDelta{}),
		// SPEC-0086, D-13 part 1 (01.3-08). The eleven observed-but-unread
		// combat-log types.
		"heal":             reflect.TypeOf(parse.HealEvent{}),
		"abilityCast":      reflect.TypeOf(parse.AbilityCast{}),
		"abilityTrigger":   reflect.TypeOf(parse.AbilityTrigger{}),
		"criticalDamage":   reflect.TypeOf(parse.CriticalDamage{}),
		"playerStats":      reflect.TypeOf(parse.PlayerStatsEvent{}),
		"teamBuildingKill": reflect.TypeOf(parse.TeamBuildingKill{}),
		"killStreak":       reflect.TypeOf(parse.KillStreak{}),
		"multiKill":        reflect.TypeOf(parse.MultiKill{}),
		"buyback":          reflect.TypeOf(parse.Buyback{}),
		"firstBlood":       reflect.TypeOf(parse.FirstBlood{}),
		"gameState":        reflect.TypeOf(parse.GameStateEvent{}),
		// Phase 1.5, 01.5-03 (D-01/D-04). The one message-layer stream — see
		// snakeCaseStreams below for why its comparison branches.
		"matchMetadataPlayer": reflect.TypeOf(parse.MatchMetadataPlayer{}),
		// Phase 1.5, 01.5-04 (D-02). The game-events stream — camelCase like
		// every combat-log-entry stream above (its own struct fields, not a
		// mirror of the wire's snake_case), so it is NOT in snakeCaseStreams.
		"gameEvent": reflect.TypeOf(parse.GameEvent{}),
	}
	if len(types) != len(c.Streams) {
		t.Fatalf("contract names %d streams, this test covers %d", len(c.Streams), len(types))
	}
	for name, goType := range types {
		t.Run(name, func(t *testing.T) {
			stream, named := c.Streams[name]
			if !named {
				t.Fatalf("contract has no stream %q", name)
			}
			if got := "parse." + goType.Name(); got != stream.GoType {
				t.Errorf("stream %q maps to %s, contract says %s", name, got, stream.GoType)
			}
			required, optional := tagsOf(goType)
			if snakeCaseStreams[name] {
				// Phase 1.5, 01.5-03 (D-01/D-04). Message-layer field names
				// are documented in the WIRE's own snake_case in
				// contract.json — matching the message-layer vocabulary
				// docs/REPLAY-FIELD-BARS.md and this phase's own CONTEXT.md
				// already use throughout (net_worth_rank, camps_stacked,
				// stun_duration, ...) — rather than the Go json tag's
				// camelCase every combat-log-entry stream above uses. The
				// comparison translates the REAL tag before asserting
				// equality, so a renamed/dropped field still fails this test
				// exactly as it would for any other stream; only the casing
				// convention differs, deliberately.
				required = camelToSnakeAll(required)
				optional = camelToSnakeAll(optional)
			}
			assertSameFields(t, "required", required, stream.Required)
			assertSameFields(t, "optional", optional, stream.Optional)
		})
	}
}

// snakeCaseStreams names every stream whose contract.json field list is
// documented in wire snake_case rather than the Go json tag's camelCase —
// today, the message layer only. See TestJSONTagsMatchTheContract's use of
// it for why.
var snakeCaseStreams = map[string]bool{
	"matchMetadataPlayer": true,
}

// camelToSnakeAll converts every element of names with camelToSnake.
func camelToSnakeAll(names []string) []string {
	out := make([]string, len(names))
	for i, n := range names {
		out[i] = camelToSnake(n)
	}
	return out
}

// camelToSnake converts a lowerCamelCase Go json tag (e.g. "netWorthRank")
// to the wire's own snake_case spelling ("net_worth_rank") — the inverse of
// what a Go struct tag already encodes, needed only to compare against a
// contract.json entry documented in the wire's own convention.
func camelToSnake(s string) string {
	var b strings.Builder
	for i, r := range s {
		if r >= 'A' && r <= 'Z' {
			if i > 0 {
				b.WriteByte('_')
			}
			b.WriteRune(r - 'A' + 'a')
		} else {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// tagsOf splits a struct's json tags by whether they carry `omitempty` —
// which IS the optionality, since that is what decides whether the key reaches
// the TypeScript side at all.
func tagsOf(goType reflect.Type) (required, optional []string) {
	for i := 0; i < goType.NumField(); i++ {
		tag, tagged := goType.Field(i).Tag.Lookup("json")
		if !tagged || tag == "-" {
			continue // unexported working state, deliberately not on the wire
		}
		parts := strings.Split(tag, ",")
		name := parts[0]
		if name == "" {
			continue
		}
		if slicesContain(parts[1:], "omitempty") {
			optional = append(optional, name)
			continue
		}
		required = append(required, name)
	}
	return required, optional
}

func slicesContain(values []string, needle string) bool {
	for _, value := range values {
		if value == needle {
			return true
		}
	}
	return false
}

func assertSameFields(t *testing.T, kind string, got, want []string) {
	t.Helper()
	sortedGot := append([]string(nil), got...)
	sortedWant := append([]string(nil), want...)
	sort.Strings(sortedGot)
	sort.Strings(sortedWant)
	if !reflect.DeepEqual(sortedGot, sortedWant) {
		t.Errorf("%s fields = %v, contract says %v", kind, sortedGot, sortedWant)
	}
}

// Every field in every stream names the QUESTION it answers (D-16), so adding
// a field without stating why it is banked is impossible rather than merely
// discouraged. The TypeScript mirror is
// apps/api/src/corpus/parserContract.test.ts's "names the question every
// field answers" — neither half is worth much alone, same as every other
// check in this file.
func TestEveryFieldNamesItsQuestion(t *testing.T) {
	c := loadContract(t)
	distinct := map[string]struct{}{}
	for name, stream := range c.Streams {
		fields := append(append([]string(nil), stream.Required...), stream.Optional...)
		fieldSet := map[string]struct{}{}
		for _, field := range fields {
			fieldSet[field] = struct{}{}
			question, has := stream.Questions[field]
			trimmed := strings.TrimSpace(question)
			if !has || trimmed == "" {
				t.Errorf("%s.%s has no question", name, field)
				continue
			}
			if !strings.HasSuffix(trimmed, "?") {
				t.Errorf("%s.%s is not phrased as a question: %q", name, field, trimmed)
			}
			if len(trimmed) < 25 {
				t.Errorf("%s.%s is too short to be one: %q", name, field, trimmed)
			}
			distinct[trimmed] = struct{}{}
		}
		// A key naming no field of this stream is a gate that silently stopped
		// covering it — the rename-or-orphan case a totality check alone misses.
		for key := range stream.Questions {
			if _, named := fieldSet[key]; !named {
				t.Errorf("%s.%s is an orphan question naming no field", name, key)
			}
		}
	}
	// The anti-vacuity floor, in TestTheContractIsNotEmpty's own register. 13 is
	// what one sentence pasted per stream would produce (one distinct string per
	// stream); 138 is what one-per-field authoring produces. 40 sits far above
	// the paste while leaving honest, policy-named grouping (SPEC-0045 §A.1's
	// "every field, no filtering" flags on `damage`/`modifierEvent`) room to
	// spare — a stream whose fields genuinely serve one policy question is the
	// case this floor allows for, not a loophole it closes.
	if len(distinct) < 40 {
		t.Fatalf("contract.json names only %d distinct questions — too close to "+
			"one sentence pasted per stream to be the real thing", len(distinct))
	}
}

// A contract that named nothing would pass every assertion above. This is the
// same anti-vacuity guard replayAcquisitionBoundary.test.ts carries, and for
// the same reason: a pin that can go green by reading an empty file is not one.
func TestTheContractIsNotEmpty(t *testing.T) {
	c := loadContract(t)
	if c.Markers.CreepDeathsUnavailable == "" || c.Markers.OwnedUnits == "" {
		t.Fatal("contract.json names no markers")
	}
	total := 0
	for _, stream := range c.Streams {
		total += len(stream.Required) + len(stream.Optional)
	}
	if total < 15 {
		t.Fatalf("contract.json names %d fields across %d streams — too few to be "+
			"the real wire", total, len(c.Streams))
	}
}
