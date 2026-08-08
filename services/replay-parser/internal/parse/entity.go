package parse

// entity is the slice of manta.Entity this package actually reads — five
// methods, all of them already exported, so `*manta.Entity` satisfies it
// implicitly and there is no adapter anywhere.
//
// It exists for one reason: without it the extractor cannot be tested at all.
// manta.Entity has only unexported fields and its Get dereferences an
// unexported class pointer, so no test can construct one, and the ONLY
// evidence that hero identity, ownership and position tracking work would be a
// run against a real replay — which expires in under 57 days and cannot be
// re-acquired (ADR-0013). An interface here turns "the proof expires" into
// "the proof is committed data".
//
// Deliberately narrow. It is not a general port and nothing implements it in
// production: widening it means the extractor started reading something new,
// which is exactly the change worth noticing in a diff.
type entity interface {
	Get(name string) any
	GetString(name string) (string, bool)
	GetClassName() string
	GetIndex() int32
	GetSerial() int32
}
