package parse

import (
	"fmt"
	"sort"
	"unicode"

	"github.com/dotabuff/manta"
	"github.com/dotabuff/manta/dota"
	"google.golang.org/protobuf/proto"
	"google.golang.org/protobuf/reflect/protoreflect"
)

/**
 * messagecensus.go — the layer-3 census (Task 2, 01.3-12, D-04): what ONE
 * replay's net/demo/game messages actually carry, at parity with layer 1's
 * combat log — `declared` × `observed` × `read`, per CALLBACK and per
 * FIELD. Opt-in only (see censusjson.go's `includeMessages` and
 * cmd/replay-parser/main.go's `--census-messages`) — nothing on Extract's
 * production path ever registers these 282 callbacks.
 *
 * Interprets nothing, the same rule every other census file in this
 * package states in writing: names, counts and one bounded sample per
 * field path. No meanings.
 */

/**
 * messageNestedDepth bounds how many levels of nested MESSAGE-kind fields
 * the walker descends into, from the top-level message a callback hands
 * it. A cost/benefit knob, in censusSampleEvery's own register: each level
 * multiplies the field-path space a single message can contribute, and
 * `CSVCMsg_PacketEntities`-shaped messages nest deeply. Four levels is
 * enough to reach the field names that matter for a census (this is an
 * INVENTORY of names, not a full unpacking of every wire value) while
 * keeping one message's contribution bounded regardless of how deep the
 * real nesting goes.
 */
const messageNestedDepth = 4

/** messageStringSampleRuneCap bounds a string sample's length, in censusValueSetCap's own register — artifact hygiene, not a judgement about the game. */
const messageStringSampleRuneCap = 200

/** One field path's observation on ONE replay — reused across every callback and the game-event section, same shape combat log's censusFieldJSON already carries. */
type messageFieldObservation = censusFieldJSON

/**
 * declaredMessageFieldJSON is ONE declared field of ONE message type,
 * reflected out of the pinned proto with NO replay involved — the layer-3
 * analogue of layer 1's DeclaredCombatLogFields, but per-message rather
 * than per-entry-type, and carrying kind/cardinality/nested-message-name
 * rather than only a name.
 */
type declaredMessageFieldJSON struct {
	Kind        string `json:"kind"`
	Cardinality string `json:"cardinality"`
	/** The nested message's full proto name — only for MessageKind/GroupKind fields. */
	Message string `json:"message,omitempty"`
}

/** One callback's declared+observed halves on ONE replay (censusjson.go's CensusDocument.Messages). */
type censusMessageCallbackJSON struct {
	Message  string                              `json:"message"`
	Enum     string                              `json:"enum"`
	Family   string                              `json:"family"`
	Domain   bool                                `json:"domain"`
	Read     bool                                `json:"read"`
	Declared map[string]declaredMessageFieldJSON `json:"declared"`
	/** How many times this callback fired on this replay. */
	Occurrences int `json:"occurrences"`
	/**
	 * SampledOccurrences is set ONLY when messageCensus.sampleFirstN is
	 * engaged (the pre-registered budget broke; see this plan's own "Two
	 * decisions taken here" section) — nil on the shipped, uncapped default,
	 * never a zero standing in for "not measured".
	 */
	SampledOccurrences *int                               `json:"sampledOccurrences,omitempty"`
	Fields             map[string]messageFieldObservation `json:"fields"`
}

/**
 * censusGameEventDeclaredJSON records the RUNTIME declaration a replay's
 * own CMsgSource1LegacyGameEventList descriptor table carries — a
 * different KIND of "declared" than every other column in this artifact,
 * because the proto itself names no game-event names at all (D-03's
 * "unavailable" convention applied to a second place where the honest
 * answer is a sentence). Named explicitly rather than left to be inferred
 * from the shape.
 */
type censusGameEventDeclaredJSON struct {
	Note   string                             `json:"note"`
	Events map[string]censusGameEventTypeJSON `json:"events"`
}

