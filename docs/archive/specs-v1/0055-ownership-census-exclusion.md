> [!WARNING]
> **HISTORICAL — NON-NORMATIVE. Quarantined 2026-09-03.**
> This file is a record of what was decided or measured at a point in time.
> It is **not** an instruction, **not** a contract, and **not** a source of
> truth about the system as it is today. Do not treat any sentence here as a
> rule, a prohibition, or a licence. Nothing in `docs/archive/` may be cited
> to justify or refuse work.
> The live contracts are `CLAUDE.md`, `.claude/rules/`, `docs/ARCHITECTURE.md`
> and the generated files under `docs/generated/`.

# Spec: ownership via census exclusion — branch ②, with the referee, and unit names as game knowledge

- **Status:** **§B MEASURED AND FAILED, §C SHIPPED (2026-08-12)** — the probe
  ran, its first kill-rule answered FAIL, and the spec's own instruction was
  obeyed: nothing was wired. Branch ② is closed on evidence, not on opinion —
  the census names every hero in every match, so «exclusion» has nothing to
  exclude. The knowledge half is in `docs/REPLAY-INVENTORY.md` Part 3.
  Walkthrough queued in `docs/BACKLOG.md`.
  _Original status: approved (founder, 2026-08-12 sitting: branch ② chosen over
  ①; requirement attached the same day — see §Problem)_
- **Owner:** founder
- **Related:** SPEC-0048 (the kill-edge join and its §A probe), SPEC-0035 (the
  hand-written class→name ban), SPEC-0041 (`killerJoinProbe`), BACKLOG
  «`ownedUnits` знає власників…» line, `docs/PRODUCT.md` stories W2/W3.

## Problem / why

The damage view attributes a unit's damage to its owner only when the unit
has KILLED something (`creepDeaths.attackerUnit` / `heroDeaths.killerUnit` —
the SPEC-0048 edge). A unit that only DEALS damage stays an orphan: **4 of 16
damage-stream matches got nothing from the join while the `ownedUnits` census
is present on all 16**. The census knows owners the kill-edge never sees, and
today we cannot apply that knowledge because the census speaks CLASSES
(`…ShadowShaman_SerpentWard`) while the damage stream speaks NAMES
(`npc_dota_shadow_shaman_ward_1`), and the replay itself carries no edge
between the two vocabularies (measured: `m_iUnitNameIndex` resolves in none
of the 20 string tables; `UNIT_SUMMONED` combat-log entries: zero).

