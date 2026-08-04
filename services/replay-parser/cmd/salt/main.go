// Command salt mints replay salts for FINISHED matches through the Dota 2
// Game Coordinator (SPEC-0038 Stages A2/A3).
//
// Fair play: post-match only. It sends exactly one application message,
// CMsgGCMatchDetailsRequest, for a match id supplied by the caller, and reads
// replay_salt + cluster off the response. It never touches the local game
// process, never reads memory, never automates input, and never asks the GC
// about a match that has not ended — the live-data families the dependency
// also exposes are blocked by internal/fairplay/allowlist_test.go, which runs
// in `go test ./...`.
//
// Credentials arrive as ONE JSON LINE ON STDIN and are never accepted through
// argv (visible in process listings) or the environment. Nothing is written to
// disk: paralin/go-steam does not expose the auth token it obtains, so there
// is nothing to persist even if we wanted to, and each run authenticates
// afresh. That is also why relogs are capped — Steam rate-limits password
// logons, so an unbounded retry loop would become a login loop.
//
//	echo '{"username":"..","password":"..","matchIds":[8925566573]}' | salt
//
// One JSON result line per match id on stdout; diagnostics on stderr.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"time"

	dota2 "github.com/paralin/go-dota2"
	devents "github.com/paralin/go-dota2/events"
	"github.com/paralin/go-steam"
	"github.com/sirupsen/logrus"
)

// How long to wait for the GC session before giving up. The GC's failure mode
// is SILENCE — no error packet, no reason code — so a timeout is the only
// signal we ever get, and it must be attributed by the caller rather than read
// as "the route does not work" (SPEC-0038 §Stage A1 pre-flight).
const helloTimeout = 45 * time.Second

// Total budget for one run, so a wedged session cannot hang an operator.
const runTimeout = 3 * time.Minute

// Login attempts per run. Two, not "until it works": every attempt is a full
// credential auth against a service that rate-limits them.
const maxLoginAttempts = 2

type request struct {
	Username string   `json:"username"`
	Password string   `json:"password"`
	MatchIDs []uint64 `json:"matchIds"`
}

type result struct {
	MatchID uint64 `json:"matchId"`
	// Salt is omitted rather than zeroed on failure: a zero salt is a valid-
	// looking number that would build a URL and 404, so it must never be
	// emitted as if it were an answer.
	Salt    uint32 `json:"salt,omitempty"`
	Cluster uint32 `json:"cluster,omitempty"`
	Result  uint32 `json:"result,omitempty"`
	Error   string `json:"error,omitempty"`
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintf(os.Stderr, "salt: %v\n", err)
		os.Exit(1)
	}
}

func readRequest() (*request, error) {
	line, err := bufio.NewReader(os.Stdin).ReadString('\n')
	if err != nil && err != io.EOF {
		return nil, fmt.Errorf("reading stdin: %w", err)
	}
	req := &request{}
	if err := json.Unmarshal([]byte(line), req); err != nil {
		return nil, fmt.Errorf("stdin is not a JSON request: %w", err)
	}
	if req.Username == "" || req.Password == "" {
		return nil, fmt.Errorf("username and password are required on stdin")
	}
	if len(req.MatchIDs) == 0 {
		return nil, fmt.Errorf("no match ids given")
	}
	return req, nil
}

func run() error {
	req, err := readRequest()
	if err != nil {
		return err
	}

	logger := logrus.New()
	logger.SetOutput(os.Stderr)
	// Info, not Debug: go-steam's debug output includes session material.
	logger.SetLevel(logrus.InfoLevel)

	client := steam.NewClient()
	dota := dota2.New(client, logger)
	defer dota.Close()

	ctx, cancel := context.WithTimeout(context.Background(), runTimeout)
	defer cancel()

	welcomed := make(chan struct{})
	failed := make(chan error, 1)
	go handleEvents(client, dota, req, welcomed, failed)

	client.Connect()

	select {
	case <-welcomed:
	case err := <-failed:
		return err
	case <-time.After(helloTimeout):
		return fmt.Errorf(
			"no GC session within %s. The GC never answers with a reason, so this is "+
				"ambiguous by construction: the usual causes are the account holding the "+
				"'playing' slot in another session (log the Steam client out of it), a "+
				"missing Dota 2 license, or the GC being down. It is NOT by itself a "+
				"verdict on the route",
			helloTimeout,
		)
	case <-ctx.Done():
		return fmt.Errorf("run budget of %s exhausted before a session", runTimeout)
	}

	encoder := json.NewEncoder(os.Stdout)
	for _, matchID := range req.MatchIDs {
		encoder.Encode(requestOne(ctx, dota, matchID)) //nolint:errcheck,errchkjson
	}
	return nil
}

// requestOne asks the GC for ONE finished match's details. This is the only
// application message this binary is permitted to send.
func requestOne(ctx context.Context, dota *dota2.Dota2, matchID uint64) result {
	reqCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()

	resp, err := dota.RequestMatchDetails(reqCtx, matchID)
	if err != nil {
		return result{MatchID: matchID, Error: err.Error()}
	}
	match := resp.GetMatch()
	if match == nil || match.GetReplaySalt() == 0 {
		return result{
			MatchID: matchID,
			Result:  resp.GetResult(),
			Error:   "no replay salt in the response",
		}
	}
	return result{
		MatchID: matchID,
		Salt:    match.GetReplaySalt(),
		Cluster: match.GetCluster(),
		Result:  resp.GetResult(),
	}
}

// handleEvents drives the Steam login and the GC handshake. Both the Steam
// client's own events and go-dota2's (which are emitted onto the same channel)
// arrive here.
func handleEvents(
	client *steam.Client,
	dota *dota2.Dota2,
	req *request,
	welcomed chan<- struct{},
	failed chan<- error,
) {
	attempts := 0
	for event := range client.Events() {
		switch e := event.(type) {
		case *steam.ConnectedEvent:
			attempts++
			if attempts > maxLoginAttempts {
				failed <- fmt.Errorf(
					"giving up after %d login attempts — Steam rate-limits password "+
						"logons and this binary re-authenticates every run, so retrying "+
						"harder makes the next run fail too",
					maxLoginAttempts,
				)
				return
			}
			client.Auth.LogOn(context.Background(), &steam.LogOnDetails{
				Username:           req.Username,
				Password:           req.Password,
				DeviceFriendlyName: "dotacoach-salt",
			})

		case *steam.LoggedOnEvent:
			// Report app 570 as played, then open the GC session. The playing
			// slot is exclusive per account: if another session holds it, the
			// GC simply never answers.
			dota.SetPlaying(true)
			dota.SayHello()

		case *steam.LogOnFailedEvent:
			failed <- fmt.Errorf("Steam refused the logon: %v", e.Result)
			return

		case *steam.DisconnectedEvent:
			failed <- fmt.Errorf("disconnected from Steam before a GC session")
			return

		case error:
			failed <- e
			return
		}

		// go-dota2 emits its welcome onto this same channel, so readiness costs
		// no messages. An earlier version polled RequestMatchDetails until it
		// stopped returning ErrNotReady — those are REAL GC requests, up to one
		// a second, which would have blown the 12/day cap on the handshake
		// alone before a single match was asked about.
		if _, ok := event.(*devents.ClientWelcomed); ok {
			select {
			case welcomed <- struct{}{}:
			default:
			}
		}
	}
}
