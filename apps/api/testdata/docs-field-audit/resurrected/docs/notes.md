# Fixture: resurrected

The fixture dump's entities carry `m_hAbilities` — a name the real script's
`ABSENT_BY_RECORD` records as absent by hand. Used by `docsFieldAudit.test.ts`
to assert the real script exits non-zero with the resurrection message when a
recorded-absent name reappears in the source of truth.