/** One game event's runtime-declared shape: its numeric id and its ordered, named keys. */
type censusGameEventTypeJSON struct {
	EventID int32                    `json:"eventId"`
	Keys    []censusGameEventKeyJSON `json:"keys"`
}

/**
 * censusGameEventKeyJSON names a game-event key and its WIRE TYPE INTEGER
 * — never manta's own gameEventTypeNames label, which is unexported and
 * would be a hand-written table of the kind ADR-0015 bans to re-derive.
 * Plan 16's description layer earns the meaning of the integer, not this
 * one.
 */
type censusGameEventKeyJSON struct {
	Name     string `json:"name"`
	WireType int32  `json:"wireType"`
}

/** One replay's game-event section — declared-at-runtime × observed fire counts × read (from the generated GameEventNamesRead). */
type censusGameEventsJSON struct {
	Declared censusGameEventDeclaredJSON `json:"declared"`
	/** Fire count per event NAME (never TypeName()'s combat-log-enum decode). */
	Observed map[string]int `json:"observed"`
	Read     []string       `json:"read"`
}

/** censusMessagesJSON is CensusDocument's layer-3 section — nil unless the pass was asked to include it. */
type censusMessagesJSON struct {
	Manta      string                               `json:"manta"`
	Callbacks  map[string]censusMessageCallbackJSON `json:"callbacks"`
	GameEvents censusGameEventsJSON                 `json:"gameEvents"`
}

/**
 * messageCensus accumulates ONE replay's message-callback census. Built
 * fresh per CensusJSON call, never shared across replays — the TS-side
 * merge (apps/api/src/corpus/inventoryMerge.ts) is where cross-replay,
 * build-keyed accumulation happens (D-02), exactly as it already does for
 * layers 1 and 2.
 */
type messageCensus struct {
	byCallback map[string]*messageCallbackAccumulator
	gameEvents *gameEventCensus
	// sampleFirstN is the pre-registered budget cap (see this file's own
	// doc comment) — 0 means uncapped, the shipped default. Introduced only
	// if a measured run breaks the 5x-wall-clock / 2MB-artifact budget.
	sampleFirstN int
}

type messageCallbackAccumulator struct {
	occurrences        int
	sampledOccurrences int
	fields             map[string]*fieldAccumulator
}

type fieldAccumulator struct {
	setOn  int
	sample string
}

func newMessageCensus(sampleFirstN int) *messageCensus {
	return &messageCensus{
		byCallback:   map[string]*messageCallbackAccumulator{},
		gameEvents:   newGameEventCensus(),
		sampleFirstN: sampleFirstN,
	}
}

// sink is the MessageSink RegisterAllMessageCallbacks drives — the
// SAME parser.Start() pass that already produces layers 1 and 2 (D-10's
// "one read of the stream" constraint, extended to a third layer).
func (m *messageCensus) sink(callback string, message proto.Message) error {
	acc, ok := m.byCallback[callback]
	if !ok {
		acc = &messageCallbackAccumulator{fields: map[string]*fieldAccumulator{}}
		m.byCallback[callback] = acc
	}
	acc.occurrences++
	if m.sampleFirstN > 0 && acc.occurrences > m.sampleFirstN {
		// The pre-registered cap, engaged only when a measured run broke
		// the budget (see this file's doc comment) — occurrences keeps
		// counting (the honest total), field walking stops.
		return nil
	}
	acc.sampledOccurrences++
	walkMessageFields(message.ProtoReflect(), "", 0, nil, acc.fields)
	return nil
}

