# Fixture: absent-by-record-unmarked

This document names `DOTA_COMBATLOG_LOCATION` — one of the 25 names the
real script's own `ABSENT_BY_RECORD` map records as absent by hand. No
annotation appears anywhere near that name.

Used by `docsFieldAudit.test.ts` to assert the ABSENT_BY_RECORD skip
bypasses the existence check only: this citation still fails the
availability check even though the name is recorded absent.
