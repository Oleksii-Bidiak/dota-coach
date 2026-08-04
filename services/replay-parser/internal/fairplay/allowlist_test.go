// Package fairplay holds the mechanical containment test for the Game
// Coordinator client (SPEC-0038 Stage A1, acceptance criterion A-H5).
//
// Why a test and not a code review: `go-dota2` is a GENERAL GC client. Besides
// the one message this repo is allowed to send, it exposes spectate, watch,
// find-top-SourceTV-games, lobby, party and chat — every one of which returns
// or manipulates the state of a match that has not ended. Those are Red under
// `.claude/rules/fair-play.md` item 1, unconditionally: a match still being
// played has no "later", so there is no capture-for-later reading of them.
//
// The subtlety that makes a naive pin useless: the named wrappers are thin
// conveniences over two generic primitives — `(*Dota2).write(messageType
// uint32, msg proto.Message)` and `(*Dota2).MakeRequest(ctx, reqMsgID, req,
// respMsgID, resp)`. Both take a raw message id and any proto.Message, so
// blocking `SpectateFriendGame` alone would still allow
// `d.write(uint32(protocol.EDOTAGCMsg_k_EMsgGCSpectateFriendGame), ...)`.
// This test therefore blocks THREE layers: wrapper names, protobuf type names,
// and the message-id enum constants.
package fairplay

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// The single GC application message this repository may send, plus the session
// plumbing that opening a GC connection requires. Anything else is a finding.
var allowed = []string{
	"RequestMatchDetails",          // go-dota2's 1:1 wrapper for the pair below
	"k_EMsgGCMatchDetailsRequest",  // finished-match details: replay_salt, cluster
	"k_EMsgGCMatchDetailsResponse", //
	"k_EMsgGCClientHello",          // session handshake, carries no match state
	"SetPlaying",                   // reports app 570 as played; required for the GC
	"SayHello",                     //
}

// Every live-match capability the dependency makes reachable. Grouped by the
// layer it would be reached through, because all three must be blocked.
var forbidden = []string{
	// --- layer 1: the exported convenience wrappers ---
	"SpectateFriendGame",
	"SendWatchGame",
	"CancelWatchGame",
	"SendWatchingBroadcast",
	"FindTopSourceTVGames",
	"CreateSpectatorLobby",
	"SetSpectatorLobbyDetails",
	"SendSpectatorLobbyGameDetails",
	"ListLobbySpectator",
	"CreateLobby",
	"JoinLobby",
	"LaunchLobby",
	"LeaveLobby",
	"LeaveCreateLobby",
	"LeaveParty",
	"RespondPartyInvite",
	"JoinPartyFromBeacon",
	"SendChannelMessage",
	"SendChatMessage",
	"JoinChatChannel",

	// --- layer 2: the protobuf types, reachable via a hand-rolled write ---
	"CMsgSpectateFriendGame",
	"CMsgWatchGame",
	"CMsgCancelWatchGame",
	"CMsgClientToGCWatchingBroadcast",
	"CMsgClientToGCFindTopSourceTVGames",
	"CMsgGCToClientFindTopSourceTVGamesResponse",
	"CMsgCreateSpectatorLobby",
	"CMsgSetSpectatorLobbyDetails",
	"CMsgServerToGCRealtimeStats",
	"CMsgDOTARealtimeGameStats",
	"CMsgPracticeLobby",
	"CMsgFlipLobbyTeams",

	// --- layer 3: the message-id constants those writes would need ---
	"k_EMsgGCSpectateFriendGame",
	"k_EMsgGCWatchGame",
	"k_EMsgGCCancelWatchGame",
	"k_EMsgClientToGCWatchingBroadcast",
	"k_EMsgClientToGCFindTopSourceTVGames",
	"k_EMsgClientToGCCreateSpectatorLobby",
	"k_EMsgGCPracticeLobby",
	"k_EMsgGCLobby",
	"k_EMsgGCLeaveParty",
	"k_EMsgGCPartyInviteResponse",
	"k_EMsgGCChatMessage",

	// --- the Steam Web API live endpoints, same rule, different transport ---
	"GetTopLiveGame",
	"GetTopLiveEventGame",
	"GetLiveLeagueGames",
	"GetTopWeekendTourneyGames",
	"GetRealtimeStats",
	"IDOTA2MatchStats_570",
}

// serviceRoot walks up from this file to services/replay-parser.
func serviceRoot(t *testing.T) string {
	t.Helper()
	root, err := filepath.Abs(filepath.Join("..", ".."))
	if err != nil {
		t.Fatalf("resolving service root: %v", err)
	}
	return root
}

// goSources returns every .go file in the service, excluding this test — which
// necessarily contains every forbidden string and would otherwise fail itself.
func goSources(t *testing.T, root string) []string {
	t.Helper()
	var files []string
	err := filepath.WalkDir(root, func(path string, entry os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if entry.IsDir() {
			if entry.Name() == "bin" || entry.Name() == "data" {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") {
			return nil
		}
		if strings.HasSuffix(path, "allowlist_test.go") {
			return nil
		}
		files = append(files, path)
		return nil
	})
	if err != nil {
		t.Fatalf("walking %s: %v", root, err)
	}
	return files
}

func TestNoLiveMatchCapabilityIsReachable(t *testing.T) {
	root := serviceRoot(t)
	for _, file := range goSources(t, root) {
		source, err := os.ReadFile(file)
		if err != nil {
			t.Fatalf("reading %s: %v", file, err)
		}
		text := string(source)
		for _, banned := range forbidden {
			if strings.Contains(text, banned) {
				rel, _ := filepath.Rel(root, file)
				t.Errorf(
					"%s references %q — that is live-match state, Red under fair-play item 1 regardless of caller or intent. "+
						"A match that has not ended has no 'later', so there is no capture-for-later reading of it.",
					rel, banned,
				)
			}
		}
	}
}

// The positive half: whatever GC message ids the service DOES name must all be
// on the allowlist. A pin that only forbids known-bad names goes stale the day
// the dependency adds a capability nobody has heard of yet.
func TestOnlyTheAllowedGCMessagesAreNamed(t *testing.T) {
	root := serviceRoot(t)
	permitted := make(map[string]bool, len(allowed))
	for _, name := range allowed {
		permitted[name] = true
	}

	for _, file := range goSources(t, root) {
		source, err := os.ReadFile(file)
		if err != nil {
			t.Fatalf("reading %s: %v", file, err)
		}
		for _, token := range identifiers(string(source)) {
			if !strings.Contains(token, "k_EMsg") {
				continue
			}
			if permitted[token] {
				continue
			}
			rel, _ := filepath.Rel(root, file)
			t.Errorf(
				"%s names GC message %q, which is not on the allowlist. "+
					"SPEC-0038 A-H5 permits exactly one outbound application message "+
					"(k_EMsgGCMatchDetailsRequest) plus the session handshake; widening "+
					"that set is a founder decision, not a code change.",
				rel, token,
			)
		}
	}
}

// identifiers splits source into Go-identifier-ish tokens. Deliberately crude:
// it only has to find k_EMsg* names, and over-splitting is safe here.
func identifiers(text string) []string {
	return strings.FieldsFunc(text, func(r rune) bool {
		return !(r == '_' ||
			(r >= 'a' && r <= 'z') ||
			(r >= 'A' && r <= 'Z') ||
			(r >= '0' && r <= '9'))
	})
}
