# What Valve already shows — and what it charges for

**Captured:** 2026-08-20, founder's own client (Radiant win 48–43, 44:33).
Ukrainian client, so the tab names below are Valve's own wording.

**The line that matters runs through these eight screens, not around them.**
Valve's post-match tabs are split: three are free to everyone, and the rest carry
the ⊕ hexagon in the tab bar — they are **Dota Plus**, a paid subscription. The
distinction was corrected by the founder on 2026-08-20 after a first version of
this file wrongly called all of it free; the ⊕ marks are visible in every
screenshot's nav row and settle it.

| Tier                   | Tabs                                      |
| ---------------------- | ----------------------------------------- |
| **Free**               | ОГЛЯД · РЕЗУЛЬТАТИ · ДІАГРАМИ · НАЙКРАЩИЙ |
| **⊕ Dota Plus (paid)** | ПОКАЗНИКИ · ПОДРОБИЦІ · ЕФЕКТИ            |

## The files

| File                                | Tab        | Tier   | What it carries                                                                                                  |
| ----------------------------------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------- |
| `01-results-scoreboard.jpg`         | РЕЗУЛЬТАТИ | free   | K/D/A, net worth, items, neutrals, backpack, per-player totals                                                   |
| `02-diagrams-item-timeline.jpg`     | ДІАГРАМИ   | free   | every player's item purchases on one timeline, 0:00 → 30:00+                                                     |
| `03-plus-networth-vs-bracket.jpg`   | ПОКАЗНИКИ  | ⊕ paid | your gold curve vs the **global average for a chosen rank tier**; also last hits, denies, kills, deaths, assists |
| `04-effects-disable-durations.jpg`  | ЕФЕКТИ     | ⊕ paid | disable and buff durations **per hero pair**, duration/count toggle                                              |
| `05-details-damage-and-healing.jpg` | ПОДРОБИЦІ  | ⊕ paid | damage by ability, per target, with a time slider (−2:00 → 45:00)                                                |
| `06-details-damage-mitigated.jpg`   | ПОДРОБИЦІ  | ⊕ paid | **ШКОДУ ЗНИЖЕНО** — damage mitigated, attributed by source (36% −2173, 21% −1283, …)                             |
| `07-details-attack-breakdown.jpg`   | ПОДРОБИЦІ  | ⊕ paid | attack damage split by source; mitigation split by the enemy's items                                             |
| `08-details-healing-sources.jpg`    | ПОДРОБИЦІ  | ⊕ paid | health regeneration by source, ranked                                                                            |

## What this changes for us

1. **The free floor is small: a scoreboard and an item timeline.** A player with
   no subscription sees far less than the first version of this file claimed.
   Our per-match report is not competing with all eight screens for a free user
   — it is competing with two.
2. **Valve has already proven players pay for post-match depth.** The richest
   per-match analysis in Dota is behind a subscription, and it sells. That is
   evidence for the product thesis, not against it: the question was never
   whether players will pay to understand a finished game.
3. **But it also names the competitor and its price.** Anything we build that
   duplicates ПОДРОБИЦІ or ЕФЕКТИ is competing against a Valve feature bundled
   into a subscription players may already own — with the game's own data, drawn
   inside the client. Matching it is not a plan.
4. **What is on NO tab, free or paid:** why a fight was lost, what decision
   preceded a death, what to do differently next game. Every screen here answers
   _what happened_. None answers _what to change_. That gap is exactly where
   `docs/adr/0020-episodes-are-the-reports-center.md` points the product, and
   these files are the evidence that the gap is real rather than assumed.

## Live overlaps

- `04` (ЕФЕКТИ) overlaps SPEC-0049 / SPEC-0057 — read it before re-opening that
  direction.
- `06` (ШКОДУ ЗНИЖЕНО) overlaps the dealt-vs-mitigated probe row opened
  2026-08-20. Not a reason to stop: Valve shows the WHAT, and the row exists to
  answer the SO-WHAT — which item or talent, and what to change. But the row has
  to clear that bar explicitly, because a paying player can already see the
  number.

**Provenance.** Originals arrived as ten Telegram photos, two pairs of which were
byte-identical duplicates (verified by md5); the eight unique frames are kept
here under descriptive names. The originals remain untracked in `screens/`.