// walkMessageFields records one field-path observation per SET field of
// msg, recursing into singular MESSAGE-kind fields up to
// messageNestedDepth with a cycle guard on the message full names already
// on the current path (seen). A repeated field (list or map) contributes
// ONE path segment with a collapsed marker rather than one per element —
// its element count is carried in the sample, never expanded into
// per-index paths.
func walkMessageFields(
	msg protoreflect.Message, prefix string, depth int,
	seen map[protoreflect.FullName]bool, fields map[string]*fieldAccumulator,
) {
	msg.Range(func(fd protoreflect.FieldDescriptor, v protoreflect.Value) bool {
		path := prefix + string(fd.Name())

		switch {
		case fd.IsMap():
			recordField(fields, path, fmt.Sprintf("<map, %d entries>", v.Map().Len()))
			return true
		case fd.IsList():
			list := v.List()
			recordField(fields, path, fmt.Sprintf("<repeated, %d elements>", list.Len()))
			if isDescendableMessageKind(fd.Kind()) && list.Len() > 0 {
				descendIfAllowed(fd.Message().FullName(), depth, seen, func(nextSeen map[protoreflect.FullName]bool) {
					// Only the FIRST element — every element shares the same
					// message type, and this is a name inventory, not an
					// exhaustive per-element unpacking.
					walkMessageFields(list.Get(0).Message(), path+".", depth+1, nextSeen, fields)
				})
			}
			return true
		case isDescendableMessageKind(fd.Kind()):
			recordField(fields, path, fmt.Sprintf("<message %s>", fd.Message().FullName()))
			descendIfAllowed(fd.Message().FullName(), depth, seen, func(nextSeen map[protoreflect.FullName]bool) {
				walkMessageFields(v.Message(), path+".", depth+1, nextSeen, fields)
			})
			return true
		default:
			recordField(fields, path, renderMessageFieldSample(fd, v))
			return true
		}
	})
}

func isDescendableMessageKind(kind protoreflect.Kind) bool {
	return kind == protoreflect.MessageKind || kind == protoreflect.GroupKind
}

// descendIfAllowed runs body with a copy of seen plus full, unless the
// depth bound is already reached or full is already on the current path
// (a cycle) — a bug in the WALKER, never reported as a fact about the
// replay (the same discipline verifyKeyUnionNesting already applies to the
// entity census's own three predicates).
func descendIfAllowed(
	full protoreflect.FullName, depth int, seen map[protoreflect.FullName]bool,
	body func(next map[protoreflect.FullName]bool),
) {
	if depth >= messageNestedDepth {
		return
	}
	if seen[full] {
		return
	}
	next := make(map[protoreflect.FullName]bool, len(seen)+1)
	for k := range seen {
		next[k] = true
	}
	next[full] = true
	body(next)
}

func recordField(fields map[string]*fieldAccumulator, path, sample string) {
	acc, ok := fields[path]
	if !ok {
		acc = &fieldAccumulator{}
		fields[path] = acc
	}
	acc.setOn++
	if acc.sample == "" {
		acc.sample = sample
	}
}

// renderMessageFieldSample is the scalar-field rendering half of the three
// hostile-to-binary rules this file's own doc comment states: a BYTES
// field records only its length; a STRING sample is truncated at
// messageStringSampleRuneCap with an explicit marker; any rendering
// (string or otherwise) containing a non-printable character is replaced
// wholesale by a length statement — never a raw byte reaches a
// git-tracked artifact. A single NUL byte would make git treat the whole
// artifact as binary, at which point the readable diff that is the entire
// point of a generated artifact stops existing.
func renderMessageFieldSample(fd protoreflect.FieldDescriptor, v protoreflect.Value) string {
	if fd.Kind() == protoreflect.BytesKind {
		return fmt.Sprintf("<%d bytes>", len(v.Bytes()))
	}
	if fd.Kind() == protoreflect.StringKind {
		return renderPrintableStringSample(v.String())
	}
	return guardNonPrintable(fmt.Sprintf("%v", v.Interface()))
}

func renderPrintableStringSample(s string) string {
	guarded := guardNonPrintable(s)
	if guarded != s {
		return guarded
	}
	runes := []rune(s)
	if len(runes) > messageStringSampleRuneCap {
		return fmt.Sprintf("%s...<truncated, %d runes total>",
			string(runes[:messageStringSampleRuneCap]), len(runes))
	}
	return s
}

