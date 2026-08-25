package parse

import (
	"strings"
	"testing"

	"github.com/dotabuff/manta/dota"
)

func TestBytesFieldRendersAsALength(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	msg := &dota.CSteam_Voice_Encoding{VoiceData: []byte{1, 2, 3, 4, 5}}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	acc, ok := fields["voice_data"]
	if !ok {
		t.Fatalf("expected a voice_data field observation, got %v", fields)
	}
	if acc.setOn != 1 {
		t.Errorf("setOn = %d, want 1", acc.setOn)
	}
	if acc.sample != "<5 bytes>" {
		t.Errorf("sample = %q, want a length statement", acc.sample)
	}
}

func TestOverLongStringIsTruncatedWithItsMarker(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	long := strings.Repeat("a", messageStringSampleRuneCap+50)
	msg := &dota.CDemoConsoleCmd{Cmdstring: &long}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	acc, ok := fields["cmdstring"]
	if !ok {
		t.Fatalf("expected a cmdstring field observation, got %v", fields)
	}
	if !strings.Contains(acc.sample, "truncated") {
		t.Errorf("sample = %q, want a truncation marker", acc.sample)
	}
	prefix := strings.Repeat("a", messageStringSampleRuneCap)
	if !strings.HasPrefix(acc.sample, prefix) {
		t.Errorf("sample does not lead with exactly the rune cap's worth of the original string: %q", acc.sample)
	}
	if strings.HasPrefix(acc.sample, prefix+"a") {
		t.Errorf("sample carries MORE than the rune cap's worth of the original string before truncating: %q", acc.sample)
	}
}

func TestShortStringRoundTripsUntouched(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	short := "hello"
	msg := &dota.CDemoConsoleCmd{Cmdstring: &short}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	acc, ok := fields["cmdstring"]
	if !ok {
		t.Fatalf("expected a cmdstring field observation, got %v", fields)
	}
	if acc.sample != "hello" {
		t.Errorf("sample = %q, want the untouched string", acc.sample)
	}
}

func TestNestedMessageProducesADottedPath(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	msg := &dota.CDemoFileInfo{
		GameInfo: &dota.CGameInfo{
			Dota: &dota.CGameInfo_CDotaGameInfo{},
		},
	}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	if _, ok := fields["game_info"]; !ok {
		t.Errorf("expected a top-level game_info observation, got %v", fields)
	}
	if _, ok := fields["game_info.dota"]; !ok {
		t.Errorf("expected a dotted game_info.dota observation from the recursive walk, got %v", fields)
	}
}

func TestUnsetFieldProducesNoPath(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	// PlaybackFrames is deliberately left unset — proto2 explicit presence
	// (this package's own pointer-field convention) means an unset field
	// must not appear in Range's walk at all, exactly as
	// censusjson.go's onCombatLogEntry already documents for the combat
	// log's own pointer fields.
	msg := &dota.CDemoFileInfo{}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	if _, ok := fields["playback_frames"]; ok {
		t.Errorf("an unset field must not appear in the walk, got an entry: %v", fields["playback_frames"])
	}
	if len(fields) != 0 {
		t.Errorf("expected no field observations on an entirely empty message, got %v", fields)
	}
}

func TestRepeatedFieldProducesOneCollapsedPath(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	msg := &dota.CMsgClientPingData{RelayCodes: []uint32{1, 2, 3}}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	acc, ok := fields["relay_codes"]
	if !ok {
		t.Fatalf("expected ONE relay_codes observation, got %v", fields)
	}
	if acc.setOn != 1 {
		t.Errorf("a repeated field must contribute exactly ONE path observation per message, setOn = %d", acc.setOn)
	}
	if !strings.Contains(acc.sample, "3") {
		t.Errorf("sample = %q, want the element count (3) carried in it", acc.sample)
	}
	for name := range fields {
		if name != "relay_codes" {
			t.Errorf("unexpected per-index path %q — a repeated field must never expand into one path per index", name)
		}
	}
}

func TestNonPrintableStringIsReplacedByALengthStatement(t *testing.T) {
	fields := map[string]*fieldAccumulator{}
	dirty := "hello\x00world"
	msg := &dota.CDemoConsoleCmd{Cmdstring: &dirty}
	walkMessageFields(msg.ProtoReflect(), "", 0, nil, fields)

	acc, ok := fields["cmdstring"]
	if !ok {
		t.Fatalf("expected a cmdstring field observation, got %v", fields)
	}
	if strings.ContainsRune(acc.sample, 0) {
		t.Fatalf("a NUL byte reached the sample — this must never happen: %q", acc.sample)
	}
	if !strings.Contains(acc.sample, "non-printable") {
		t.Errorf("sample = %q, want a non-printable length statement", acc.sample)
	}
}

func TestDeclaredFieldsOfListsEveryFieldWithNoReplay(t *testing.T) {
	var row DeclaredMessage
	for _, r := range DeclaredMessages {
		if r.Message == "CDemoFileInfo" {
			row = r
			break
		}
	}
	if row.Message == "" {
		t.Fatal("CDemoFileInfo is not one of the generated rows")
	}
	declared := declaredFieldsOf(row)
	for _, name := range []string{"playback_time", "playback_ticks", "playback_frames", "game_info"} {
		if _, ok := declared[name]; !ok {
			t.Errorf("declaredFieldsOf(CDemoFileInfo) is missing %q", name)
		}
	}
	// The FULL proto name, package-qualified (declaredMessageFieldJSON's own
	// doc comment) — never the bare Go type name, which would collide the
	// moment two packages declared a same-named message.
	if declared["game_info"].Message != "dota.CGameInfo" {
		t.Errorf("game_info.Message = %q, want dota.CGameInfo", declared["game_info"].Message)
	}
}
