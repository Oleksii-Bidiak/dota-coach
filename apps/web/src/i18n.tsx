import {
  heroName,
  ukPlural,
  type CoveragePair,
  type FocusGroupId,
  type FocusProgress,
  type Locale,
} from "@dotacoach/core";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Web chrome dictionary (SPEC-0007). Typed formatters like core's catalogs —
 * a missing key or wrong params is a compile error. Report/insight/progress
 * SENTENCES come from core or the api in their own language; this file only
 * covers the UI around them.
 */
export interface UiStrings {
  /**
   * The shell (SPEC-0060). Top-level navigation names APP SURFACES only;
   * everything about one match is a VIEW on the match page. The two nav labels
   * are accessible names rather than visible text — `packages/ui` holds no
   * dictionary, so it cannot name its own landmarks.
   */
  navSurfaces: string;
  navMatchViews: string;
  /** The accessible name of the SECOND view row — the three detail matrices under «Подробиці» (founder ruling 2026-09-11). */
  navMatchDetailViews: string;
  surfaceMatches: string;
  surfaceProgress: string;
  surfaceSubscription: string;
  /**
   * «Табло» (Phase 7, D-07) — the FIRST view in the row: the Dota-client
   * parity floor, all ten players. `MATCH_VIEW_IDS[0]` is `"scoreboard"`.
   */
  viewScoreboard: string;
  viewReport: string;
  /**
   * The other views of one match (SPEC-0061, D-20's six-view target). Three
   * of them are not here yet — «Мітигація», «Лікування», «Ефекти» arrive in Phase
   * 1.9 with the finders they render, on `routing.ts`'s own «Кімната»
   * precedent: a tab with no screen behind it is noise, not a promise.
   */
  viewTimeline: string;
  /**
   * The renamed «Подробиці» (01.5-06) — the same damage table. Visible text
   * is «Шкода», per SPEC-0075's glossary rule (`glossary.test.ts` bans the
   * word Valve's own tab uses for this, and CONTEXT.md's D-20 had named the
   * view after that same word); the founder's earlier, tested correction
   * governs USER-FACING text — see this key's `uk` value.
   */
  viewDamage: string;
  /** «Подробиці» — the fourth top view, holding the three detail matrices (founder ruling 2026-09-11). */
  viewDetails: string;
  matchScreenName: (matchId: number) => string;
  /** Every view of a match belongs to an account, so every view says so once. */
  matchSignedOut: string;
  /** «Хронологія» — the same findings laid out in time, never new ones. */
  regionTimeline: string;
  timelineLead: string;
  /** The axis's accessible name (SPEC-0075) — gaps are DRAWN now, not narrated. */
  timelineAxisLabel: string;
  timelineEmpty: string;
  momentDetailHeading: string;
  momentKiller: (hero: string) => string;
  momentYou: string;
  momentBracketAverage: string;
  /**
   * «Табло» (Phase 7, D-07/D-08) — the Dota-client parity floor, two team
   * blocks of five. The region's own accessible name, distinct from
   * `viewScoreboard`'s nav label.
   */
  regionScoreboardView: string;
  scoreboardViewLead: string;
  /** DataTable's own `empty` string — reached only if a side has no rows. */
  scoreboardNoRecord: string;
  /** The hero column's own header, mirroring `damageHeroColumnLabel`. */
  scoreboardHeroColumnLabel: string;
  scoreboardNetWorth: string;
  /**
   * D-19's remaining column headers, in the Dota client's own post-match
   * order (Phase 7 Task 2): level, K/D/A, GPM/XPM, LH/DN, hero damage.
   * `scoreboardKills`/`Deaths`/`Assists`, `Gpm`/`Xpm` and
   * `LastHits`/`Denies` keep the client's own single-letter/acronym labels —
   * universal across locales, the same way the client itself shows them.
   */
  scoreboardLevel: string;
  scoreboardKills: string;
  scoreboardDeaths: string;
  scoreboardAssists: string;
  scoreboardGpm: string;
  scoreboardXpm: string;
  scoreboardLastHits: string;
  scoreboardDenies: string;
  scoreboardHeroDamage: string;
  /**
   * D-19's "rest" (Phase 7, 07-03): the above-parity columns the ledger
   * licenses (`docs/generated/match-record-ledger.json`). Grouped as the
   * ranking column, the support counters, the farm counter, then the
   * rare-event counters (Claude's Discretion, D-19).
   */
  scoreboardNetWorthRank: string;
  scoreboardObserverWardsPlaced: string;
  scoreboardSentryWardsPlaced: string;
  scoreboardWardsDewarded: string;
  scoreboardSupportGoldSpent: string;
  scoreboardCouriersKilled: string;
  scoreboardCampsStacked: string;
  scoreboardRampages: string;
  scoreboardTripleKills: string;
  scoreboardAegisSnatched: string;
  scoreboardRapiersPurchased: string;
  /**
   * D-20's summary columns (Phase 7, 07-09; a third, mitigation, retired by
   * 07.1-05) — one per surviving finder, each cell a link into its own
   * detail view. Healing is the response's own `healingGiven`, duration is
   * `sumControlDurationByHero`'s per-hero total. `scoreboardSummaryLinkLabel`
   * builds every cell's accessible name — hero, formatted value, destination
   * view — so otherwise-identical links read distinctly to a screen reader.
   */
  scoreboardHealingGiven: string;
  scoreboardControlDuration: string;
  scoreboardSummaryLinkLabel: (
    heroName: string,
    valueText: string,
    viewLabel: string,
  ) => string;
  /**
   * The ten-player coverage pair (D-14, Phase 7 07-03) — the SAME structured
   * pair `damageCoveragePairLine` renders for the corpus-wide case, over
   * `matchRecordCoverage` from `@dotacoach/core`. The denominator is always
   * ten players, never a percentage.
   */
  scoreboardCoveragePairLine: (pair: CoveragePair) => string;
  /**
   * Valve's four per-player scores (D-18), in their OWN labelled block —
   * `CountersSection.tsx`. The note must say what these are (Valve's own
   * opinion, undocumented formula) without reading as our judgement.
   */
  valveScoresHeading: string;
  valveScoresNote: string;
  valveFarmScoreLabel: string;
  valveFightScoreLabel: string;
  valvePushScoreLabel: string;
  valveSupportScoreLabel: string;
  /**
   * D-13's economy tab (Phase 7, 07-05) — its own tab inside «Табло», never
   * inline in the scoreboard. `economyLevelLabel` is the D-11 ruling's own
   * word: LEVEL, never XP — `DerivedMatchMetadataPlayer` carries no
   * `graphXp`, and labelling a derived level curve as XP would be the exact
   * defect `.claude/rules/analysis-quality.md` names under "Read a field's
   * meaning before trusting its name."
   */
  economyViewLead: string;
  economyNetWorthLabel: string;
  economyLevelLabel: string;
  /** The accessible text equivalent beside each chart (a screen reader gets
   * no image otherwise) — one line per hero, the curve's own final value. */
  economyCurveSummaryLabel: (curveLabel: string) => string;
  /**
   * D-13's tab shell (07-05 Task 3): a state of the «Табло» VIEW, never a
   * new address (`.claude/rules/frontend.md` — top-level navigation names
   * surfaces only, and a tab inside a view is not a sibling of the views).
   */
  scoreboardViewTabsLabel: string;
  scoreboardTabLabel: string;
  economyTabLabel: string;
  /**
   * The economy tab's accessible marker list — one line per death/purchase,
   * carrying the exact second (`clockSeconds`) alongside the minute the
   * server already bucketed (`minuteIndex`); the component never recomputes
   * either from the other. `goldLost` renders as a bare number, never a
   * comparison or an average (D-17).
   */
  economyMarkersLabel: string;
  economyDeathMarkerLine: (
    heroName: string,
    minute: number,
    clock: string,
    goldLost: number | undefined,
  ) => string;
  economyPurchaseMarkerLine: (
    heroName: string,
    item: string,
    minute: number,
    clock: string,
  ) => string;
  /**
   * D-09's itemisation timeline (Phase 7, 07-07) — the THIRD tab inside
   * «Табло», beside the scoreboard and the economy curve. One shared time
   * axis, one row per player — the only shape where "what did the enemies
   * have at that second" is readable.
   */
  itemisationTabLabel: string;
  itemisationViewLead: string;
  /** The whole axis+rows group's accessible name — a positioned-div
   * timeline is otherwise unreadable to a screen reader. */
  itemisationAxisLabel: string;
  /** Every purchase is a focusable element; this is its accessible name. */
  itemisationPurchaseLabel: (itemName: string, clock: string) => string;
  /** The skill build's own heading — level-up times and ability upgrades,
   * per player (must_haves truth), rendered as an accessible summary. */
  itemisationSkillBuildHeading: string;
  itemisationLevelUpLine: (
    heroName: string,
    level: number,
    clock: string,
    abilityId: number | undefined,
  ) => string;
  /** The whole match's damage, by source (renamed from «Подробиці», 01.5-06). */
  regionDamageView: string;
  damageViewLead: string;
  /**
   * The damage TYPE column. It holds a place and no values: `damageCategory`
   * carries 382 distinct numbers and SPEC-0056 closed on «не називати», so the
   * column exists and says so rather than guessing at physical/magical/pure.
   */
  damageTypeHeading: string;
  damageTypeUnnamed: string;
  /**
   * The per-moment source rows. Placeholders, and stated as such: the damage
   * stream is banked per match, not per moment, and the canonical match's
   * replay no longer exists to bank anything from.
   */
  momentSourcesHeading: string;
  momentSourcesNote: string;
  sourceFromHand: string;
  sourceAbility: string;
  sourceUnit: string;
  placeholderDamage: string;
  /** The report at full size, when it is honestly short or has no bracket. */
  thinReportLabel: string;
  thinReportNote: string;
  noRankNoteLabel: string;
  noRankNote: string;
  /**
   * «Підписка» says what is true and nothing else: the subscriptions table is
   * empty and no plan name or price exists in the code, so naming one here
   * would be an invented number one step from the user.
   */
  subscriptionLead: string;
  tagline: string;
  errorFallback: string;
  loadingMatches: string;
  pickMatch: string;
  /** SPEC-0018: the optional self-assessment captured with the match pick. */
  storyLabel: string;
  storyPlaceholder: string;
  storyBlockHeading: string;
  /** The late-story drop, surfaced (SPEC-0018). */
  storyNotAttached: string;
  storyRegenerate: string;
  analyzingMatch: string;
  progressHeading: string;
  progressLoading: string;
  analyzeStretch: string;
  refreshHistory: string;
  periodLoading: string;
  emptyMatches: string;
  winBadge: string;
  lossBadge: string;
  heroLabel: (heroId: number) => string;
  steamIdLabel: string;
  steamIdPlaceholder: string;
  loadMatches: string;
  exposeHint: string;
  severityLabels: { strength: string; major: string; minor: string };
  whyHappened: string;
  whatToChange: string;
  nextGameFocus: string;
  /**
   * The report's band accessible names (SPEC-0083). The verdict region holds
   * the headline (an insight's own title, never a synthetic score) plus the
   * stat strip; the findings region holds the expand-in-place rows. Reused as
   * each band's visible kicker text too, the way `regionEpisodes` differs
   * from `episodesHeading` elsewhere — here one string plays both parts.
   */
  regionVerdict: string;
  regionFindings: string;
  /** An observation's expanded body (SPEC-0083): «урок або мовчання» in layout. */
  noMechanismNote: string;
  /** Stat-strip cell labels (SPEC-0083) — generic, so no patch-volatile threshold is baked into a label. */
  statCsAtTen: string;
  statDeaths: string;
  // No statKillParticipation: removed (CR-02, 01.2 code review) — the stat
  // cell it labelled can never honestly render (no bracket-based
  // kill-participation benchmark exists anywhere in the data model), so the
  // key became genuinely unreachable rather than reserved for future use.
  /** SPEC-0070 — the episodes block and the one-line focus. */
  regionEpisodes: string;
  episodesHeading: string;
  episodePattern: string;
  episodeEnemiesNear: (n: number) => string;
  episodeAlliesNear: (n: number) => string;
  episodeControlSeconds: (s: number) => string;
  episodeSeen: string;
  episodeUnseen: string;
  episodeGoldLost: (g: number) => string;
  episodeDowntime: (s: number) => string;
  episodeUnfarmed: (g: number) => string;
  bracketAverage: string;
  /**
   * What stands where the bracket does for an uncalibrated player
   * (SPEC-0054). The header is the ONE place the rank state is always
   * visible: the coverage note only appears on a short report.
   */
  noRankOnRecord: string;
  matchHeader: (matchId: number, role: string, bracket: string) => string;
  bestStretch: string;
  worstStretch: string;
  periodHeading: (historyGames: number) => string;
  gamesShort: (n: number) => string;
  lobbyAvg: string;
  bestLabel: (sample: number) => string;
  worstLabel: (sample: number) => string;
  developmentFocus: string;
  dataCoverage: string;
  /** SPEC-0002 noise-gate transparency: the gap the report had to beat. */
  noiseGateLine: (realGapPp: number, p95Pp: number, shuffles: number) => string;
  noFocusYet: string;
  dynamics: string;
  /** SPEC-0005 §4 heading for cross-match death patterns. */
  deathPatterns: string;
  storedGamesNote: (n: number) => string;
  lastFocus: string;
  verdictLabels: Record<FocusProgress["verdict"], string>;
  feedbackHeading: string;
  feedbackPlaceholder: string;
  feedbackSend: string;
  feedbackSending: string;
  feedbackThanks: string;
  feedbackError: string;
  /**
   * Landmark and control names read by screen readers. They used to be English
   * literals in the JSX while the visible copy was Ukrainian, which left
   * screen-reader users on a different language from everyone else.
   */
  regionMatchPicker: string;
  regionProgress: string;
  regionPeriodControls: string;
  regionPeriodReport: string;
  regionCoachReport: string;
  listRecentMatches: string;
  localeSwitch: string;
  /**
   * The dark/light switch (SPEC-0063). `packages/ui` holds no dictionary, so
   * the control's accessible name and both option names come from here.
   */
  themeSwitch: string;
  themeDark: string;
  themeLight: string;
  /** Why a Steam id was rejected — the form used to only dim its button. */
  steamIdInvalid: string;
  /** Nothing to show, said once and plainly. */
  emptyInsights: string;
  emptyFindings: string;
  emptyDeltas: string;
  /** SPEC-0010: the privacy footer. Short on purpose — the full note is docs/PRIVACY.md. */
  privacyHeading: string;
  privacyStored: string;
  privacyDeletion: string;
  privacyContact: string;
  /** Steam sign-in and self-service erasure (SPEC-0012). */
  accountHeading: string;
  signInWithSteam: string;
  signInWhy: string;
  signInToDelete: string;
  signedInAs: (steamAccountId: number) => string;
  signOut: string;
  deleteMyData: string;
  downloadMyData: string;
  /** Signed in, but the 15-minute window the server accepts has passed. */
  reverifyToDelete: string;
  deleteConfirm: string;
  deleteYes: string;
  deleteNo: string;
  accountErased: string;
  /**
   * Curriculum chrome (SPEC-0016). The card and question SENTENCES live in
   * core beside the content, as matchup cards do — only the furniture is here.
   */
  learnNav: string;
  focusSignedOut: string;
  focusChosenLabel: string;
  focusChoosing: string;
  focusTitle: string;
  focusLead: string;
  focusChooseAction: string;
  focusNoRole: string;
  regionFocusCatalog: string;
  /**
   * Progress surface v2 (SPEC-0071): catalog groups + the metrics table.
   * Chrome only — descriptions, aggregates and coverage sentences render in
   * core, in the locale of the request.
   */
  focusGroupLabel: (groupId: FocusGroupId) => string;
  focusYourPosition: string;
  regionMetricsTable: string;
  metricsHeading: string;
  metricsLead: string;
  metricsEmpty: string;
  metricsAggregateRowLabel: string;
  metricsPeriodLabel: string;
  metricsPeriodAll: string;
  metricsPeriodLast: (n: number) => string;
  metricsPositionLabel: string;
  metricsPositionAll: string;
  metricsColDate: string;
  metricsColHero: string;
  metricsColRole: string;
  metricsColResult: string;
  metricsColFocus: string;
  metricsResultWin: string;
  metricsResultLoss: string;
  /**
   * Episode reconstruction chrome (SPEC-0072). Mark labels come from core
   * (`reconstructionMarkLabel`); everything here is furniture.
   */
  reconstructionShow: string;
  reconstructionHide: string;
  reconstructionUnavailable: string;
  reconstructionMapLabel: (clock: string) => string;
  reconstructionPlay: string;
  reconstructionPause: string;
  reconstructionScrubberLabel: string;
  reconstructionMissing: (names: string) => string;
  reconstructionDotSelf: (hero: string) => string;
  reconstructionDotAlly: (hero: string) => string;
  reconstructionDotEnemy: (hero: string) => string;
  learnHeading: string;
  learnIntro: string;
  learnCardsHeading: string;
  learnQuizHeading: string;
  learnTopicProgress: (answered: number, total: number) => string;
  learnTopicComplete: string;
  learnAnswerCorrect: string;
  learnAnswerIncorrect: string;
  learnExplanation: string;
  regionCurriculum: string;
  /**
   * The damage view (SPEC-0046). Its no-data string is the load-bearing one:
   * a Dota match with no damage does not exist, so «no banked damage stream»
   * must never render as an empty table or a zero.
   */
  damageHeading: string;
  damageNoStream: string;
  /** The hero column's own header, in the DataTable adopted by 01.5-06. */
  damageHeroColumnLabel: string;
  /**
   * The damage stream's coverage pair (01.5-06, D-21) — the SAME structured
   * pair `apps/api/src/corpus/streamManifest.ts`'s `formatCoveragePair`
   * renders as its English CLI line, over the shared `computeCoveragePair`
   * from `@dotacoach/core`. Shaped like `matchScreenName`: a typed
   * formatter, never a second computation of the numbers.
   */
  damageCoveragePairLine: (pair: CoveragePair) => string;
  /** Own hands plus owned units — the number the Dota client shows. */
  damageTotalToHeroes: string;
  damageDealtToHeroes: string;
  damageFromOwnedUnits: string;
  damageTakenFromHeroes: string;
  damageToBuildings: string;
  damageToOther: string;
  damageSelfInflicted: string;
  damageToIllusions: string;
  /** Names what Valve itself credits to nobody, so the page hides no damage. */
  damageUnattributedHeading: string;
  damageUnattributedNote: string;
  damageSourcesLabel: string;
  damagePlainAttack: string;
  /**
   * Two of the three finder views (Phase 7, 07-08), relocated verbatim from
   * the dissolved Phase 1.9 (`1.5 D-06`…`D-18`). The third, «Мітигація», was
   * retired by 07.1-05 (D-08/D-10, founder ruling 2026-09-04) — the view
   * called a stun landing ON a hero a protection window.
   */
  /** «Лікування» — who healed whom, regen and lifesteal kept apart (`1.5 D-16`). Was «Хіл» until the founder renamed it 2026-09-11. */
  viewHealing: string;
  regionHealingView: string;
  healingViewLead: string;
  healingHeading: string;
  healingNoStream: string;
  healingHeroColumnLabel: string;
  healingReceivedColumnLabel: string;
  healingGivenColumnLabel: string;
  healingRegenColumnLabel: string;
  healingLifestealColumnLabel: string;
  healingUnattributedHeading: string;
  healingUnattributedNote: string;
  /**
   * «Ефекти» — declared-vs-actual control durations, both teams
   * (`1.5 D-10`/`D-12`/`D-14`). Criterion 5's visible verdict label ships
   * here — see `EffectsSection.tsx`'s own doc comment for the measured
   * figures it quotes.
   */
  viewEffects: string;
  regionEffectsView: string;
  effectsViewLead: string;
  effectsHeading: string;
  effectsNoStream: string;
  /** `DataTable`'s own `empty` string — reached when a parsed match had no control-duration entries at all. */
  effectsEmpty: string;
  effectsSourceHeroColumnLabel: string;
  effectsBearerHeroColumnLabel: string;
  effectsKindColumnLabel: string;
  effectsKindStun: string;
  effectsKindRoot: string;
  effectsKindSilence: string;
  effectsKindMotion: string;
  effectsDeclaredColumnLabel: string;
  effectsActualColumnLabel: string;
  effectsPurgedColumnLabel: string;
  /** A duration in seconds, formatted at display time (ADR-0011) — never a clock position. */
  effectsSecondsValue: (seconds: number) => string;
  /** Criterion 5's visible verdict label — see `EffectsSection.tsx`'s own doc comment for what it quotes and why. */
  effectsUnverifiedHeading: string;
  effectsUnverifiedNote: string;
  /**
   * The ability × hero matrix (Phase 7.1, 07.1-01) — `EffectMatrixSection.tsx`,
   * rendered ABOVE the declared-vs-actual table above. Three direction
   * headings name D-04's caster-relation split in words, never in colour
   * alone; the section heading and column labels are the datafeed's own key,
   * never a display name (D-03 lands the icon/name lookup in 07.1-02).
   */
  abilityMatrixHeading: string;
  abilityMatrixNoStream: string;
  abilityMatrixAbilityColumnLabel: string;
  abilityMatrixTotalColumnLabel: string;
  /** 07.1-06.7 — the list panel and the disclosure table name their own columns. */
  abilityMatrixSecondsColumn: string;
  abilityMatrixCountColumn: string;
  abilityMatrixBreakdownTargetColumn: string;
  abilityMatrixShareColumn: string;
  /** The three stacked panels (07.1-06.7) — each names itself, in the reader own words. */
  abilityMatrixPanelEnemies: string;
  abilityMatrixPanelFriendly: string;
  abilityMatrixPanelReceived: string;
  /**
   * Where one hero's seconds went — the small table whose parts add up to
   * its own total (07.1-06.7, C-9 as re-written 2026-09-10: «зараз треба
   * тільки факти і статистика, оформи гарне табличне рішення»).
   *
   * A rank block stood beside it for one build — applied and received with
   * their rank of ten, behind a «чим рахувати» toggle — and the founder took
   * it off the live screen the same day («приховай»), which took ten strings
   * with it. `abilityMatrixStandings` keeps its place in `packages/core`;
   * nothing in this table reads it.
   */
  abilityMatrixSplitName: string;
  abilityMatrixSplitScopeColumn: string;
  abilityMatrixSplitAppliedTotal: string;
  abilityMatrixSelfHeading: string;
  abilityMatrixAllyHeading: string;
  abilityMatrixEnemyHeading: string;
  /**
   * The «applied to him» reading's own trio of panel headings (07.1-06.2
   * Task 3, founder ruling 2026-09-05) — sit beside the three above, which
   * stay the «he applied» reading's own words. Both trios describe the SAME
   * three relation blocks; only the reading direction of the label changes.
   */
  abilityMatrixBearerSelfHeading: string;
  abilityMatrixBearerAllyHeading: string;
  abilityMatrixBearerEnemyHeading: string;
  /** The hero rail's own accessible label — the fieldset's legend (07.1-06.2 Task 3). */
  abilityMatrixHeroSelectLabel: string;
  /** The two team headings inside the rail — the client's own words. */
  abilityMatrixRadiantHeading: string;
  abilityMatrixDireHeading: string;
  /** The caster's name, printed under the ability name in every row, in both directions (07.1-06.2 Task 3, criterion C-2). */
  abilityMatrixCasterLabel: (casterName: string) => string;
  /**
   * One PANEL has nothing for the selected hero (07.1-06.7 — three panels
   * answer both directions at once, so the second argument is the panel's
   * own heading rather than a direction label; two of the three share a
   * direction, and «у цьому напрямку» stopped telling a reader which panel
   * was the empty one).
   *
   * Still a NEW sentence rather than the one `07.1-06.4` deleted: that
   * plan's own acceptance criterion greps for the exact literal it removed
   * (the shared, direction-agnostic "nothing here in this direction" line
   * both locales shipped before it), and reviving it here would make two
   * plans' records contradict each other.
   */
  abilityMatrixLensEmpty: (heroName: string, panelHeading: string) => string;
  /** The response carries no roster at all — rendered in place of the rail and the table. */
  abilityMatrixNoRoster: string;
  /**
   * The relation, as two colour keys rather than a sentence (07.1-06.6).
   * Self and ally share the friendly ink, so they read as ONE key; enemy
   * reads alone, and needs no function of its own — the enemy heading is
   * already a complete key on its own. Composed from the SAME three resolved
   * heading strings every cell's own qualifier uses, never a second,
   * independently worded name for a relation.
   */
  abilityMatrixFriendlyKey: (
    selfHeading: string,
    allyHeading: string,
  ) => string;
  /**
   * The unit the CELLS stopped painting, said once beside the subject line
   * (07.1-06.6). Sixty repetitions of «с» cost the hero column 14px each and
   * told the reader nothing the heading had not.
   */
  abilityMatrixDurationCaption: string;
  abilityMatrixCountCaption: string;
  /**
   * The same unit for ONE cell, spoken rather than painted — a screen reader
   * hears a cell with no heading in earshot, so the bare number rejoins its
   * unit in the accessible name. A function of the value because Ukrainian
   * counts have three plural forms and a decimal takes a fourth.
   */
  abilityMatrixDurationUnit: (seconds: number) => string;
  abilityMatrixCountUnit: (count: number) => string;
  /**
   * The datafeed key, as a tooltip alongside the resolved display name (or
   * as the sole visible text when no name is verified) — 07.1-02, D-03: a
   * founder checking a row against his own replay needs the exact key
   * Valve's log used.
   */
  abilityMatrixRawKeyTitle: (key: string) => string;
  /**
   * D-02's duration/count toggle — ONE control governs all three relation
   * blocks (Valve's own «ЕФЕКТИ» has a single toggle for the whole tab).
   * «Стан тричі по 0.4с» and «стан раз на 1.2с» are different facts, and
   * both readings are already on the response; the toggle never refetches.
   */
  abilityMatrixModeLabel: string;
  abilityMatrixModeDuration: string;
  abilityMatrixModeCount: string;
  /** A cell/total's occurrence count in count mode. */
  abilityMatrixCountValue: (count: number) => string;
  /**
   * The matrix's OWN duration formatter (07.1-06.3 Task 3, founder ruling
   * 2026-09-05 item 5 — «варто округляти дроби, до десятої або хоча б до
   * сотої», scoped in his own words to the matrix). Always prints exactly
   * one decimal place, including a whole number of seconds — «548.0 с», not
   * the bare «548 с» `effectsSecondsValue` below would print for the same
   * value, which is what put two different formats in one column.
   *
   * **A SEPARATE formatter, deliberately, never a change to
   * `effectsSecondsValue`.** That helper has THREE consumers: this matrix,
   * `EffectsSection`'s declared-vs-actual table on the SAME screen, and
   * `ScoreboardSection` on a different view — and the founder's ruling is
   * scoped to the matrix alone. `EffectsSection.test.tsx` carries a named,
   * shipped test asserting a whole second prints BARE («07.1-06.1 Task 5»).
   * Changing the shared helper would silently reformat two surfaces nobody
   * ruled on and falsify a test another plan shipped and named — do not
   * "simplify" this duplication back into one shared helper.
   */
  abilityMatrixDurationValue: (seconds: number) => string;
  /**
   * The in-place accordion (07.1-06.1 Task 4, founder ruling 2026-09-05 item
   * 3) — every ability row arrives collapsed and this is its disclosure
   * control's accessible name. Static regardless of open/closed state (the
   * DataTable's own `aria-expanded` carries that); takes the ability's
   * resolved display name, falling back to the raw datafeed key exactly the
   * way `AbilityLabel` already does — a founder checking a row against his
   * replay needs the key, and a button named after a key nobody recognises
   * is worse than one named after neither.
   *
   * **Takes the caster's name too (07.1-06.2 Task 3).** Two rows can now
   * share an ability (criterion C-2 — the row's identity is the (ability,
   * caster) pair) and two disclosures with one accessible name are two
   * controls a screen reader cannot tell apart.
   */
  abilityMatrixExpandLabel: (abilityName: string, casterName: string) => string;
  /**
   * The per-target breakdown list's own accessible name (07.1-06.5 Task 3 —
   * no longer the panel heading it belonged to, since a merged table has no
   * panel). Names the ROW it belongs to instead — the ability and its
   * caster, the SAME two facts `abilityMatrixExpandLabel`'s disclosure
   * control already resolves for this row, so the button and the list it
   * opens are named from the same two facts rather than two different ones.
   */
  abilityMatrixBreakdownLabel: (
    abilityName: string,
    casterName: string,
  ) => string;
  /**
   * A breakdown row's share, formatted to exactly one decimal place with a
   * percent sign — Task 5's rounding contract, declared here with its
   * signature so this task's own tests can assert against it. The value
   * PASSED IN is the exact, unrounded share `abilityRowBreakdown` computed;
   * rounding happens ONLY here, at display time
   * (`.claude/rules/analysis-quality.md`: the renderer computes nothing,
   * nothing generated is rounded).
   */
  abilityMatrixSharePercentValue: (share: number) => string;
  /**
   * D-06's three named holes (07.1-03, criteria 5/6) — visible lines under
   * the three blocks, each a full sentence carrying its own numerator AND
   * the shared population denominator via `CoveragePair`. Never a footnote,
   * never collapsed behind a control: a reader who cannot see what is
   * missing cannot decide whether to trust the total. `wholeMatch` is an
   * optional forward-compat qualifier 07.1-04's window will set — unused
   * today, so no call site passes it yet.
   *
   * **The unnamed and no-source lines are CLASS statements (07.1-06.1 Task
   * 2, founder ruling 2026-09-05).** Each names what its entries ARE — map
   * furniture (auras from towers, the fountain, the road) for the unnamed
   * hole, neutral creeps/Roshan/the Tormentor for the no-source one — over a
   * distribution `pnpm effect-matrix:coverage` measures into
   * `docs/generated/effect-matrix-coverage-<matchId>.json`, never a
   * hand-copied enumeration. That is the exact failure
   * `.planning/STATE.md`'s own prose breakdown of the unnamed hole
   * committed: its named modifiers do not sum to the remainder it then
   * states. A reader who wants the breakdown runs the named command; no
   * count from the composition is copied into either string here, a
   * comment, or this TSDoc — not even as an illustration. The illusion line
   * below keeps its own wording unchanged — it names the ONE genuine hole of
   * the three.
   */
  abilityMatrixUnnamedCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  abilityMatrixIllusionCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  abilityMatrixNoSourceCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  /**
   * «Шкода»'s own words (07.1-07 Task 5). Only what SOUNDS different on this
   * stream is declared here: the relation headings in the as-caster
   * direction (`abilityMatrixSelfHeading` and its two siblings — «На себе»,
   * «На союзників», «На ворогів»), the ability and total column labels, the
   * breakdown columns and the expand labels are REUSED verbatim, because a
   * relation means the same thing on both screens and a second set of words
   * for it is how two panels come to disagree about what «союзник» is.
   */
  damageMatrixHeading: string;
  damageMatrixNoStream: string;
  damageMatrixPanelEnemies: string;
  damageMatrixPanelFriendly: string;
  damageMatrixPanelReceived: string;
  /** The as-bearer trio — «наклали» becomes «завдали», the one direction whose verb changes. */
  damageMatrixBearerSelfHeading: string;
  damageMatrixBearerAllyHeading: string;
  damageMatrixBearerEnemyHeading: string;
  damageMatrixMagnitudeColumn: string;
  damageMatrixCountColumn: string;
  damageMatrixMagnitudeCaption: string;
  damageMatrixCountCaption: string;
  damageMatrixMagnitudeUnit: (value: number) => string;
  damageMatrixCountUnit: (count: number) => string;
  damageMatrixMagnitudeValue: (value: number) => string;
  /** The band's own toggle, on this view — «Шкода»/«Влучання» rather than «Тривалість»/«Скільки разів». */
  damageMatrixModeMagnitude: string;
  damageMatrixModeCount: string;
  damageMatrixNoSourceCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  damageMatrixNoTargetCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  damageMatrixIllusionCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  /**
   * The same refusal «Ефекти» prints, WITHOUT a measurement beside it — and
   * the difference is the point. There the refusal is backed by
   * `typedFlag`, because a typed direction flag exists on that stream and
   * was measured. Here nothing was measured because nothing needed to be:
   * damage has no polarity field to weigh, and the refusal is a statement
   * about what the colour encodes, not a finding.
   */
  damageMatrixPolarityRefusal: string;
  /**
   * «Лікування»'s own words (07.1-08). Like «Шкода», only what SOUNDS
   * different is declared: the as-caster relation headings, the ability and
   * total columns, the breakdown columns and the expand labels are REUSED,
   * because a relation means the same thing on all three screens.
   */
  healMatrixHeading: string;
  healMatrixNoStream: string;
  /** TWO panels, not three — the enemy block counted 0 of ~24,000 heal entries over five matches (2026-09-11). */
  healMatrixPanelFriendly: string;
  healMatrixPanelReceived: string;
  /** The as-bearer trio — «наклали» becomes «зцілили». */
  healMatrixBearerSelfHeading: string;
  healMatrixBearerAllyHeading: string;
  healMatrixBearerEnemyHeading: string;
  healMatrixMagnitudeColumn: string;
  healMatrixCountColumn: string;
  healMatrixMagnitudeCaption: string;
  healMatrixCountCaption: string;
  healMatrixMagnitudeUnit: (value: number) => string;
  healMatrixCountUnit: (count: number) => string;
  healMatrixMagnitudeValue: (value: number) => string;
  healMatrixModeMagnitude: string;
  healMatrixModeCount: string;
  /**
   * The no-inflictor row, named for what it measurably IS. Every
   * no-inflictor heal carrying a healer also carries `healFromRegen` —
   * 12,301 of 12,301 across five matches — so this is a rate, not a guess.
   */
  healMatrixRegen: string;
  /** Why there is no «зцілив ворогів» panel — stated rather than left as an absence a reader has to notice. */
  healMatrixNoEnemyNote: string;
  healMatrixNoSourceCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  healMatrixNoTargetCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  healMatrixIllusionCoverageLine: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  healMatrixPolarityRefusal: string;
  /**
   * D-05's polarity refusal (07.1-03, criterion 3) — a statement, not a
   * silence: this table does not say whether an effect helped or hurt, with
   * the `typedFlag` `CoveragePair` measurement that makes the refusal
   * honest rather than a hedge. Points at the deferred per-ability polarity
   * table (`docs/BACKLOG.md`) rather than restating its own measurement —
   * one home for that number.
   */
  abilityMatrixPolarityRefusal: (
    pair: CoveragePair,
    wholeMatch?: boolean,
  ) => string;
  /**
   * D-07's page-wide time window (07.1-04, criterion 8) — the two-handle
   * slider's own group label, plus each handle's OWN accessible name
   * (`matchWindowFromLabel`/`matchWindowToLabel`) so a screen reader or a
   * test can address either one without guessing which is which.
   */
  matchWindowGroupLabel: string;
  matchWindowFromLabel: string;
  matchWindowToLabel: string;
  /**
   * Playback-capture coverage (SPEC-0036). Three honest states, and the
   * no-data one exists because 0 of 0 must never render as 100%.
   */
  coverageLine: (
    captured: number,
    inWindow: number,
    pct: number,
    windowDays: number,
  ) => string;
  coverageNoData: (windowDays: number) => string;
  coverageNotEntitled: string;
  /**
   * The match room (SPEC-0073). The not-found string covers unknown AND
   * revoked tokens on purpose — a revoked link must be indistinguishable
   * from one that never existed.
   */
  roomScreenName: string;
  roomNotFound: string;
  regionRoomTeam: string;
  roomResult: (didRadiantWin: boolean) => string;
  roomScoreLine: (radiantKills: number, direKills: number) => string;
  roomDurationLine: (clock: string) => string;
  roomNetworthHeading: string;
  /** Side is «Radiant»/«Dire» verbatim — the game's own words, not ours. */
  roomNetworthFinal: (side: string, value: string) => string;
  roomNetworthPeak: (side: string, value: string, minute: number) => string;
  roomChronologyHeading: string;
  roomKilledBy: (killer: string) => string;
  /**
   * SPEC-0077 — a fight on the chronology. Counts read viewer-first when the
   * viewer's side is known, radiant-first otherwise; the exact wording is the
   * founder's to review (spec §Behaviour).
   */
  roomFightDeaths: (first: number, second: number) => string;
  /** Viewer-signed swing; `signed` arrives formatted WITH its sign. «≈» is the honest coarseness of minute buckets. */
  roomFightSwingViewer: (signed: string) => string;
  /** No viewer to sign for — the game's own side words, like the net-worth lines. */
  roomFightSwingNeutral: (side: string, value: string) => string;
  /** Honest gaps: a chronology missing players must say so, never imply calm. */
  roomDeathsPartial: string;
  roomDeathsNone: string;
  regionRoomReports: string;
  roomReportsHeading: string;
  roomReportsTabsLabel: string;
  roomNoAttached: string;
  roomAttachMine: string;
  roomDetachMine: string;
  regionRoomControls: string;
  roomOpen: string;
  roomLinkReady: string;
  roomOpenLink: string;
  /** «Вхід і матчі» canonical header (SPEC-0075 Phase 1b). */
  matchesKicker: string;
  matchesHeadline: string;
  matchesWindowNote: string;
  /** SPEC-0076: shown when the list was served from the stored window. */
  matchesStoredWindowNote: string;
  matchesInWindowLabel: string;
  matchesContextLine: (steamAccountId: number, count: number) => string;
  matchesSignedOutHeadline: string;
  matchesSignedOutNote: string;
  /** «Прогрес і фокус» focus hero (SPEC-0075 Phase 1c). */
  focusHeroKicker: string;
  focusHeroLabel: string;
  /** The «this row is you» chip (SPEC-0075 Phase 2, шкода grouping). */
  youChip: string;
  /** Per-row goal verdict in the metrics table (SPEC-0075 Phase 2). */
  metricsGoalMet: string;
  metricsGoalMissed: string;
  progressContextLine: (
    metricId: string,
    comparator: string,
    target: number,
  ) => string;
}

