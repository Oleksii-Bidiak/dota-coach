# Fixture: declared-only-unmarked

This document names `DOTA_COMBATLOG_FIXTURE_ONLY`, a type the fixture
inventory reports as declared by the proto but never observed on any
replay. No annotation appears anywhere near that name.

Used by `docsFieldAudit.test.ts` to assert the real script exits non-zero
and prints the availability header naming this type.