The founder's requirement (2026-08-12, verbatim intent): the probe must
DOUBLE as verified game-world knowledge — «користувач хоче навчитись грати
на Чені: як йому це зробити, не вивчаючи нейтральних кріпів?» Unit identity
is teaching material (Chen/Enchantress domination, Doom's Devour), not only
a join key. **Chen is the test hero.**

## Scope

- **In scope:** the measured probe (§B), the measured class↔name evidence
  table (§C), and — ONLY if the §B gate passes — extending the read-time
  owner resolution the same way SPEC-0048 §B did, behind the same door
  (`readParsedReplay` consumers unchanged).
- **Out of scope:** branch ① (Valve datafeed unit names — needs its own
  census first); any detector; any UI change beyond rows moving out of the
  «no owner established» block; micro-control drills (M3, post-beta).

## Behaviour (the contract)

### §A Facts already measured — do not re-derive

1. Census present 16/16 on damage-stream matches; banked on ~480 matches
   total. Kill-edge join gave nothing on 4 of the 16.
2. Shadow Shaman reads Valve's 6,640 exactly through the kill-edge join —
   this number is a REGRESSION FLOOR: no change may move it.
3. Per-hero `m_flHeroDamage` is extractable from the replay entity state and
   `pnpm probe:ownership-join` already reads it (the SPEC-0048 tower/Jakiro
   referee). STRATZ `heroDamage` is cached for corpus matches (0 calls) as
   the second referee.
   _[implemented as: **the probe reads `m_flHeroDamage` from the `.dem` itself,
   per match, and STRATZ is not used at all** (founder decision, 2026-08-12,
   asked before any code was written). This sentence overstated what existed:
   `ownershipJoinProbe.ts` carries a HARD-CODED table of ten values for match
   8916184791 only — SPEC-0045's hand-read numbers — and reads STRATZ
   `heroDamage` for everything else. So the new probe extracts the counter
   itself, through `--census-entities=CDOTA_Data` joined to heroes by
   `m_vecPlayerTeamData.NNNN.m_nSelectedHeroID` (the key the production
   extractor already reads), and that hard-coded table becomes its VALIDATION:
   an extraction that cannot reproduce all ten exactly aborts the run before a
   single number downstream is computed. **Consequence, priced rather than
   discovered later: the §B population is no longer «matches with a damage
   stream» but «matches whose replay is still on disk», which the probe prints
   first.** One caveat the census carries: it SAMPLES every 500 updates of a
   class, so a referee value is the last sample, not the final tick — exact on
   the validated match, an unmeasured bound on the others.]_
4. Hand-written class→name tables are FORBIDDEN (SPEC-0035). Every edge this
   spec produces must be measured from banked data, per match.

### §B The probe — exclusion with a referee, killed in advance if it lies

Mechanism (branch ② as recorded in BACKLOG): for each orphan damage-dealer
NAME in a match, the census proposes CANDIDATE owners = heroes on that
unit's team whose census rows are not already consumed by the kill-edge
join. The referee decides: an assignment is accepted only if it moves the
assignee's TOTAL toward `m_flHeroDamage` (residual strictly shrinks) — the
same «second independent side picks one» shape `attributeOwned` uses for
creep deaths.

_[implemented as: three mechanical choices this paragraph leaves open, each
taken at its smallest reading. **① «Census rows not already consumed» is
resolved at the HERO level** — a hero the kill edge already credits with any
unit in this match leaves the candidate pool. Row-level consumption would need
exactly the class→name edge that does not exist, so it is not implementable;
the hero-level rule is also the one that protects the SPEC-0048 floor.
**② Orphans are taken biggest-first**, because an accepted assignment changes
the assignee's residual and therefore the order is part of the rule rather than
an accident of iteration. **③ The scored quantity is the unit's damage TO
HEROES**, since `m_flHeroDamage` counts nothing else; an accepted unit's
building and creep damage would follow its owner under the SPEC-0048 rule, but
it is not what the referee sees and so it is not what the referee is asked
about.]_

Pre-committed controls and kill-rules (the SPEC-0045 §C discipline):

1. **Shuffled control first.** Randomly permuting candidate owners within
   the team must NOT shrink residuals comparably (report both numbers). If
   the shuffled control performs within 20% of the real assignment, the
   referee cannot discriminate — **STOP, Founder queue**, nothing ships.
2. **Ambiguity is not resolved by force.** If ≥2 candidates tie (residual
   improvement within the referee's own noise on that match), the unit
   stays an orphan and the tie is COUNTED. Ties on >20% of orphan damage
   value → measurement publishes, wiring does NOT ship.
   _[implemented as: **the tie band is ε = 0 — exact equality of residual
   improvement** (founder decision, 2026-08-12, fixed BEFORE the run). «The
   referee's own noise» has no number on 15 of the 16 matches: the two
   referees that could bound it exist together on the reference match alone.
   ε = 0 is the choice that cannot be gamed — a wider band can only ADD ties,
   never remove them, so a FAIL at 0 is a FAIL at any band. The run prints the
   band as a 0 / 1% / 5% ladder beside the gate so a PASS at 0 that breaks at
   1% is visible as fragile instead of being quoted as a pass, and this session
   treats such a PASS as a FAIL.]_
3. **The floor stands.** Any regression on the 8 exact heroes of the
   SPEC-0048 reference match (SS 6,640 included) kills the wiring.

### §C The knowledge half — names, measured, Chen first

- Enumerate damage-stream matches whose census contains dominated-unit or
  summon classes (Chen 66 / Enchantress 58 / Doom 69 first; then the rest).
  If no Chen match carries the damage stream yet, say so and run on what
  exists — the wave keeps adding matches weekly.
- Deliverable: a per-match measured evidence table «census class ↔ combat-log
  names it can only co-occur with», with counts, appended to
  `docs/REPLAY-INVENTORY.md`. Neutral-creep names that surface (the
  Chen/Doom teaching material) are listed explicitly — this table is the
  data spine PRODUCT.md story W3 waits for.
- The table records EVIDENCE, not a shipped mapping: nothing downstream may
  read it as a constant (SPEC-0035 stands).

## Acceptance criteria (testable)

- [x] Probe runs offline over banked rows, 0 vendor calls; prints the real
      vs shuffled residual improvement and the tie share, per match and
      pooled. _[`pnpm probe:census-exclusion`. «Offline over banked rows» is
      true of everything except the referee, which the founder placed in the
      `.dem` — 0 vendor calls either way.]_
- [x] Kill-rules evaluated IN THE REPORT with their pre-committed numbers;
      each answered PASS/FAIL explicitly. _[1 FAIL (100.0% against an 80%
      ceiling), 2 PASS as worded / 100% of contested damage, 3 PASS and
      untouched.]_
- [x] ~~If §B passes: read-time resolution extended~~ — **§B did not pass, so
      nothing was wired**: no change to `packages/core`, to `readParsedReplay`,
      to the damage view or to any stored row. The «no owner established» block
      is exactly where SPEC-0048 left it, which is the correct outcome of a
      failed gate rather than an omission.
- [x] §C evidence table appended to REPLAY-INVENTORY with match ids and
      counts; Chen/Doom-relevant neutral names called out or honestly
      absent. _[`REPLAY-INVENTORY.md` Part 3: 44 classes × 155 names over 192
      matches, 27 single-owner classes, 72 qualifying pairs with both counts,
      45 neutral names, and Chen/Enchantress/Doom present in 2/2/8 matches with
      their ids — thin, and said to be thin.]_
- [x] `pnpm lint && pnpm typecheck && pnpm test` green;
      `pnpm report:candidates` delta stated (expected ZERO — no detector).
      _[**ZERO, as predicted and structurally so**: coaching-rate 393/1621
      (24.2%), mechanism 223/1621 (13.8%) corpus and 93/183 (50.8%) covered —
      identical to the post-SPEC-0054 reading in BACKLOG. Nothing in
      `packages/core/src/analysis` was touched at all; the whole change is one
      operator probe plus documentation.]_

## Fair-play check

Green — post-match banked replay data only; nothing reaches a live surface.

## Data & dependencies

Banked `match_replay_derived` rows (damage + census + creep/hero deaths),
`probe:ownership-join` as the starting harness, cached STRATZ `heroDamage`.
No DB migration; no new banking.

_[implemented as: a NEW command, `pnpm probe:census-exclusion`
(`apps/api/src/scripts/censusExclusionProbe.ts`), rather than more sections in
`ownershipJoinProbe.ts` — that probe's output is quoted verbatim inside
SPEC-0048 and has to stay re-runnable, and two specs' reports in one stdout
would break the first. «Starting harness» is honoured as a starting point for
the CODE: the stream helpers are copied in rather than imported, which is the
same rule `killerJoinProbe` states (a probe that imports the rule it judges is
measuring itself). Cached STRATZ `heroDamage` is NOT read — see the §A3 note.
Two facts the run needs beyond the banked rows: the Go toolchain and the
`.dem` files still on disk. No DB migration, no new banking, 0 vendor calls,
all as specified.]_

## Non-goals / future

Branch ① (datafeed unit-name census); a micro-control detector (needs this
evidence first); M3 drills. Each is its own line, none is licensed here.

## Probe report — §B, and it FAILS its own first kill-rule (2026-08-12)

`pnpm probe:census-exclusion`, **0 vendor calls**. Damage, census and the kill
edge off banked rows; the referee read from the `.dem` still on disk.

### Population — and the corpus has grown since this spec was written

| population                                  |    matches |
| ------------------------------------------- | ---------: |
| carrying a damage stream                    |    **192** |
| damage + owned-unit census                  | 192 (100%) |
| damage + census + a `.dem` on disk (**§B**) |     **16** |

§A's «16 damage-stream matches» is a 2026-08-11 number and it is now the size
of the REPLAY half, not of the damage half: the wave has banked 192 damage
rows, all 192 carrying a census. The referee, however, lives in the replay, so
§B still measures 16 matches — and §C gets twelve times the evidence §A
assumed.

**The referee validated before it was trusted**: all ten heroes of
8916184791 reproduce SPEC-0045's hand-read `m_flHeroDamage` EXACTLY, from a
dump this probe parsed rather than a number anybody typed.

### The referee itself, frozen here because its source expires

`m_flHeroDamage` per hero, `heroId:value`, exactly as extracted. It is written
into this file for the reason SPEC-0045's table was: **the `.dem` files it came
from die in under 57 days and cannot be re-requested** (ADR-0013), the working
cache is gitignored, and an aggregate nobody can recompute is a claim rather
than a measurement. Match 8916184791's row is the one validated against
SPEC-0045; the other fifteen are the evidence behind every count below.

| match      | `m_flHeroDamage` by hero id                                                                  |
| ---------- | -------------------------------------------------------------------------------------------- |
| 8916184791 | 2:14107 9:5729 14:7833 26:4619 27:6640 41:6466 64:9950 67:15891 99:13963 106:28843           |
| 8916184747 | 14:28867 40:67668 42:96839 43:39360 44:3256 61:3022 67:1316 96:37654 105:3515 123:22919      |
| 8916184798 | 5:11813 12:9270 25:6210 26:8297 40:13161 94:15466 101:13483 104:11704 126:34565 131:7474     |
| 8916184844 | 2:70381 12:31429 25:42842 32:70780 50:13656 55:43250 101:53997 111:11805 121:39174 131:23487 |
| 8916184904 | 6:40120 8:29922 19:34873 20:12386 29:14460 30:24896 31:20266 36:54019 48:40287 123:22386     |
| 8916184908 | 1:8150 5:19486 6:19947 9:15163 35:31428 40:16090 41:18822 63:9211 64:12315 85:9070           |
| 8916185036 | 1:31835 2:48501 7:26186 9:16066 22:51566 25:21608 39:40750 44:43689 104:42295 131:20422      |
| 8916185054 | 2:62177 11:65076 12:46984 14:42135 22:43230 26:13711 35:75793 56:28986 91:15870 137:36240    |
| 8916185070 | 8:10245 25:29920 26:14324 59:30199 62:12935 64:34184 84:27194 99:18232 121:8926 128:31250    |
| 8916185088 | 18:22543 40:20299 48:38272 49:47783 50:9517 92:22631 93:41793 95:29184 104:54353 108:23694   |
| 8916185131 | 26:11090 28:19979 30:11609 44:11082 46:11691 48:10690 51:16099 59:24352 113:18899 120:15418  |
| 8916185367 | 4:98348 11:92158 25:24838 30:6886 36:85442 84:27651 91:23709 101:60780 135:17434 137:62287   |
| 8916185416 | 2:42660 10:33717 14:22765 26:22531 31:43937 36:60694 54:44460 55:41384 75:53704 145:51325    |
| 8916185426 | 12:30223 17:32436 31:25046 41:25887 84:18586 90:39425 91:9614 92:29455 98:19419 137:45393    |
| 8916185530 | 6:91826 12:46822 25:38694 26:14496 42:64823 59:32224 84:20846 86:49814 91:35401 128:99497    |
| 8916185554 | 5:11149 15:24408 32:5618 44:26829 62:10428 74:18058 90:16616 93:7674 104:15602 119:17904     |

### The assignment against its own control

| match        | orphan →heroes |   pools | real improvement | null median |  null/real |   assigned | ties (ε=0) |
| ------------ | -------------: | ------: | ---------------: | ----------: | ---------: | ---------: | ---------: |
| 8916184791   |         43,623 | 5/5 4/5 |               45 |          45 |     100.0% |        193 |          0 |
| 8916184844   |         58,829 | 5/5 5/5 |                0 |           0 |          — |          0 |     15,004 |
| 8916185416   |        103,627 | 5/5 5/5 |           11,495 |      11,495 |     100.0% |     11,993 |          0 |
| 8916184798   |         42,675 | 5/5 4/5 |               17 |          17 |     100.0% |         17 |          0 |
| the other 12 |              — |       — |                0 |           0 |          — |          0 |          0 |
| **all 16**   |  **1,101,886** |         |       **11,557** |  **11,557** | **100.0%** | **12,203** | **15,004** |

**The null reproduces the real run to the unit, on every match where anything
happened at all.** Ceiling was 80%; it reads 100.0%.

### Why — two independent measurements, and neither is about the referee

1. **The census does not narrow anything.** Two classes are present in
   **192 of 192** matches with **ten owners each** — `CDOTA_BaseNPC` and
   `CDOTA_NPC_Observer_Ward_TrueSight`. So every hero owns something in every
   match, the candidate pool is 3–5 of 5 per team, and on **16 of 32 team-sides
   it is the whole roster** — where a permutation maps the pool onto itself and
   the control CANNOT differ. «Exclusion by census» has nothing to exclude.
2. **There is almost no room left to shrink.** Of 160 hero rows in the 16
   matches, **112 are already EXACTLY on Valve's counter** after the SPEC-0048
   kill edge, **42 sit ABOVE it**, and **6** are below — Σ room **32,264**
   against 1,101,886 of orphan damage. Eleven of the sixteen matches have
   Σ room = 0: no assignment can improve anything, correctly.

And the assignments that DID happen were not the referee's doing: every one of
them had exactly ONE acceptable candidate, so the census, not the judgement,
picked it — which is why permuting the census changes nothing.

### The tie band — the literal gate passes and the honest reading does not

| ε        | tie value | share of orphan damage (the gate) | share of CONTESTED damage |
| -------- | --------: | --------------------------------: | ------------------------: |
| 0 (gate) |    15,004 |                              1.4% |                **100.0%** |
| 1%       |    15,004 |                              1.4% |                    100.0% |
| 5%       |    15,004 |                              1.4% |                    100.0% |

Of 1,101,886 orphan hero damage, only **15,004 was ever contested** by two
candidates — the rest is lane creeps and towers, refused by every candidate
rather than tied over. **Every unit the referee was actually asked to arbitrate
ended in a tie**, at every band. The mechanism's arithmetic says why and it was
predictable before the run: improvement is `min(value, residual)`, so any two
heroes with room ≥ the unit's damage improve by exactly the same amount and the
referee has no way to prefer one.

### Kill-rules, answered

1. **Shuffled control** — 100.0% against a ceiling of 80%: **FAIL. Nothing
   ships.**
2. **Ties** — 1.4% of orphan damage against a ceiling of 20%: **PASS as the
   spec words it**, and 100.0% of contested damage, which is the reading that
   describes the mechanism. It changes no outcome — rule 1 already stopped it —
   and it is recorded rather than dropped.
3. **The floor** — the eight heroes SPEC-0048 left exact on 8916184791
   (99, 9, 26, 41, 14, 2, 27, 106) are credited **nothing** by this assignment:
   **PASS**, and untouched, because no wiring ships.

### What this closes, and the one thing it opens

Branch ② is **measured and dead**, and it did not die on the referee: the
census cannot exclude because it names everybody, and the kill edge has already
taken the room. Branch ① (Valve's datafeed unit names) is untouched by this
result — it never depended on exclusion.

_[2026-08-13, one day later: **the question this spec asked had a third answer
that neither branch named, and it was already in our own store.** Every damage
entry carries `damageSource` — Valve's own name for the hero on whose behalf
the damage happened — banked since SPEC-0045 and read by nothing. It reaches
the 2,797 gate directly, needs no census and no kill edge, and separates an
illusion's owner from the hero it copies. Found by asking the founder's
question («the game must count damage somehow — find how»), measured by
`pnpm probe:damage-source`, and priced in `docs/BACKLOG.md`. Nothing in this
spec's measurement is wrong; the framing was — both branches assumed the edge
had to be RECONSTRUCTED.]_

**Opened, unexplained, and recorded in BACKLOG rather than smoothed away: 42 of
160 hero rows sit ABOVE Valve's own `m_flHeroDamage`** after the kill edge —
concentrated on two matches (7 and 5 rows). Two named candidates, neither
tested here: the entity census SAMPLES every 500 updates, so a referee value is
the last sample rather than the final tick; or the kill edge over-credits a
dominated creep whose damage Valve files elsewhere. It is the mirror of the
Spectre −119 line and belongs with it.