/**
 * The one-decimal rounding contract (07.1-06.1 Task 5, founder ruling
 * 2026-09-05 item 5 — «варто округляти дроби, до десятої або хоча б до
 * сотої»), LOCAL to this file and shared by both locale blocks below since
 * the rule is locale-agnostic: an integer prints bare, anything else prints
 * to exactly one decimal place. Mirrors `packages/core/src/analysis/
 * progress.ts`'s own `formatValue` shape.
 *
 * Rounding happens HERE and nowhere else. `packages/core` keeps exact
 * values, the API payload keeps exact values, and the generated coverage
 * artifact keeps integer counts and pairs — rounding any of those would
 * corrupt the measurement criterion C-1 is checked against
 * (`.claude/rules/analysis-quality.md`).
 */
function oneDecimal(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

const en: UiStrings = {
  navSurfaces: "App sections",
  navMatchViews: "Match views",
  navMatchDetailViews: "Match detail views",
  surfaceMatches: "Sign-in & matches",
  surfaceProgress: "Progress & focus",
  surfaceSubscription: "Subscription",
  viewScoreboard: "Scoreboard",
  viewReport: "Report",
  viewTimeline: "Timeline",
  viewDamage: "Damage",
  viewDetails: "Details",
  matchScreenName: (matchId) => `Match ${matchId}`,
  matchSignedOut:
    "This match belongs to an account. Sign in through Steam to open it.",
  regionTimeline: "Timeline",
  timelineLead:
    "The same findings, laid out in time. Nothing new is said here — only when it was said.",
  timelineAxisLabel: "Match axis",
  timelineEmpty:
    "No finding in this report is tied to a moment, so there is no axis to build.",
  momentDetailHeading: "About this moment",
  momentKiller: (hero) => `damage source: ${hero}`,
  momentYou: "you",
  momentBracketAverage: "bracket average",
  regionScoreboardView: "Match record",
  scoreboardViewLead:
    "All ten players, the same columns the Dota client's own post-match screen shows.",
  scoreboardNoRecord: "No record for this side.",
  scoreboardHeroColumnLabel: "Hero",
  scoreboardNetWorth: "Net worth",
  scoreboardLevel: "Level",
  scoreboardKills: "K",
  scoreboardDeaths: "D",
  scoreboardAssists: "A",
  scoreboardGpm: "GPM",
  scoreboardXpm: "XPM",
  scoreboardLastHits: "LH",
  scoreboardDenies: "DN",
  scoreboardHeroDamage: "Hero damage",
  scoreboardNetWorthRank: "Net worth rank",
  scoreboardObserverWardsPlaced: "Obs wards placed",
  scoreboardSentryWardsPlaced: "Sentry wards placed",
  scoreboardWardsDewarded: "Wards destroyed",
  scoreboardSupportGoldSpent: "Support gold spent",
  scoreboardCouriersKilled: "Couriers killed",
  scoreboardCampsStacked: "Camps stacked",
  scoreboardRampages: "Rampages",
  scoreboardTripleKills: "Triple kills",
  scoreboardAegisSnatched: "Aegis snatched",
  scoreboardRapiersPurchased: "Rapiers bought",
  scoreboardHealingGiven: "Healing given",
  scoreboardControlDuration: "Control duration",
  scoreboardSummaryLinkLabel: (hero, value, viewLabel) =>
    `${hero} — ${value}, open ${viewLabel}`,
  scoreboardCoveragePairLine: (pair) =>
    `Match record: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} players carry banked metadata`,
  valveScoresHeading: "Valve's own scores",
  valveScoresNote:
    "Farm, fight, push and support scores as Valve's own client computes them — an undocumented formula, shown here because the Dota client shows it, not as our judgement.",
  valveFarmScoreLabel: "Farm score",
  valveFightScoreLabel: "Fight score",
  valvePushScoreLabel: "Push score",
  valveSupportScoreLabel: "Support score",
  economyViewLead:
    "Per-minute economy for all ten players — net worth is the client's own banked series, level is derived from banked level-up times.",
  economyNetWorthLabel: "Net worth",
  economyLevelLabel: "Level",
  economyCurveSummaryLabel: (curveLabel) => `${curveLabel} — final values`,
  scoreboardViewTabsLabel: "Match record sections",
  scoreboardTabLabel: "Scoreboard",
  economyTabLabel: "Economy",
  economyMarkersLabel: "Deaths and purchases",
  economyDeathMarkerLine: (hero, minute, clock, goldLost) =>
    goldLost === undefined
      ? `Minute ${minute} — ${hero} died at ${clock}`
      : `Minute ${minute} — ${hero} died at ${clock}, gold lost: ${goldLost.toLocaleString()}`,
  economyPurchaseMarkerLine: (hero, item, minute, clock) =>
    `Minute ${minute} — ${hero} bought ${item} at ${clock}`,
  itemisationTabLabel: "Itemisation",
  itemisationViewLead:
    "All ten players' purchases on one shared time axis — pick a second and read down every row to see what everyone had at that moment.",
  itemisationAxisLabel: "Itemisation timeline",
  itemisationPurchaseLabel: (itemName, clock) => `${itemName} at ${clock}`,
  itemisationSkillBuildHeading: "Skill build",
  itemisationLevelUpLine: (hero, level, clock, abilityId) =>
    abilityId === undefined
      ? `${hero} — level ${level} at ${clock}`
      : `${hero} — level ${level} at ${clock} (ability ${abilityId})`,
  regionDamageView: "Damage breakdown",
  damageViewLead:
    "Who dealt how much, over the whole game. The same numbers on a single moment live in the timeline — there they answer a different question.",
  damageTypeHeading: "Damage type",
  damageTypeUnnamed: "<unnamed>",
  momentSourcesHeading: "Sources at this moment",
  momentSourcesNote:
    "The damage stream is banked per match, not per moment, so these rows hold their place and carry no figures.",
  sourceFromHand: "from hand",
  sourceAbility: "ability <name>",
  sourceUnit: "unit <name>",
  placeholderDamage: "<damage>",
  thinReportLabel: "Why there are so few findings",
  thinReportNote:
    "This is a complete report for the sources this match has, not a truncated one. Thickness is bought with data sources — a replay, captured playback — never with padding.",
  noRankNoteLabel: "No bracket comparisons",
  noRankNote:
    "This account has no rank on record, so the report shows no bracket averages — not as a number and not as a «~». Everything below was measured inside this match. The comparative half switches itself on once calibration happens.",
  subscriptionLead:
    "There is no subscription yet — everything that works today works for free. What exists is capture coverage: how many of your recent games we managed to bank deep replay data for.",
  tagline: "Honest, post-match coaching for Dota 2.",
  errorFallback: "Something went wrong — is the API running?",
  loadingMatches: "Loading matches…",
  pickMatch: "Pick a ranked match",
  storyLabel: "How did this game feel? (optional)",
  storyPlaceholder:
    "In your own words — why did the game go the way it did? The report will answer with numbers.",
  storyBlockHeading: "Your read on the game",
  storyNotAttached:
    "This match already has a stored report, so your note didn't attach to it.",
  storyRegenerate: "Regenerate with my note",
  analyzingMatch: "Analyzing the match…",
  progressHeading: "Progress",
  progressLoading: "Looking at your recent games…",
  analyzeStretch: "Analyze best vs worst stretch",
  refreshHistory: "Refresh history & re-analyze",
  periodLoading:
    "Analyzing your ranked history… (first run ingests it and can take a moment)",
  emptyMatches: "No parsed ranked matches found for this account yet.",
  winBadge: "WIN",
  lossBadge: "LOSS",
  // Hero names stay English in both locales (SPEC-0007 founder decision).
  heroLabel: heroName,
  steamIdLabel:
    "Steam account ID, Steam64 ID, or profile URL (Steam/Dotabuff/STRATZ)",
  steamIdPlaceholder: "e.g. 86745912 or steamcommunity.com/profiles/7656…",
  loadMatches: "Load matches",
  exposeHint:
    "Your profile must have “Expose Public Match Data” enabled in Dota 2.",
  severityLabels: {
    strength: "went well",
    major: "biggest fix",
    minor: "worth a look",
  },
  whyHappened: "Why it happened",
  whatToChange: "What to change",
  nextGameFocus: "Next game focus",
  regionVerdict: "Verdict",
  regionFindings: "Findings, by importance",
  noMechanismNote:
    "Observation — there is no mechanism, so there is no prescription either.",
  statCsAtTen: "CS @10",
  statDeaths: "Deaths",
  regionEpisodes: "Episodes of this match",
  episodesHeading: "Episodes",
  episodePattern: "pattern",
  episodeEnemiesNear: (n) => `${n} enemies near`,
  episodeAlliesNear: (n) => `${n} allies near`,
  episodeControlSeconds: (s) => `${s}s controlled`,
  episodeSeen: "seen before the burst",
  episodeUnseen: "caught from fog",
  episodeGoldLost: (g) => `−${g} gold`,
  episodeDowntime: (s) => `${s}s dead`,
  episodeUnfarmed: (g) => `~${g} unfarmed`,
  bracketAverage: "(your bracket’s average)",
  noRankOnRecord: "no rank on record",
  matchHeader: (matchId, role, bracket) =>
    `Match ${matchId} · ${role} · ${bracket}`,
  bestStretch: "Best stretch",
  worstStretch: "Worst stretch",
  periodHeading: (historyGames) =>
    `Best vs worst stretch · last ${historyGames} ranked games`,
  gamesShort: (n) => `${n} game${n === 1 ? "" : "s"}`,
  lobbyAvg: "(lobby avg)",
  bestLabel: (sample) => `best (${sample} games):`,
  worstLabel: (sample) => `worst (${sample} games):`,
  developmentFocus: "Development focus",
  dataCoverage: "Data coverage",
  noiseGateLine: (realGapPp, p95Pp, shuffles) =>
    `Stretch gap ${realGapPp} pp vs your own noise p95 ${p95Pp} pp over ${shuffles} reshuffles — shown only when the gap beats the noise.`,
  noFocusYet: "No trackable focus yet — generate your first match report.",
  dynamics: "Trend",
  deathPatterns: "Death patterns",
  storedGamesNote: (n) => `${n} stored ranked games. Correlations, not causes.`,
  lastFocus: "Last focus",
  verdictLabels: {
    holding: "holding",
    "not-holding": "not yet",
    "insufficient-data": "too few games",
  },
  feedbackHeading: "Feedback",
  feedbackPlaceholder:
    "What worked, what confused you, what's missing — a couple of sentences is plenty.",
  feedbackSend: "Send",
  feedbackSending: "Sending…",
  feedbackThanks: "Thank you! Every note shapes what gets built next.",
  feedbackError: "Couldn't send — your text is kept, try again.",
  regionMatchPicker: "Match picker",
  regionProgress: "Progress",
  regionPeriodControls: "Period analysis controls",
  regionPeriodReport: "Period analysis",
  regionCoachReport: "Coach report",
  listRecentMatches: "Recent ranked matches",
  localeSwitch: "Language",
  themeSwitch: "Theme",
  themeDark: "dark",
  themeLight: "light",
  steamIdInvalid:
    "That is not a Steam ID we recognise. Paste a Steam32 or Steam64 id, or a profile link.",
  emptyInsights: "Nothing in this match stood out enough to write down.",
  emptyFindings:
    "No habit separated the two stretches — the numbers were too close to call.",
  emptyDeltas: "Not enough stored games yet to show movement.",
  privacyHeading: "Your data",
  privacyStored:
    "We store your Steam32 ID, your ranked history, the reports generated for you and any feedback you send. No email, no password, no IP address. The narrative model runs locally.",
  privacyDeletion:
    "Sign in through Steam to delete it yourself, or write to the founder with your Steam32 ID. Cached matches stay: each is a public game holding nine other players who did not ask to be deleted.",
  privacyContact: "oleksii.bidiak@gmail.com",
  accountHeading: "Your account",
  signInWithSteam: "Sign in through Steam",
  signInWhy:
    "Signing in through Steam proves the account is yours. Typing an id does not, which is why deleting your data needs the sign-in.",
  signInToDelete:
    "To delete your data you have to sign in through Steam first — an account id anyone can look up is not proof it is yours.",
  signedInAs: (steamAccountId) =>
    `Signed in through Steam as ${steamAccountId}.`,
  signOut: "Sign out",
  deleteMyData: "Delete my data",
  downloadMyData: "Download my data",
  reverifyToDelete: "Sign in through Steam again to delete your data",
  deleteConfirm:
    "This erases your reports, match history, feedback and sessions. It cannot be undone. Cached matches stay — each is a public game with nine other players in it.",
  deleteYes: "Yes, delete everything",
  deleteNo: "Cancel",
  accountErased: "Your data has been deleted. Nothing identifying you is left.",
  learnNav: "Game knowledge",
  focusSignedOut:
    "Sign in through Steam to set a focus — a goal needs your own games to be measured against.",
  focusChosenLabel: "Your current focus",
  focusChoosing: "Saving…",
  focusTitle: "Your focus",
  focusLead:
    "Pick one goal to work on. Every target is a number you already reach in some of your recent games.",
  focusChooseAction: "Make this my focus",
  focusNoRole:
    "Your position could not be resolved from recent games, so no goals are offered — a role-blind goal would suggest farm targets to a support.",
  regionFocusCatalog: "Focus catalog",
  focusGroupLabel: (groupId) =>
    groupId === "general"
      ? "General goals"
      : {
          pos1: "Position 1 · carry",
          pos2: "Position 2 · mid",
          pos3: "Position 3 · offlane",
          pos4: "Position 4 · support",
          pos5: "Position 5 · hard support",
        }[groupId],
  focusYourPosition: "your position",
  regionMetricsTable: "Metrics table",
  metricsHeading: "Your metrics, match by match",
  metricsLead:
    "The stored games your progress verdicts are computed from. An empty cell means the data does not reach there — never a zero.",
  metricsEmpty: "No stored ranked games yet — generate a first report.",
  metricsAggregateRowLabel: "Median of visible",
  metricsPeriodLabel: "Period",
  metricsPeriodAll: "all history",
  metricsPeriodLast: (n) => `last ${n}`,
  metricsPositionLabel: "Position",
  metricsPositionAll: "all",
  metricsColDate: "Date",
  metricsColHero: "Hero",
  metricsColRole: "Pos",
  metricsColResult: "Result",
  metricsColFocus: "Focus",
  metricsResultWin: "win",
  metricsResultLoss: "loss",
  reconstructionShow: "Replay the episode",
  reconstructionHide: "Collapse the replay",
  reconstructionUnavailable:
    "No replay for this match — its positions were never banked.",
  reconstructionMapLabel: (clock) => `Episode map, ${clock}`,
  reconstructionPlay: "Play",
  reconstructionPause: "Pause",
  reconstructionScrubberLabel: "Episode time",
  reconstructionMissing: (names) => `No positions for: ${names}`,
  reconstructionDotSelf: (hero) => `${hero} (you)`,
  reconstructionDotAlly: (hero) => `${hero} (ally)`,
  reconstructionDotEnemy: (hero) => `${hero} (enemy)`,
  learnHeading: "Game knowledge",
  learnIntro:
    "Rules of the game, not readings of your matches. No account needed — your progress stays in this browser.",
  learnCardsHeading: "Read first",
  learnQuizHeading: "Check yourself",
  learnTopicProgress: (answered, total) => `${answered} of ${total} answered`,
  learnTopicComplete: "Topic complete",
  learnAnswerCorrect: "Correct",
  learnAnswerIncorrect: "Not quite",
  learnExplanation: "Why",
  regionCurriculum: "Game knowledge",
  damageHeading: "Damage: all ten players",
  damageNoStream:
    "No damage stream was banked for this match. Our parser started recording it on 2026-08-11 and never fills it in backwards, so older matches carry none — this is «nobody looked», not «nobody dealt damage».",
  damageHeroColumnLabel: "Hero",
  damageCoveragePairLine: (pair) =>
    `Damage stream: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} events banked`,
  damageTotalToHeroes: "To heroes, total",
  damageDealtToHeroes: "By their own hands",
  damageFromOwnedUnits: "Through their units",
  damageTakenFromHeroes: "From heroes",
  damageToBuildings: "To buildings",
  damageToOther: "To creeps and everything else",
  damageSelfInflicted: "To themselves",
  damageToIllusions: "To illusions",
  damageUnattributedHeading: "Damage we cannot credit to a hero",
  damageUnattributedNote:
    "Illusions and owned wards already credit their owner (SPEC-0058) — this line no longer holds every entry the vendor itself leaves blank. What remains is mostly a unit whose ownership changed mid-match faster than our current join can follow, most often a dominated neutral creep: rather than guess who owned it at that moment, we leave it unnamed here instead of crediting the wrong hero.",
  damageSourcesLabel: "Biggest sources",
  damagePlainAttack: "Plain attack",
  viewHealing: "Healing",
  regionHealingView: "Healing breakdown",
  healingViewLead:
    "Who healed whom, over the whole game — given and received, with regen and lifesteal kept apart from the total.",
  healingHeading: "Healing: all ten players",
  healingNoStream: "No heal stream was banked for this match.",
  healingHeroColumnLabel: "Hero",
  healingReceivedColumnLabel: "Received",
  healingGivenColumnLabel: "Given",
  healingRegenColumnLabel: "From regen",
  healingLifestealColumnLabel: "From lifesteal",
  healingUnattributedHeading: "Healing we cannot credit to a hero",
  healingUnattributedNote:
    "A heal whose target names no hero — a summon, a building — is credited to nobody's row here rather than guessed onto the nearest one.",
  viewEffects: "Effects",
  regionEffectsView: "Effects breakdown",
  effectsViewLead:
    "Every effect one hero applied to another, for both teams — who applied what to whom, for how long, and how many times.",
  effectsHeading: "Effects: control durations, declared vs actual",
  effectsNoStream: "No modifier stream was banked for this match.",
  effectsEmpty: "No control durations in this match.",
  effectsSourceHeroColumnLabel: "Applied by",
  effectsBearerHeroColumnLabel: "Applied to",
  effectsKindColumnLabel: "Kind",
  effectsKindStun: "Stun",
  effectsKindRoot: "Root",
  effectsKindSilence: "Silence",
  effectsKindMotion: "Motion control",
  effectsDeclaredColumnLabel: "Declared",
  effectsActualColumnLabel: "Actual",
  effectsPurgedColumnLabel: "Purged",
  effectsSecondsValue: (seconds) => `${oneDecimal(seconds)}s`,
  effectsUnverifiedHeading: "Control-duration referee",
  effectsUnverifiedNote:
    "UNVERIFIED — no referee exists yet for control durations from this stream. The closest candidate (net_worth_rank / camps_stacked / stun_duration ties, measured against the game-events layer) killed its own ≥90% agreement bar: stun_duration read 4/140 (2.9%) on the 15-replay corpus (01.5-07, measured 2026-09-02). Every duration above stays unverified until a referee clears that bar.",
  abilityMatrixHeading: "Effects: ability × hero matrix",
  abilityMatrixNoStream: "No modifier stream was banked for this match.",
  abilityMatrixAbilityColumnLabel: "Ability",
  abilityMatrixTotalColumnLabel: "Total",
  abilityMatrixSecondsColumn: "Seconds",
  abilityMatrixCountColumn: "Times",
  abilityMatrixBreakdownTargetColumn: "Target",
  abilityMatrixShareColumn: "Share",
  abilityMatrixPanelEnemies: "Applied to enemies",
  abilityMatrixPanelFriendly: "Applied to himself and allies",
  abilityMatrixPanelReceived: "Applied to him",
  abilityMatrixSplitName: "Where his seconds went",
  abilityMatrixSplitScopeColumn: "Onto whom",
  abilityMatrixSplitAppliedTotal: "Applied in total",
  abilityMatrixSelfHeading: "Self-applied",
  abilityMatrixAllyHeading: "Applied to allies",
  abilityMatrixEnemyHeading: "Applied to enemies",
  abilityMatrixBearerSelfHeading: "Self-applied",
  abilityMatrixBearerAllyHeading: "Applied by allies",
  abilityMatrixBearerEnemyHeading: "Applied by enemies",
  abilityMatrixHeroSelectLabel: "Selected hero",
  abilityMatrixRadiantHeading: "Radiant",
  abilityMatrixDireHeading: "Dire",
  abilityMatrixCasterLabel: (casterName) => `Cast by ${casterName}`,
  // 07.1-06.7 — a NEW sentence, deliberately not the one 07.1-06.4 deleted
  // (see the interface's own doc comment for why), and naming the PANEL
  // rather than the direction two of the three panels share.
  abilityMatrixLensEmpty: (heroName, panelHeading) =>
    `No rows for ${heroName} in this panel (${panelHeading}).`,
  abilityMatrixNoRoster: "No roster was returned for this match.",
  // Groups self/ally (the shared friendly ink) into one key — composed from
  // the SAME heading strings the cell qualifier uses.
  abilityMatrixFriendlyKey: (selfHeading, allyHeading) =>
    `${selfHeading} / ${allyHeading}`,
  abilityMatrixDurationCaption: "duration, seconds",
  abilityMatrixCountCaption: "occurrences",
  abilityMatrixDurationUnit: () => "seconds",
  abilityMatrixCountUnit: (count) => (count === 1 ? "time" : "times"),
  abilityMatrixRawKeyTitle: (key) => `Datafeed key: ${key}`,
  abilityMatrixModeLabel: "Show",
  abilityMatrixModeDuration: "Duration",
  abilityMatrixModeCount: "Count",
  // 07.1-06.6 — the cell paints the bare figure; its unit is stated once
  // above the table and rejoins the cell's ACCESSIBLE name via
  // abilityMatrixCountUnit / abilityMatrixDurationUnit.
  abilityMatrixCountValue: (count) => String(count),
  // 07.1-06.3 Task 3 — always exactly one decimal place, unlike
  // effectsSecondsValue's bare-integer branch. See the interface's own doc
  // comment for why this is a SEPARATE formatter rather than a change to it.
  abilityMatrixDurationValue: (seconds) => seconds.toFixed(1),
  abilityMatrixExpandLabel: (abilityName, casterName) =>
    `Expand ${abilityName}, cast by ${casterName}`,
  // 07.1-06.5 Task 3 — names the ROW (ability + caster), never a panel.
  abilityMatrixBreakdownLabel: (abilityName, casterName) =>
    `Breakdown: ${abilityName}, cast by ${casterName}`,
  // Deliberately NOT routed through `oneDecimal` above: a share must print
  // to EXACTLY one decimal place always (Task 5's own behaviour contract),
  // including a whole percentage like 100 — `oneDecimal`'s bare-integer
  // branch exists for durations, where a whole SECOND is meant to read
  // without a decimal point, the opposite convention for this value.
  abilityMatrixSharePercentValue: (share) => `${(share * 100).toFixed(1)}%`,
  abilityMatrixUnnamedCoverageLine: (pair, wholeMatch) =>
    `Map auras — towers, the fountain, the road — not hero abilities: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries carry no ability name${wholeMatch === false ? " (windowed)" : ""}. Composition: pnpm effect-matrix:coverage.`,
  abilityMatrixIllusionCoverageLine: (pair, wholeMatch) =>
    `Bearer is an illusion, not the hero: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries${wholeMatch === false ? " (windowed)" : ""}.`,
  abilityMatrixNoSourceCoverageLine: (pair, wholeMatch) =>
    `Neutral creeps, Roshan and the Tormentor — not heroes: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries carry no hero source in this match${wholeMatch === false ? " (windowed)" : ""}. A unit under a player's control landing here would be a real hole — on this match none did. Composition: pnpm effect-matrix:coverage.`,
  damageMatrixHeading: "Damage: who, to whom, with what",
  damageMatrixNoStream: "No damage stream was banked for this match.",
  damageMatrixPanelEnemies: "Dealt to enemies",
  damageMatrixPanelFriendly: "Dealt to himself and allies",
  damageMatrixPanelReceived: "Dealt to him",
  damageMatrixBearerSelfHeading: "To himself",
  damageMatrixBearerAllyHeading: "From allies",
  damageMatrixBearerEnemyHeading: "From enemies",
  damageMatrixMagnitudeColumn: "Damage",
  damageMatrixCountColumn: "Hits",
  damageMatrixMagnitudeCaption: "damage",
  damageMatrixCountCaption: "hits",
  damageMatrixMagnitudeUnit: () => "damage",
  damageMatrixCountUnit: (count) => (count === 1 ? "hit" : "hits"),
  damageMatrixMagnitudeValue: (value) => Math.round(value).toLocaleString(),
  damageMatrixModeMagnitude: "Damage",
  damageMatrixModeCount: "Hits",
  damageMatrixNoSourceCoverageLine: (pair, wholeMatch) =>
    `Lane creeps, towers and neutrals — Valve credits these to nobody: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries name no hero source${wholeMatch === false ? " (windowed)" : ""}. The same damage is in the «unattributed» line of the table below.`,
  damageMatrixNoTargetCoverageLine: (pair, wholeMatch) =>
    `Target is not a hero — creeps, buildings, wards: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries${wholeMatch === false ? " (windowed)" : ""}. A hero × hero grid has no column for them; the per-hero table below still counts them.`,
  damageMatrixIllusionCoverageLine: (pair, wholeMatch) =>
    `Target is an illusion, not the hero it copies: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries${wholeMatch === false ? " (windowed)" : ""}.`,
  damageMatrixPolarityRefusal:
    "Not claimed: whether a number was good. Colour says WHO, relative to the selected hero — damage to an enemy is not painted as a win and damage to an ally is not painted as a mistake.",
  healMatrixHeading: "Healing: who, whom, with what",
  healMatrixNoStream: "No heal stream was banked for this match.",
  healMatrixPanelFriendly: "Healed himself and allies",
  healMatrixPanelReceived: "Healed him",
  healMatrixBearerSelfHeading: "Himself",
  healMatrixBearerAllyHeading: "From allies",
  healMatrixBearerEnemyHeading: "From enemies",
  healMatrixMagnitudeColumn: "Healing",
  healMatrixCountColumn: "Ticks",
  healMatrixMagnitudeCaption: "healing",
  healMatrixCountCaption: "ticks",
  healMatrixMagnitudeUnit: () => "healing",
  healMatrixCountUnit: (count) => (count === 1 ? "tick" : "ticks"),
  healMatrixMagnitudeValue: (value) => Math.round(value).toLocaleString(),
  healMatrixModeMagnitude: "Healing",
  healMatrixModeCount: "Ticks",
  healMatrixRegen: "Regeneration",
  healMatrixNoEnemyNote:
    "There is no «healed enemies» panel: healing an enemy hero is not something Dota does. Measured 2026-09-11 — 0 of ~24,000 heal entries across five matches.",
  healMatrixNoSourceCoverageLine: (pair, wholeMatch) =>
    `The fountain, a shrine, backdoor protection — the wire names no healer: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries${wholeMatch === false ? " (windowed)" : ""}. Normal on this stream, unlike on damage.`,
  healMatrixNoTargetCoverageLine: (pair, wholeMatch) =>
    `Healed unit is not a hero — a summon, a building: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries${wholeMatch === false ? " (windowed)" : ""}.`,
  healMatrixIllusionCoverageLine: (pair, wholeMatch) =>
    `An illusion on one end or the other: ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries${wholeMatch === false ? " (windowed)" : ""}. An illusion carries the hero id of the hero it copies, so crediting either end would report a heal that never reached him.`,
  healMatrixPolarityRefusal:
    "Not claimed: whether a number was good. Colour says WHO, relative to the selected hero.",
  abilityMatrixPolarityRefusal: (pair, wholeMatch) =>
    `Not claimed: whether an effect helped or hurt. Only ${pair.banked.toLocaleString()} of ${pair.population.toLocaleString()} entries carry an unambiguous typed flag${wholeMatch === false ? " (windowed)" : ""} — team relation is a strong heuristic, not a referee. A per-ability table is deferred; see docs/BACKLOG.md.`,
  matchWindowGroupLabel: "Time window",
  matchWindowFromLabel: "Window start",
  matchWindowToLabel: "Window end",
  coverageLine: (captured, inWindow, pct, windowDays) =>
    `Deep replay data is stored for ${captured} of your ${inWindow} games from the last ${windowDays} days (${pct}%).`,
  coverageNoData: (windowDays) =>
    `No games in the last ${windowDays} days yet, so there is nothing to capture.`,
  coverageNotEntitled:
    "Deep replay data is captured for subscribers only — right now we are not storing it for your games.",
  roomScreenName: "Match room",
  roomNotFound:
    "There is no room here — the link is invalid or the room was closed by its creator.",
  regionRoomTeam: "Team layer",
  roomResult: (didRadiantWin) =>
    didRadiantWin ? "Radiant victory" : "Dire victory",
  roomScoreLine: (radiantKills, direKills) =>
    `Kill score ${radiantKills} : ${direKills}`,
  roomDurationLine: (clock) => `Duration ${clock}`,
  roomNetworthHeading: "Net-worth swing",
  roomNetworthFinal: (side, value) => `Final lead: ${side} +${value}`,
  roomNetworthPeak: (side, value, minute) =>
    `Peak: ${side} +${value} at minute ${minute}`,
  roomChronologyHeading: "Hero deaths, all ten players",
  roomKilledBy: (killer) => `by ${killer}`,
  roomFightDeaths: (first, second) => `${first}×${second} deaths`,
  roomFightSwingViewer: (signed) => `swing ≈${signed}`,
  roomFightSwingNeutral: (side, value) => `swing ≈+${value} (${side})`,
  roomDeathsPartial:
    "Some players' deaths are missing from this list — the match data does not carry them.",
  roomDeathsNone:
    "The match data carries no per-death events, so the chronology cannot be assembled.",
  regionRoomReports: "Players' reports",
  roomReportsHeading: "Players' reports",
  roomReportsTabsLabel: "Attached reports",
  roomNoAttached:
    "No player has opened their personal report to this room yet.",
  roomAttachMine: "Attach my report",
  roomDetachMine: "Close my report",
  regionRoomControls: "Match room",
  roomOpen: "Open a room",
  roomLinkReady:
    "The room is open — send this link to your party. Anyone with the link can view it, no sign-in needed.",
  roomOpenLink: "Go to the room",
  matchesKicker: "Account",
  matchesHeadline: "The matches the app can see",
  matchesWindowNote:
    "The list comes from Steam's match-history window. If a game is missing here, the app did not hide it — the window does not serve it.",
  matchesStoredWindowNote:
    "The match source is unavailable right now — showing the stored window.",
  matchesInWindowLabel: "Matches in window",
  matchesContextLine: (steamAccountId, count) =>
    `STEAM ${steamAccountId} · ${count} IN WINDOW`,
  matchesSignedOutHeadline: "First — sign in through Steam",
  matchesSignedOutNote:
    "This is the main state, not an error: matches belong to an account, and Steam is the only honest way to prove one.",
  focusHeroKicker: "Focus",
  focusHeroLabel: "Active focus",
  youChip: "you",
  metricsGoalMet: "met",
  metricsGoalMissed: "missed",
  progressContextLine: (metricId, comparator, target) =>
    `FOCUS: ${metricId.toUpperCase()} ${comparator}${target}`,
};

const ukGames = (n: number): string => ukPlural(n, "гра", "гри", "ігор");

const uk: UiStrings = {
  navSurfaces: "Розділи застосунку",
  navMatchViews: "Ракурси матчу",
  navMatchDetailViews: "Подробиці матчу",
  surfaceMatches: "Вхід і матчі",
  surfaceProgress: "Прогрес і фокус",
  surfaceSubscription: "Підписка",
  viewScoreboard: "Табло",
  viewReport: "Звіт",
  viewTimeline: "Хронологія",
  // SPEC-0075's glossary rule (glossary.test.ts) — see this key's own doc
  // comment in UiStrings above.
  viewDamage: "Шкода",
  viewDetails: "Подробиці",
  matchScreenName: (matchId) => `Матч ${matchId}`,
  matchSignedOut:
    "Матч належить акаунту. Увійди через Steam, щоб його відкрити.",
  regionTimeline: "Хронологія",
  timelineLead:
    "Ті самі інсайти, розкладені в часі. Нічого нового тут не сказано — лише коли саме це сталося.",
  timelineAxisLabel: "Вісь матчу",
  timelineEmpty:
    "Жоден висновок цього звіту не прив'язаний до часу, тож осі нема з чого зібрати.",
  momentDetailHeading: "Про цей момент",
  momentKiller: (hero) => `джерело шкоди: ${hero}`,
  momentYou: "ти",
  momentBracketAverage: "середнє брекету",
  regionScoreboardView: "Запис матчу",
  scoreboardViewLead:
    "Усі десятеро, ті самі колонки, що показує власний післяматчевий екран клієнта Dota.",
  scoreboardNoRecord: "Немає запису для цієї сторони.",
  scoreboardHeroColumnLabel: "Герой",
  scoreboardNetWorth: "Багатство",
  scoreboardLevel: "Рівень",
  scoreboardKills: "K",
  scoreboardDeaths: "D",
  scoreboardAssists: "A",
  scoreboardGpm: "GPM",
  scoreboardXpm: "XPM",
  scoreboardLastHits: "LH",
  scoreboardDenies: "DN",
  scoreboardHeroDamage: "Шкода героям",
  scoreboardNetWorthRank: "Місце за багатством",
  scoreboardObserverWardsPlaced: "Постав. спостереж. вардів",
  scoreboardSentryWardsPlaced: "Постав. сентрі вардів",
  scoreboardWardsDewarded: "Знищено вардів",
  scoreboardSupportGoldSpent: "Витрачено на саппорт",
  scoreboardCouriersKilled: "Вбито кур'єрів",
  scoreboardCampsStacked: "Застаковано таборів",
  scoreboardRampages: "Рампейджі",
  scoreboardTripleKills: "Потрійні вбивства",
  scoreboardAegisSnatched: "Забрано Aegis",
  scoreboardRapiersPurchased: "Куплено Рапір",
  scoreboardHealingGiven: "Дано хілу",
  scoreboardControlDuration: "Тривалість контролю",
  scoreboardSummaryLinkLabel: (hero, value, viewLabel) =>
    `${hero} — ${value}, відкрити «${viewLabel}»`,
  scoreboardCoveragePairLine: (pair) =>
    `Запис матчу: ${pair.banked.toLocaleString()} з ${pair.population.toLocaleString()} гравців мають банковані метадані`,
  valveScoresHeading: "Власні оцінки Valve",
  valveScoresNote:
    "Оцінки фарму, файтів, пушу та саппорту так, як їх рахує власний клієнт Valve — формула не задокументована, показано тут тому, що це показує клієнт Dota, а не як наше судження.",
  valveFarmScoreLabel: "Оцінка фарму",
  valveFightScoreLabel: "Оцінка файтів",
  valvePushScoreLabel: "Оцінка пушу",
  valveSupportScoreLabel: "Оцінка саппорту",
  economyViewLead:
    "Економіка щохвилини для всіх десятьох гравців — чиста вартість це власний банкований ряд клієнта, рівень виведено з банкованих часів підвищення рівня.",
  economyNetWorthLabel: "Чиста вартість",
  economyLevelLabel: "Рівень",
  economyCurveSummaryLabel: (curveLabel) => `${curveLabel} — фінальні значення`,
  scoreboardViewTabsLabel: "Розділи запису матчу",
  scoreboardTabLabel: "Рахунок",
  economyTabLabel: "Економіка",
  economyMarkersLabel: "Смерті та покупки",
  economyDeathMarkerLine: (hero, minute, clock, goldLost) =>
    goldLost === undefined
      ? `Хвилина ${minute} — ${hero} загинув о ${clock}`
      : `Хвилина ${minute} — ${hero} загинув о ${clock}, втрачено золота: ${goldLost.toLocaleString()}`,
  economyPurchaseMarkerLine: (hero, item, minute, clock) =>
    `Хвилина ${minute} — ${hero} придбав ${item} о ${clock}`,
  itemisationTabLabel: "Предмети",
  itemisationViewLead:
    "Покупки всіх десятьох на одній спільній осі часу — обери секунду і прочитай усі рядки, щоб побачити, що мав кожен у цей момент.",
  itemisationAxisLabel: "Таймлайн предметів",
  itemisationPurchaseLabel: (itemName, clock) => `${itemName} о ${clock}`,
  itemisationSkillBuildHeading: "Білд навичок",
  itemisationLevelUpLine: (hero, level, clock, abilityId) =>
    abilityId === undefined
      ? `${hero} — рівень ${level} о ${clock}`
      : `${hero} — рівень ${level} о ${clock} (навичка ${abilityId})`,
  regionDamageView: "Подробиці про шкоду",
  damageViewLead:
    "Хто скільки завдав за всю гру. Ті самі числа на окремому моменті живуть у хронології — там вони відповідають на інше питання.",
  damageTypeHeading: "Тип шкоди",
  damageTypeUnnamed: "<не названо>",
  momentSourcesHeading: "Джерела на цьому моменті",
  momentSourcesNote:
    "Потік шкоди забанковано за матч, а не за момент, тому ці рядки тримають місце й не несуть цифр.",
  sourceFromHand: "з руки",
  sourceAbility: "скіл <назва>",
  sourceUnit: "юніт <назва>",
  placeholderDamage: "<шкода>",
  thinReportLabel: "Чому висновків так мало",
  thinReportNote:
    "Це повний звіт для тих джерел, які має цей матч, а не обірваний. Товщина купується джерелами — реплеєм, захопленим playback — і ніколи наповнювачем.",
  noRankNoteLabel: "Порівнянь за брекетом немає",
  noRankNote:
    "На акаунті немає рангу, тому середні по брекету цей звіт не показує — ні як число, ні як «~». Усе нижче виміряно в межах цього матчу. Порівняльна половина ввімкнеться сама після калібрування.",
  subscriptionLead:
    "Підписки ще немає — усе, що працює сьогодні, працює безкоштовно. Що вже є — це покриття захопленням: для скількох твоїх останніх ігор ми встигли забанкувати глибокі дані реплею.",
  tagline: "Чесний пост-матч коучинг для Dota 2.",
  errorFallback: "Щось пішло не так — чи запущений API?",
  loadingMatches: "Завантажую матчі…",
  pickMatch: "Вибери ранкед-матч",
  storyLabel: "Як тобі ця гра? (не обов'язково)",
  storyPlaceholder:
    "Своїми словами — чому гра пішла чи не пішла? Звіт відповість цифрами.",
  storyBlockHeading: "Твоя версія гри",
  storyNotAttached:
    "У цього матчу вже є збережений звіт, тож твоя нотатка до нього не потрапила.",
  storyRegenerate: "Згенерувати заново з нотаткою",
  analyzingMatch: "Аналізую матч…",
  progressHeading: "Прогрес",
  progressLoading: "Дивлюсь на твої останні ігри…",
  analyzeStretch: "Порівняти найкращий і найгірший відрізки",
  refreshHistory: "Оновити історію і перерахувати",
  periodLoading:
    "Аналізую твою ранкед-історію… (перший запуск завантажує її і може тривати довше)",
  emptyMatches: "Для цього акаунта поки не знайдено розпарсених ранкед-матчів.",
  winBadge: "Перемога",
  lossBadge: "Поразка",
  heroLabel: heroName,
  steamIdLabel:
    "Steam ID, Steam64 ID або посилання на профіль (Steam/Dotabuff/STRATZ)",
  steamIdPlaceholder: "напр. 86745912 або steamcommunity.com/profiles/7656…",
  loadMatches: "Завантажити матчі",
  exposeHint: "У профілі Dota 2 має бути ввімкнено «Expose Public Match Data».",
  severityLabels: {
    strength: "вдалося",
    major: "головний фікс",
    minor: "варто глянути",
  },
  whyHappened: "Чому це сталось",
  whatToChange: "Що змінити",
  nextGameFocus: "Фокус на наступну гру",
  regionVerdict: "Вердикт",
  regionFindings: "Розбір · за важливістю",
  noMechanismNote: "Спостереження — механізму немає, тож припису теж немає.",
  statCsAtTen: "CS @10",
  statDeaths: "Смерті",
  regionEpisodes: "Епізоди матчу",
  episodesHeading: "Епізоди",
  episodePattern: "патерн",
  episodeEnemiesNear: (n) => `ворогів поруч: ${n}`,
  episodeAlliesNear: (n) => `союзників поруч: ${n}`,
  episodeControlSeconds: (s) => `${s} с під контролем`,
  episodeSeen: "тебе бачили до бурсту",
  episodeUnseen: "спіймали з туману",
  episodeGoldLost: (g) => `−${g} золота`,
  episodeDowntime: (s) => `${s} с поза грою`,
  episodeUnfarmed: (g) => `~${g} недофарму`,
  bracketAverage: "(середнє твого брекету)",
  noRankOnRecord: "без рангу",
  matchHeader: (matchId, role, bracket) =>
    `Матч ${matchId} · ${role} · ${bracket}`,
  bestStretch: "Найкращий відрізок",
  worstStretch: "Найгірший відрізок",
  periodHeading: (historyGames) =>
    `Найкращий проти найгіршого відрізка · останні ${historyGames} ранкед-ігор`,
  gamesShort: (n) => `${n} ${ukGames(n)}`,
  lobbyAvg: "(середнє лобі)",
  bestLabel: (sample) => `найкращий (${sample} ${ukGames(sample)}):`,
  worstLabel: (sample) => `найгірший (${sample} ${ukGames(sample)}):`,
  developmentFocus: "Фокус розвитку",
  dataCoverage: "Покриття даних",
  noiseGateLine: (realGapPp, p95Pp, shuffles) =>
    `Розрив між відрізками ${realGapPp} пп проти p95 твого власного шуму ${p95Pp} пп на ${shuffles} перемішуваннях — показуємо лише коли розрив більший за шум.`,
  noFocusYet:
    "Ще немає фокуса, який можна відстежувати — згенеруй перший звіт по матчу.",
  dynamics: "Динаміка",
  deathPatterns: "Патерни смертей",
  storedGamesNote: (n) =>
    `${n} збережених ранкед-ігор. Це кореляції, не причини.`,
  lastFocus: "Минулий фокус",
  verdictLabels: {
    holding: "тримаєш",
    "not-holding": "поки ні",
    "insufficient-data": "замало ігор",
  },
  feedbackHeading: "Зворотній зв'язок",
  feedbackPlaceholder:
    "Що спрацювало, що заплутало, чого бракує — кількох речень цілком досить.",
  feedbackSend: "Надіслати",
  feedbackSending: "Надсилаю…",
  feedbackThanks: "Дякую! Кожен відгук впливає на те, що буде далі.",
  feedbackError: "Не вдалося надіслати — текст збережено, спробуй ще раз.",
  regionMatchPicker: "Вибір матчу",
  regionProgress: "Прогрес",
  regionPeriodControls: "Керування аналізом періоду",
  regionPeriodReport: "Аналіз періоду",
  regionCoachReport: "Звіт коуча",
  listRecentMatches: "Останні рейтингові матчі",
  localeSwitch: "Мова",
  themeSwitch: "Тема",
  themeDark: "темна",
  themeLight: "світла",
  steamIdInvalid:
    "Це не схоже на Steam ID. Встав Steam32 чи Steam64 id або посилання на профіль.",
  emptyInsights: "У цьому матчі не знайшлося нічого, що варто записати.",
  emptyFindings:
    "Жодна звичка не відрізнила два відрізки — числа надто близькі, щоб робити висновок.",
  emptyDeltas: "Поки замало збережених ігор, щоб показати динаміку.",
  privacyHeading: "Твої дані",
  privacyStored:
    "Зберігаємо твій Steam32 ID, ранкед-історію, згенеровані звіти та відгуки, які ти надсилаєш. Ні пошти, ні пароля, ні IP. Мовна модель працює локально.",
  privacyDeletion:
    "Щоб видалити — увійди через Steam і зроби це сам, або напиши засновнику зі своїм Steam32 ID. Кешовані матчі лишаються: це публічні ігри, у яких крім тебе ще дев’ятеро людей, і вони не просили себе видаляти.",
  privacyContact: "oleksii.bidiak@gmail.com",
  accountHeading: "Твій акаунт",
  signInWithSteam: "Увійти через Steam",
  signInWhy:
    "Вхід через Steam підтверджує, що акаунт твій. Введений вручну id цього не доводить — тому видалення даних потребує входу.",
  signInToDelete:
    "Щоб видалити свої дані, спершу увійди через Steam: id акаунта може подивитись будь-хто, і він не є доказом.",
  signedInAs: (steamAccountId) => `Вхід через Steam як ${steamAccountId}.`,
  signOut: "Вийти",
  deleteMyData: "Видалити мої дані",
  downloadMyData: "Завантажити мої дані",
  reverifyToDelete: "Щоб видалити дані, увійди через Steam ще раз",
  deleteConfirm:
    "Це зітре твої звіти, історію матчів, відгуки і сесії. Скасувати неможливо. Кешовані матчі лишаться — це публічні ігри, у яких крім тебе ще дев'ятеро людей.",
  deleteYes: "Так, видалити все",
  deleteNo: "Скасувати",
  accountErased: "Твої дані видалено. Нічого, що вказує на тебе, не лишилось.",
  learnNav: "Знання гри",
  focusSignedOut:
    "Увійди через Steam, щоб обрати фокус — ціль треба міряти по твоїх власних іграх.",
  focusChosenLabel: "Твій поточний фокус",
  focusChoosing: "Зберігаю…",
  focusTitle: "Твій фокус",
  focusLead:
    "Обери одну ціль, над якою працюватимеш. Кожна ціль — це число, якого ти вже досягаєш у частині останніх ігор.",
  focusChooseAction: "Зробити моїм фокусом",
  focusNoRole:
    "Позицію не вдалося визначити з останніх ігор, тому цілі не пропонуються — ціль без ролі радила б саппорту фармові показники.",
  regionFocusCatalog: "Каталог фокусів",
  focusGroupLabel: (groupId) =>
    groupId === "general"
      ? "Загальні цілі"
      : {
          pos1: "Позиція 1 · керрі",
          pos2: "Позиція 2 · мід",
          pos3: "Позиція 3 · офлейн",
          pos4: "Позиція 4 · саппорт",
          pos5: "Позиція 5 · фул-саппорт",
        }[groupId],
  focusYourPosition: "твоя позиція",
  regionMetricsTable: "Таблиця метрик",
  metricsHeading: "Твої метрики, матч за матчем",
  metricsLead:
    "Збережені ігри, з яких рахуються вердикти прогресу. Порожня клітинка означає, що дані туди не сягають — ніколи не нуль.",
  metricsEmpty: "Збережених ранкед-ігор ще немає — згенеруй перший звіт.",
  metricsAggregateRowLabel: "Медіана видимого",
  metricsPeriodLabel: "Період",
  metricsPeriodAll: "вся історія",
  metricsPeriodLast: (n) => `останні ${n}`,
  metricsPositionLabel: "Позиція",
  metricsPositionAll: "всі",
  metricsColDate: "Дата",
  metricsColHero: "Герой",
  metricsColRole: "Поз",
  metricsColResult: "Результат",
  metricsColFocus: "Фокус",
  metricsResultWin: "перемога",
  metricsResultLoss: "поразка",
  reconstructionShow: "Відтворити епізод",
  reconstructionHide: "Згорнути відтворення",
  reconstructionUnavailable:
    "Відтворення для цього матчу немає — позиції не забанковані.",
  reconstructionMapLabel: (clock) => `Мапа епізоду, ${clock}`,
  reconstructionPlay: "Відтворити",
  reconstructionPause: "Пауза",
  reconstructionScrubberLabel: "Час епізоду",
  reconstructionMissing: (names) => `Позицій немає: ${names}`,
  reconstructionDotSelf: (hero) => `${hero} (ти)`,
  reconstructionDotAlly: (hero) => `${hero} (союзник)`,
  reconstructionDotEnemy: (hero) => `${hero} (ворог)`,
  learnHeading: "Знання гри",
  learnIntro:
    "Правила гри, а не розбір твоїх матчів. Акаунт не потрібен — прогрес лишається в цьому браузері.",
  learnCardsHeading: "Спершу прочитай",
  learnQuizHeading: "Перевір себе",
  learnTopicProgress: (answered, total) =>
    `${answered} з ${total} ${ukPlural(total, "питання", "питань", "питань")}`,
  learnTopicComplete: "Тему пройдено",
  learnAnswerCorrect: "Правильно",
  learnAnswerIncorrect: "Не так",
  learnExplanation: "Чому",
  regionCurriculum: "Знання гри",
  damageHeading: "Шкода: усі десятеро",
  damageNoStream:
    "Для цього матчу потік шкоди не забанковано. Парсер почав його писати 11.08.2026 і назад не заповнює, тож старіші матчі його не несуть — це «ніхто не дивився», а не «ніхто не завдав шкоди».",
  damageHeroColumnLabel: "Герой",
  damageCoveragePairLine: (pair) =>
    `Потік шкоди: ${pair.banked.toLocaleString()} з ${pair.population.toLocaleString()} подій забанковано`,
  damageTotalToHeroes: "По героях, разом",
  damageDealtToHeroes: "Власноруч",
  damageFromOwnedUnits: "Від його юнітів",
  damageTakenFromHeroes: "Від героїв",
  damageToBuildings: "По будівлях",
  damageToOther: "По кріпах та іншому",
  damageSelfInflicted: "По собі",
  damageToIllusions: "По ілюзіях",
  damageUnattributedHeading: "Шкода, яку ми не можемо приписати герою",
  damageUnattributedNote:
    "Ілюзії та варди вже зараховані власнику (SPEC-0058) — цей рядок більше не тримає все, що вендор лишає без імені. Що залишилось — здебільшого юніт, чиє володіння змінювалось усередині матчу швидше, ніж встигає простежити наше поточне зіставлення, найчастіше — домінований нейтрал: замість вгадувати, кому він належав у той момент, ми лишаємо рядок без імені, а не приписуємо не тому герою.",
  damageSourcesLabel: "Найбільші джерела",
  damagePlainAttack: "Автоатака",
  // «Лікування», not «Хіл» (founder, 2026-09-11) — he wrote it that way twice
  // in one ruling and the canvas draws it that way. Two names for one view is
  // the drift a nav label and a section heading are most prone to.
  viewHealing: "Лікування",
  regionHealingView: "Подробиці про лікування",
  healingViewLead:
    "Хто кого лікував за всю гру — надано і отримано, реген і лайфстіл окремо від загальної суми.",
  healingHeading: "Лікування: усі десятеро",
  healingNoStream: "Для цього матчу потік лікування не забанковано.",
  healingHeroColumnLabel: "Герой",
  healingReceivedColumnLabel: "Отримано",
  healingGivenColumnLabel: "Надано",
  healingRegenColumnLabel: "З регену",
  healingLifestealColumnLabel: "З лайфстілу",
  healingUnattributedHeading: "Лікування, яке ми не можемо приписати герою",
  healingUnattributedNote:
    "Лікування, чия ціль не називає героя — саммон, будівля — тут приписано нікому, а не вгадано найближчому.",
  viewEffects: "Ефекти",
  regionEffectsView: "Подробиці про ефекти",
  effectsViewLead:
    "Кожен ефект, який один герой наклав на іншого, для обох команд — хто, на кого, скільки секунд і скільки разів.",
  effectsHeading: "Ефекти: тривалості контролю, заявлено проти фактичного",
  effectsNoStream: "Для цього матчу потік модифікаторів не забанковано.",
  effectsEmpty: "У цьому матчі тривалостей контролю немає.",
  effectsSourceHeroColumnLabel: "Наклав",
  effectsBearerHeroColumnLabel: "На кого",
  effectsKindColumnLabel: "Тип",
  effectsKindStun: "Стан",
  effectsKindRoot: "Рут",
  effectsKindSilence: "Сайленс",
  effectsKindMotion: "Контроль руху",
  effectsDeclaredColumnLabel: "Заявлено",
  effectsActualColumnLabel: "Фактично",
  effectsPurgedColumnLabel: "Знято",
  effectsSecondsValue: (seconds) => `${oneDecimal(seconds)} с`,
  effectsUnverifiedHeading: "Суддя тривалості контролю",
  effectsUnverifiedNote:
    "НЕ ВЕРИФІКОВАНО — судді для тривалостей контролю з цього потоку ще немає. Найближчий кандидат (зв'язки net_worth_rank / camps_stacked / stun_duration проти шару ігрових подій) провалив власну планку згоди ≥90%: stun_duration показав 4/140 (2.9%) на корпусі з 15 реплеїв (01.5-07, виміряно 2026-09-02). Кожна тривалість вище лишається неверифікованою, доки суддя не подолає цю планку.",
  abilityMatrixHeading: "Ефекти: матриця здібність × герой",
  abilityMatrixNoStream: "Для цього матчу потік модифікаторів не забанковано.",
  abilityMatrixAbilityColumnLabel: "Здібність",
  abilityMatrixTotalColumnLabel: "Усього",
  abilityMatrixSecondsColumn: "Секунд",
  abilityMatrixCountColumn: "Разів",
  abilityMatrixBreakdownTargetColumn: "Ціль",
  abilityMatrixShareColumn: "Частка",
  abilityMatrixPanelEnemies: "Наклав на ворогів",
  abilityMatrixPanelFriendly: "Наклав на себе і своїх",
  abilityMatrixPanelReceived: "На нього наклали",
  abilityMatrixSplitName: "Куди пішли його секунди",
  abilityMatrixSplitScopeColumn: "На кого",
  abilityMatrixSplitAppliedTotal: "Усього наклав",
  abilityMatrixSelfHeading: "На себе",
  abilityMatrixAllyHeading: "На союзників",
  abilityMatrixEnemyHeading: "На ворогів",
  abilityMatrixBearerSelfHeading: "На себе",
  abilityMatrixBearerAllyHeading: "Наклали союзники",
  abilityMatrixBearerEnemyHeading: "Наклали вороги",
  abilityMatrixHeroSelectLabel: "Обраний герой",
  abilityMatrixRadiantHeading: "Сяйво",
  abilityMatrixDireHeading: "Пітьма",
  abilityMatrixCasterLabel: (casterName) => `Джерело: ${casterName}`,
  // 07.1-06.7 — НОВЕ речення, свідомо не те, що видалила 07.1-06.4 (див.
  // власний коментар інтерфейсу — чому), і називає БЛОК, а не напрямок,
  // який два з трьох блоків ділять між собою.
  abilityMatrixLensEmpty: (heroName, panelHeading) =>
    `Немає записів для ${heroName} у цьому блоці (${panelHeading}).`,
  abilityMatrixNoRoster: "Для цього матчу склад гравців не повернуто.",
  abilityMatrixFriendlyKey: (selfHeading, allyHeading) =>
    `${selfHeading} / ${allyHeading}`,
  abilityMatrixDurationCaption: "тривалість, секунди",
  abilityMatrixCountCaption: "скільки разів",
  // A decimal always takes the genitive singular in Ukrainian — «41,0
  // секунди», never «41,0 секунд» — and abilityMatrixDurationValue below
  // always prints one decimal place, so this needs no plural table at all.
  abilityMatrixDurationUnit: () => "секунди",
  abilityMatrixCountUnit: (count) => ukPlural(count, "раз", "рази", "разів"),
  abilityMatrixRawKeyTitle: (key) => `Ключ датафіда: ${key}`,
  abilityMatrixModeLabel: "Показати",
  abilityMatrixModeDuration: "Тривалість",
  abilityMatrixModeCount: "Кількість",
  // 07.1-06.6 — див. коментар у блоці en: клітинка друкує лише число,
  // одиниця живе в accessible name і один раз над таблицею.
  abilityMatrixCountValue: (count) => String(count),
  // 07.1-06.3 Task 3 — see the en block's own comment above this field.
  abilityMatrixDurationValue: (seconds) => seconds.toFixed(1),
  abilityMatrixExpandLabel: (abilityName, casterName) =>
    `Розгорнути ${abilityName}, джерело ${casterName}`,
  // 07.1-06.5 Task 3 — називає РЯДОК (здібність + джерело), більше не панель.
  abilityMatrixBreakdownLabel: (abilityName, casterName) =>
    `Розподіл: ${abilityName}, джерело ${casterName}`,
  abilityMatrixSharePercentValue: (share) => `${(share * 100).toFixed(1)}%`,
  abilityMatrixUnnamedCoverageLine: (pair, wholeMatch) =>
    `Аури карти — вежі, фонтан, дорога — не здібності героїв: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів без назви здібності${wholeMatch === false ? " (у вікні)" : ""}. Склад: pnpm effect-matrix:coverage.`,
  abilityMatrixIllusionCoverageLine: (pair, wholeMatch) =>
    `Носій — ілюзія, а не герой: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів${wholeMatch === false ? " (у вікні)" : ""}.`,
  abilityMatrixNoSourceCoverageLine: (pair, wholeMatch) =>
    `Нейтрали, Рошан і Тормент — не герої: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів без героя-джерела в цьому матчі${wholeMatch === false ? " (у вікні)" : ""}. Юніт під контролем гравця тут був би справжньою прогалиною — у цьому матчі таких немає. Склад: pnpm effect-matrix:coverage.`,
  damageMatrixHeading: "Шкода: хто кому і чим",
  damageMatrixNoStream: "Для цього матчу потік шкоди не забанковано.",
  damageMatrixPanelEnemies: "Завдав ворогам",
  damageMatrixPanelFriendly: "Завдав собі і своїм",
  damageMatrixPanelReceived: "Йому завдали",
  damageMatrixBearerSelfHeading: "Сам собі",
  damageMatrixBearerAllyHeading: "Завдали союзники",
  damageMatrixBearerEnemyHeading: "Завдали вороги",
  damageMatrixMagnitudeColumn: "Шкоди",
  damageMatrixCountColumn: "Влучань",
  damageMatrixMagnitudeCaption: "шкода",
  damageMatrixCountCaption: "скільки влучань",
  damageMatrixMagnitudeUnit: () => "шкоди",
  damageMatrixCountUnit: (count) =>
    ukPlural(count, "влучання", "влучання", "влучань"),
  damageMatrixMagnitudeValue: (value) => Math.round(value).toLocaleString(),
  damageMatrixModeMagnitude: "Шкода",
  damageMatrixModeCount: "Влучання",
  damageMatrixNoSourceCoverageLine: (pair, wholeMatch) =>
    `Крипи, вежі й нейтрали — Valve не записує їх нікому: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів без героя-джерела${wholeMatch === false ? " (у вікні)" : ""}. Ця сама шкода — у рядку «без атрибуції» в таблиці нижче.`,
  damageMatrixNoTargetCoverageLine: (pair, wholeMatch) =>
    `Ціль — не герой: крипи, будівлі, варди: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів${wholeMatch === false ? " (у вікні)" : ""}. У сітці герой × герой для них немає стовпця; таблиця по героях нижче їх рахує.`,
  damageMatrixIllusionCoverageLine: (pair, wholeMatch) =>
    `Ціль — ілюзія, а не герой, якого вона копіює: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів${wholeMatch === false ? " (у вікні)" : ""}.`,
  damageMatrixPolarityRefusal:
    "Не стверджується: чи число було добрим. Колір каже ХТО відносно обраного героя — шкода ворогові не фарбується як перемога, а шкода союзнику не фарбується як помилка.",
  healMatrixHeading: "Лікування: хто кого і чим",
  healMatrixNoStream: "Для цього матчу потік лікування не забанковано.",
  healMatrixPanelFriendly: "Лікував себе і своїх",
  healMatrixPanelReceived: "Його лікували",
  healMatrixBearerSelfHeading: "Сам себе",
  healMatrixBearerAllyHeading: "Лікували союзники",
  healMatrixBearerEnemyHeading: "Лікували вороги",
  healMatrixMagnitudeColumn: "Лікування",
  healMatrixCountColumn: "Тіків",
  healMatrixMagnitudeCaption: "лікування",
  healMatrixCountCaption: "скільки тіків",
  healMatrixMagnitudeUnit: () => "лікування",
  healMatrixCountUnit: (count) => ukPlural(count, "тік", "тіки", "тіків"),
  healMatrixMagnitudeValue: (value) => Math.round(value).toLocaleString(),
  healMatrixModeMagnitude: "Лікування",
  healMatrixModeCount: "Тіки",
  healMatrixRegen: "Відновлення",
  healMatrixNoEnemyNote:
    "Панелі «лікував ворогів» немає: лікувати ворожого героя в Dota нічим. Виміряно 2026-09-11 — 0 із ~24 000 записів лікування на п'яти матчах.",
  healMatrixNoSourceCoverageLine: (pair, wholeMatch) =>
    `Фонтан, святилище, захист від бекдору — провід не називає, хто лікував: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів${wholeMatch === false ? " (у вікні)" : ""}. На цьому потоці це норма, на відміну від шкоди.`,
  healMatrixNoTargetCoverageLine: (pair, wholeMatch) =>
    `Вилікуваний — не герой: саммон, будівля: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів${wholeMatch === false ? " (у вікні)" : ""}.`,
  healMatrixIllusionCoverageLine: (pair, wholeMatch) =>
    `Ілюзія з того чи іншого боку: ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів${wholeMatch === false ? " (у вікні)" : ""}. Ілюзія несе id героя, якого копіює, тож зарахувати будь-який бік означало б повідомити про лікування, яке до нього не дійшло.`,
  healMatrixPolarityRefusal:
    "Не стверджується: чи число було добрим. Колір каже ХТО відносно обраного героя.",
  abilityMatrixPolarityRefusal: (pair, wholeMatch) =>
    `Не стверджується: чи ефект допоміг, чи зашкодив. Лише ${pair.banked.toLocaleString()} із ${pair.population.toLocaleString()} записів мають однозначний тип-прапор напрямку${wholeMatch === false ? " (у вікні)" : ""} — приналежність до команди є сильною евристикою, але не суддею. Таблиця по кожній здібності відкладена; див. docs/BACKLOG.md.`,
  matchWindowGroupLabel: "Часове вікно",
  matchWindowFromLabel: "Початок вікна",
  matchWindowToLabel: "Кінець вікна",
  coverageLine: (captured, inWindow, pct, windowDays) =>
    `Глибокі дані реплею збережені для ${captured} з ${inWindow} твоїх ${ukGames(inWindow)} за останні ${windowDays} днів (${pct}%).`,
  coverageNoData: (windowDays) =>
    `За останні ${windowDays} днів немає зіграних ігор — захоплювати нічого.`,
  coverageNotEntitled:
    "Глибокі дані реплею захоплюються лише за підпискою — зараз ми їх для твоїх ігор не зберігаємо.",
  roomScreenName: "Кімната матчу",
  roomNotFound:
    "Кімнати тут немає — посилання недійсне, або творець закрив кімнату.",
  regionRoomTeam: "Командний шар",
  roomResult: (didRadiantWin) =>
    didRadiantWin ? "Перемога Radiant" : "Перемога Dire",
  roomScoreLine: (radiantKills, direKills) =>
    `Рахунок за вбивствами ${radiantKills} : ${direKills}`,
  roomDurationLine: (clock) => `Тривалість ${clock}`,
  roomNetworthHeading: "Гойдалка мережевої вартості",
  roomNetworthFinal: (side, value) => `Фінальна перевага: ${side} +${value}`,
  roomNetworthPeak: (side, value, minute) =>
    `Пік: ${side} +${value} на ${minute}-й хвилині`,
  roomChronologyHeading: "Смерті героїв, усі десятеро",
  roomKilledBy: (killer) => `від ${killer}`,
  roomFightDeaths: (first, second) => `${first}×${second} смертей`,
  roomFightSwingViewer: (signed) => `свінг ≈${signed}`,
  roomFightSwingNeutral: (side, value) => `свінг ≈+${value} (${side})`,
  roomDeathsPartial:
    "Частини смертей у цьому списку немає — дані матчу їх не несуть.",
  roomDeathsNone:
    "Дані матчу не несуть посмертних подій, тож хронологію зібрати нема з чого.",
  regionRoomReports: "Розбори гравців",
  roomReportsHeading: "Розбори гравців",
  roomReportsTabsLabel: "Приєднані розбори",
  roomNoAttached: "Жоден гравець ще не відкрив кімнаті свій особистий розбір.",
  roomAttachMine: "Приєднати мій розбір",
  roomDetachMine: "Закрити мій розбір",
  regionRoomControls: "Кімната матчу",
  roomOpen: "Відкрити кімнату",
  roomLinkReady:
    "Кімнату відкрито — надішли це посилання своїй паті. Його достатньо: вхід у Steam для перегляду не потрібен.",
  roomOpenLink: "Перейти в кімнату",
  matchesKicker: "Акаунт",
  matchesHeadline: "Матчі, які застосунок бачить",
  matchesWindowNote:
    "Список приходить із вікна Steam-історії. Якщо матчу тут немає — застосунок його не приховав: його не віддає вікно.",
  matchesStoredWindowNote:
    "Джерело матчів зараз недоступне — показую збережене вікно.",
  matchesInWindowLabel: "Матчів у вікні",
  matchesContextLine: (steamAccountId, count) =>
    `STEAM ${steamAccountId} · ${count} У ВІКНІ`,
  matchesSignedOutHeadline: "Спершу — вхід через Steam",
  matchesSignedOutNote:
    "Це головний стан, а не помилка: матчі належать акаунту, і Steam — єдиний чесний спосіб його підтвердити.",
  focusHeroKicker: "Фокус",
  focusHeroLabel: "Активний фокус",
  youChip: "ти",
  metricsGoalMet: "виконано",
  metricsGoalMissed: "ні",
  progressContextLine: (metricId, comparator, target) =>
    `ФОКУС: ${metricId.toUpperCase()} ${comparator}${target}`,
};

export const ui: Record<Locale, UiStrings> = { en, uk };

const STORAGE_KEY = "dotacoach.locale";
/** The product default (SPEC-0007): first users read Ukrainian. */
const DEFAULT_LOCALE: Locale = "uk";

function readStoredLocale(): Locale {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "en" || raw === "uk" ? raw : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: DEFAULT_LOCALE,
  setLocale: () => undefined,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(readStoredLocale);
  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Private-mode storage failures just cost persistence, not the toggle.
    }
  }, []);
  // index.html ships `lang="en"` and the product default is Ukrainian, so
  // without this a screen reader reads every Ukrainian sentence with English
  // pronunciation rules, and translation tools offer to translate the page
  // into the language it is already in.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

/** The dictionary for the active locale. */
export function useUiStrings(): UiStrings {
  return ui[useContext(LocaleContext).locale];
}