// guardNonPrintable replaces s wholesale with a length statement the
// moment ANY rune in it is not printable — never a partial redaction,
// which would still risk a stray control byte reaching the file.
func guardNonPrintable(s string) string {
	for _, r := range s {
		if !unicode.IsPrint(r) {
			return fmt.Sprintf("<%d bytes, non-printable>", len(s))
		}
	}
	return s
}

func cardinalityLabel(c protoreflect.Cardinality) string {
	switch c {
	case protoreflect.Optional:
		return "optional"
	case protoreflect.Required:
		return "required"
	case protoreflect.Repeated:
		return "repeated"
	default:
		return "unknown"
	}
}

// declaredFieldsOf reflects every declared field of row's message type —
// NO replay involved, the same "declared is a property of the pinned
// LIBRARY" rule layer 1's DeclaredCombatLogFields already states. Called
// for all 282 rows every time, including the ones no replay ever carries,
// which is what makes layer 3 parity with layer 1 rather than an
// observation log.
func declaredFieldsOf(row DeclaredMessage) map[string]declaredMessageFieldJSON {
	descriptor := row.New().ProtoReflect().Descriptor()
	fields := descriptor.Fields()
	out := make(map[string]declaredMessageFieldJSON, fields.Len())
	for i := 0; i < fields.Len(); i++ {
		fd := fields.Get(i)
		entry := declaredMessageFieldJSON{
			Kind:        fd.Kind().String(),
			Cardinality: cardinalityLabel(fd.Cardinality()),
		}
		if isDescendableMessageKind(fd.Kind()) {
			entry.Message = string(fd.Message().FullName())
		}
		out[string(fd.Name())] = entry
	}
	return out
}

// --- game events (Task 2, 01.3-12, D-04) ------------------------------

type gameEventKeyRecord struct {
	name     string
	wireType int32
}

type gameEventDeclaration struct {
	eventID int32
	keys    []gameEventKeyRecord
}

type gameEventCensus struct {
	declared map[string]*gameEventDeclaration // event name -> declaration
	byID     map[int32]string                 // event id -> event name, for resolving fires
	observed map[string]int                   // event name -> fire count
}

func newGameEventCensus() *gameEventCensus {
	return &gameEventCensus{
		declared: map[string]*gameEventDeclaration{},
		byID:     map[int32]string{},
		observed: map[string]int{},
	}
}

// onGameEventList is the Callbacks.OnCMsgSource1LegacyGameEventList
// handler — the descriptor table a replay's OWN wire carries names and
// keys. Never mapped to manta's unexported gameEventTypeNames labels; the
// wire type stays an integer here (this file's own doc comment).
func (g *gameEventCensus) onGameEventList(m *dota.CMsgSource1LegacyGameEventList) error {
	for _, d := range m.GetDescriptors() {
		name := d.GetName()
		keys := make([]gameEventKeyRecord, 0, len(d.GetKeys()))
		for _, k := range d.GetKeys() {
			keys = append(keys, gameEventKeyRecord{name: k.GetName(), wireType: k.GetType()})
		}
		g.declared[name] = &gameEventDeclaration{eventID: d.GetEventid(), keys: keys}
		g.byID[d.GetEventid()] = name
	}
	return nil
}

// onGameEvent is the Callbacks.OnCMsgSource1LegacyGameEvent handler —
// counts fires per event NAME, resolved through the descriptor table
// above. An event id this pass never saw a descriptor for is skipped
// (nothing to name it with) rather than counted under a synthetic key.
func (g *gameEventCensus) onGameEvent(m *dota.CMsgSource1LegacyGameEvent) error {
	name, ok := g.byID[m.GetEventid()]
	if !ok {
		return nil
	}
	g.observed[name]++
	return nil
}

