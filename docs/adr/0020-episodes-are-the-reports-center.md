# 0020. Episodes are the report's center; the match verdict is their synthesis

- **Status:** accepted
- **Date:** 2026-08-15
- **Deciders:** founder (strategic session 2026-08-15, brief in
  `docs/business/STRATEGY-SESSION-2026-08.md`; all decisions taken in-chat)

## Context

The founder opened a report of his own Anti-Mage match and found the product's
defect in one screen: a strength praising 71% kill participation next to a
main fix condemning 8 deaths — two independent detectors that never see each
other, «вдалося»/«головний фікс» being severity tags rather than structure,
and no concept of the player's hero anywhere in `DetectorContext`. His verdict:
the report answers «що», never «що робити», and contradicts itself.

Meanwhile the source-hunting strategy had run dry: four probe-first specs
(SPEC-0064…0067) closed on their own bars in one wave, report thickness stood
open for the fifth time, and the Phase C gate demanded an item-based teaching
source that four measured attempts had buried (the contradiction is named in
`STRATEGY-2026H2.md`). Two different diseases had been conflated: **(A)** too
few mechanism sources — data-bound, currently priced in replays we would have
to buy; **(B)** the report does not compose what it already knows — bound by
nothing but composition, and counted by no metric, which is why four
consecutive specs attacked (A) while the founder experienced (B).

His gold-standard example of value (his words, condensed): «Тут перетягнувся
дарма, бо не врахував: багато контролю, невигідне позиціонування, відсутність
несподіванки, комбінацію героїв/спелів/предметів; висновок, який ти мав
зробити; альтернатива — фармити/пушити, моніторити чи можеш дати підкріплення,
чи дати сигнал відступити». The only market analog of that is a strong live
coach. Nearly every factor in that sentence is already banked: positions,
MODIFIER (control), DAMAGE, item purchases/uses, visibility fields (post-match
Green under the fair-play test), and the full price of a death
(`m_iGoldLostToDeath`, SPEC-0067, plus downtime farm loss computable from the
player's own in-match rate).

## Decision

1. **The episode is the report's atom.** A report presents 2–4 analysed
   episodes with timestamps. v1 episodes are deaths — the sharpest event with
   a measured price; the class widens later. Existing detectors become FACT
   SUPPLIERS for episodes, not standalone cards.
2. **The match verdict is synthesized FROM the episodes** (founder's
   amendment), plus match context (4×5, constant pressure vs a «forgotten»
   enemy core). It is not computed by a separate detector — which removes the
   contradiction class by construction: a thesis assembled from the episodes
   has nothing to contradict.
3. **The bracket comparison is demoted** to one metric among several — never
   the primary evidence. Primary evidence is the match's own context and the
   player's own numbers (e.g. what a death cost in gold and un-farmed time at
   the player's own rate). Phase boundaries are computed from THIS match
   (spike item/level timing from the banked purchase stream), never from a
   global minute constant. This preserves ADR-0014 patch resilience:
   own-match and own-history comparisons rot no faster than bracket ones.
4. **A knowledge base of hero/phase rules is a teaching source** (its own
   `LessonSource` member). Truth is layered and does NOT rest on the
   founder's eye: mechanics facts come from the Valve datafeed and the M3
   demo lobby; behavioral rules are validated against the Immortal etalon
   corpus (the higher-bracket comparison the insight ladder already names as
   a legal tier-4 basis); the founder reviews plausibility and wording — he
   stated himself he is an average player and cannot be the truth oracle.
5. **The honesty boundary stands unchanged**: «не врахував X — альтернатива
   Z» is rendered only when the factors are measured AND a validated rule
   matched; otherwise the episode renders facts plus a question (the quiz
   format). Silence still beats guessing (ADR-0004 unchanged: findings are
   computed, the LLM phrases).
6. **The focus leaves the match report** as a card; one follow-through line
   remains when an active focus exists. Focus setting and browsing move to
   the «Прогрес і фокус» surface: a curated focus list (general + per
   position) and a filterable metrics table (account / period / match,
   respecting the state at match time).
7. **Strengths must earn their place**: evidence-carrying and
   context-checked, or absent. The `macro.victory`/`macro.persistence`
   fallback strengths are the filler class this kills.
8. **The visual layer targets an animated 2D map reconstruction** of an
   episode (scrubber, clickable timestamped marks) built from banked
   positions. Real game video is impossible without the Dota client and is
   not pursued. The CSS freeze-frame maps are declared a design defect and
   are replaced by this layer, not patched.
9. **Phase C gate clause 2 is rewritten** (supersedes that clause of
   ADR-0019's gate framing as carried in `STRATEGY-2026H2.md`): ~~«≥1
   feeding source is NEW and item-based»~~ → **«≥1 NEW teaching source of
   the EPISODE class — an episode verdict on measured tier-3 factors plus a
   knowledge-base rule — reaching readers on forward-covered reports»**.
   Clauses 1 and 3 and the 2026-10-31 re-decision checkpoint are unchanged.
   H2 Phase A is re-scoped from «mechanisms from item data» to «mechanisms
   from episodes»; items survive as episode FACTORS, not as a detector
   class.

## Alternatives considered

- **Keep hunting new data sources (buy the second rank band first)** — the
  well is not dry forever, and SPEC-0067 §C is a real, priced unlock. Kept as
  a PARALLEL cheap bet, not the direction: even a successful purchase adds a
  mechanism to deaths without fixing the contradiction the founder showed.
- **Loosen the gate (drop clause 2 to «any new source»)** — honest about the
  item bet's failure but names no replacement; diluting a gate without a
  named successor is the move `analysis-quality.md` bans for metrics, applied
  to gates. Declined.
- **Keep the insight-list report and bolt episodes on as a section** — lower
  risk, but it prolongs the exact form the founder reviewed and rejected
  («краще виписати правило на папірець і не платити за сервіс»). Declined by
  the founder explicitly: episodes are the center, not an appendix.
- **Real video playback** — not achievable without the game client; declined
  in favor of 2D reconstruction from banked positions.

## Consequences

- Positive: the contradiction class dies by construction; the report's answer
  moves from «що» toward «що робити» along the ladder's legal path (tier-3
  factors + explicit rules + etalon comparison); coaching-rate and
  mechanism-rate can rise only honestly (a new `LessonSource` member is
  structural); the forward-only streams stop being a corpus liability — every
  NEW match of a paying user is covered within the weekly cadence.
- Negative / trade-offs: episode quality now depends on a knowledge base that
  must be authored and validated — content work with founder review in the
  loop; the historical corpus (pre-2026-08-11 matches) can never carry full
  episode factors, so corpus-wide metrics will understate what new users see;
  the ABILITY stream is the one missing episode factor and costs a parser
  extraction with a `.dem` deadline.
- Follow-ups: SPEC-0068 (episodes v1), SPEC-0069 (knowledge base v1), then
  composition v2, the progress surface, and the 2D reconstruction — the queue
  order approved at the session and recorded in `docs/BACKLOG.md`'s head.
  Revisit trigger: if episode verdicts fail their etalon validation at a rate
  that keeps reports mostly verdict-less, the direction gets a session, not a
  silently loosened bar.

> ADRs are append-only. To change a decision, write a new ADR that supersedes
> this one and set this one's status to "superseded by ADR-XXXX".
