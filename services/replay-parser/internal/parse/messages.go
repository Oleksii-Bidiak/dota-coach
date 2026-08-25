package parse

import (
	"github.com/dotabuff/manta"
	"google.golang.org/protobuf/proto"
)

/**
 * messages.go — the small stable surface `messages_gen.go`'s generated
 * table plugs into (Task 1, 01.3-12, D-04).
 *
 * Three facts a reader needs, stated once here rather than scattered
 * across 282 generated rows: manta has NO generic dispatch hook for
 * message callbacks — `callbacks.go`'s `callByDemoType` switches on an
 * unexported `int32`, so there is no analog of this package's own combat-
 * log dispatcher to call. The table below (`DeclaredMessages`,
 * `messages_gen.go`) is GENERATED and never hand-edited — a fix belongs in
 * `internal/gen/messages`. The sink is given the CALLBACK name, not the
 * message TYPE name, because 282 callbacks share only 281 distinct types
 * (`OnCDemoSignonPacket` and `OnCDemoPacket` both carry `CDemoPacket`), so
 * the type name alone cannot tell two rows apart.
 */

// MessageSink receives one message-callback firing.
type MessageSink func(callback string, message proto.Message) error

// DeclaredMessage is one row of the generated DeclaredMessages table.
type DeclaredMessage struct {
	Callback string
	Message  string
	Enum     string
	Family   string
	Domain   bool
	Read     bool
	New      func() proto.Message
	Register func(c *manta.Callbacks, sink MessageSink)
}

// RegisterAllMessageCallbacks registers every row of DeclaredMessages onto
// c, each forwarding to sink under its own CALLBACK name. Opt-in only —
// nothing in this package calls this from Extract's production path; see
// messagecensus.go and cmd/replay-parser/main.go's --census-messages flag
// for the one caller that does.
func RegisterAllMessageCallbacks(c *manta.Callbacks, sink MessageSink) {
	for _, row := range DeclaredMessages {
		row.Register(c, sink)
	}
}