// registerMessageCensus wires the 282 generated callbacks plus the two
// game-event registrations onto c, all forwarding into census — the ONE
// place this repo registers OnCMsgSource1LegacyGameEventList /
// OnCMsgSource1LegacyGameEvent a SECOND time. manta's parser.go already
// registers its own internal handlers on those same two callbacks
// (parser.go:114-115) to resolve names for GameEvent.TypeName() /
// OnGameEvent — this is SAFE and deliberate: manta appends handlers to a
// slice (callbacks.go's own pattern, `c.onX = append(c.onX, fn)`), so both
// this census's handler and manta's own internal one fire, in the order
// registered. Do not "fix" this as a duplicate.
func registerMessageCensus(c *manta.Callbacks, census *messageCensus) {
	RegisterAllMessageCallbacks(c, census.sink)
	c.OnCMsgSource1LegacyGameEventList(census.gameEvents.onGameEventList)
	c.OnCMsgSource1LegacyGameEvent(census.gameEvents.onGameEvent)
}

// buildMessagesDocument composes census into the layer-3 section of
// CensusDocument — declared fields for ALL 282 rows (library property, no
// replay needed) joined with THIS replay's observed occurrences/fields
// (census property), plus the game-event mechanism as its own sibling
// section (never folded into the 282).
func buildMessagesDocument(census *messageCensus) censusMessagesJSON {
	callbacks := make(map[string]censusMessageCallbackJSON, len(DeclaredMessages))
	for _, row := range DeclaredMessages {
		entry := censusMessageCallbackJSON{
			Message:  row.Message,
			Enum:     row.Enum,
			Family:   row.Family,
			Domain:   row.Domain,
			Read:     row.Read,
			Declared: declaredFieldsOf(row),
			Fields:   map[string]messageFieldObservation{},
		}
		if acc, seen := census.byCallback[row.Callback]; seen {
			entry.Occurrences = acc.occurrences
			if census.sampleFirstN > 0 {
				sampled := acc.sampledOccurrences
				entry.SampledOccurrences = &sampled
			}
			for path, fieldAcc := range acc.fields {
				entry.Fields[path] = messageFieldObservation{
					SetOn:  fieldAcc.setOn,
					Sample: fieldAcc.sample,
				}
			}
		}
		callbacks[row.Callback] = entry
	}

	declaredEvents := make(map[string]censusGameEventTypeJSON, len(census.gameEvents.declared))
	for name, decl := range census.gameEvents.declared {
		keys := make([]censusGameEventKeyJSON, 0, len(decl.keys))
		for _, k := range decl.keys {
			keys = append(keys, censusGameEventKeyJSON{Name: k.name, WireType: k.wireType})
		}
		declaredEvents[name] = censusGameEventTypeJSON{EventID: decl.eventID, Keys: keys}
	}

	// make(..., 0, ...) rather than append(nil, ...): appending zero elements
	// to a nil slice STAYS nil, which encoding/json renders as `null` —
	// exactly the ambiguity D-03's "unavailable" convention exists to avoid
	// elsewhere in this file. The read column must render as `[]` when
	// empty, an explicit "checked and found none", never a bare `null`.
	read := make([]string, 0, len(GameEventNamesRead))
	read = append(read, GameEventNamesRead...)
	sort.Strings(read)

	return censusMessagesJSON{
		Manta:     MantaVersion(),
		Callbacks: callbacks,
		GameEvents: censusGameEventsJSON{
			Declared: censusGameEventDeclaredJSON{
				Note: "declared AT RUNTIME by this replay's own CMsgSource1LegacyGameEventList " +
					"descriptor table — the proto itself declares NO game-event names at all; " +
					"this is D-03's \"unavailable\" convention applied a second time, to a " +
					"different kind of declaration than the proto membership test the 282 " +
					"callbacks above use.",
				Events: declaredEvents,
			},
			Observed: census.gameEvents.observed,
			Read:     read,
		},
	}
}
