package parse

import "github.com/dotabuff/manta/dota"

// Phase 1.5, 01.5-02, D-01/D-04. `OnCDOTAMatchMetadataFile` is the Dota
// client's own post-match scoreboard — one message per replay, carrying a
// `metadata.teams[]` array of two teams, each with a `players[]` array of
// five. `messagecensus.go` proves the callback fires and samples ONE
// representative value per leaf path, but its own walker descends into only
// the FIRST element of a repeated field (`walkMessageFields`'s own doc
// comment) — so a census-observed `setOn: 1` on
// `metadata.teams.players.stun_duration` describes player 0 of team 0 on ONE
// replay, never all ten players, and never a population. This file is the
// first TYPED, PER-PLAYER decoder for this callback: it registers directly
// on the parser's callbacks (`c.OnCDOTAMatchMetadataFile`, the same manta
// method the generated census-forwarder in messages_gen.go already calls),
// invoked here on its own — never through the generic message-callback
// registrar every other callback's census forwarding goes through — walks
// every team and every player, and emits one `MatchMetadataPlayer` row per
// player.
//
// **Every field below is a POINTER**, with three deliberate exceptions
// (`MatchID`, `TeamNumber`, `PlayerSlot` — the row's join keys, read
// straight off the message with no ambiguity about their necessity: a row
// nobody can join to anything else is not worth emitting). The pointer
// choice for everything else follows `combatlogfloor.go`'s own measured
// rule (set on EVERY entry ⇒ plain; set on a SUBSET ⇒ pointer) — except
// this decoder has no population to apply that rule to yet. `setOn`/
// `entries` pairs do not exist for this callback until 01.5-05's wider pass
// runs against real matches; until then, a pointer is the honest state:
// an explicit wire zero must stay distinguishable from "the wire said
// nothing at all".
//
// **`_x16` fields are banked exactly as the wire sends them.** The suffix
// is a scaling CLAIM read off a name, never a fact — its rung-1 tie is
// recorded UNBUILDABLE in `docs/REPLAY-FIELD-BARS.md` § "The message-layer
// bar", and `.claude/rules/analysis-quality.md` § "Relative beats absolute"
// names this exact trap class. Scaling by sixteen is never applied in this
// file; 01.5-07 is where an agreement number, if any, gets computed.
//
// **The name-collision clause (mandatory, `docs/REPLAY-FIELD-BARS.md`
// § "The message-layer bar").** Four leaf names collide with a combat-log
// field's bare name, and NONE of them is observed under
// `OnCMsgDOTACombatLogEntry` — a scoreboard's whole-match per-player total
// may never inherit a combat-log field's per-event meaning, and the two are
// measured SEPARATELY wherever a measurement exists at all:
//
//   - `stun_duration` (`MatchMetadataPlayer.StunDuration`, this file) — the
//     NAMED case: a per-player, whole-match total, distinct from the
//     combat log's per-event `PlayerStatsEvent.StunDuration`. 01.5-07
//     measures their agreement; nothing here assumes it.
//   - `value` (`MatchMetadataAutoStyleCriterion.Value`, this file) — a
//     per-player, per-criterion reading, distinct from the combat log's own
//     per-event `value` carried by every combat-log entry type (see
//     `combatlogfloor.go`'s package header on that field).
//   - `last_hits` (`MatchMetadataInventorySnapshot.LastHits`, this file) —
//     a whole-match reading at one inventory snapshot's own `game_time`,
//     distinct from the combat log's per-event last-hit increments.
//   - `type` (`metadata.mvp_data.mvps.accolades.type`) — OUT OF SCOPE for
//     this file. `mvp_data` is not part of `metadata.teams.players[*]`
//     (D-01 scopes this plan to the per-player scoreboard only) and is not
//     decoded here. Named for completeness, on the same terms as the three
//     above: a future MVP/accolade decoder may never read this `type` as
//     the combat log's own per-event discriminator.
//
// **Interpret nothing.** Every field is read straight off the typed proto
// accessor and banked; no division, no unit conversion, no classification,
// no name matching. This repo has twice read a field as the thing its name
// suggested and been wrong (`value` on a death entry; `is_target_hero` on a
// purchase) — meaning is assigned only by the measured ties 01.5-07 runs,
// never by this decoder.

// MatchMetadataKillEntry is one entry of a player's own `kills` list — how
// many times THIS player killed a given victim slot, across the whole
// match. Distinct from `metadata.teams.kills` (the team-wide kill feed,
// out of scope here — not part of `players[*]`).
type MatchMetadataKillEntry struct {
	/** victim_slot. */
	VictimSlot *uint32 `json:"victimSlot,omitempty"`
	/** count. */
	Count *uint32 `json:"count,omitempty"`
}

// MatchMetadataItemPurchase is one entry of a player's own `items` list —
// an item bought and when, as the scoreboard itself recorded it (distinct
// from the combat-log-derived `ItemPurchase` stream `items.go` already
// emits from `DOTA_COMBATLOG_PURCHASE_ITEM`).
type MatchMetadataItemPurchase struct {
	/** item_id. */
	ItemID *int32 `json:"itemId,omitempty"`
	/** purchase_time. */
	PurchaseTime *int32 `json:"purchaseTime,omitempty"`
}

// MatchMetadataInventorySnapshot is one entry of a player's own
// `inventory_snapshot` list — a full inventory + stat reading at one
// `game_time`. Only the NINE leaf fields the census actually observed are
// banked (`backpack_item_id`, `neutral_item_id`, `neutral_enhancement_id`
// are declared on the proto but never observed under this callback — see
// this file's own package header on reading accessors against the observed
// inventory, not the declared proto).
type MatchMetadataInventorySnapshot struct {
	/** item_id: the equipped item slots at this snapshot. */
	ItemID []int32 `json:"itemId,omitempty"`
	/** game_time: when this snapshot was taken. */
	GameTime *int32 `json:"gameTime,omitempty"`
	/** kills. */
	Kills *uint32 `json:"kills,omitempty"`
	/** deaths. */
	Deaths *uint32 `json:"deaths,omitempty"`
	/** assists. */
	Assists *uint32 `json:"assists,omitempty"`
	/** level. */
	Level *uint32 `json:"level,omitempty"`
	/**
	 * last_hits — THE NAMED COLLISION. A whole-match reading AS OF this
	 * snapshot's own game_time, a DIFFERENT quantity from the combat log's
	 * per-event last-hit increments. The two may never inherit each
	 * other's meaning; 01.5-07 measures agreement, never assumes it.
	 */
	LastHits *uint32 `json:"lastHits,omitempty"`
	/** denies. */
	Denies *uint32 `json:"denies,omitempty"`
	/** flags. */
	Flags *uint32 `json:"flags,omitempty"`
}

// MatchMetadataAutoStyleCriterion is one entry of a player's own
// `auto_style_criteria` list.
type MatchMetadataAutoStyleCriterion struct {
	/** name_token. */
	NameToken *uint32 `json:"nameToken,omitempty"`
	/**
	 * value — THE NAMED COLLISION. A per-player, per-criterion reading, a
	 * DIFFERENT quantity from the combat log's own per-event `value`
	 * carried by every combat-log entry type (see `combatlogfloor.go`'s
	 * package header on that field). The two may never inherit each
	 * other's meaning.
	 */
	Value *float32 `json:"value,omitempty"`
}

// MatchMetadataContractProgress is one entry of a player's own
// `contract_progress` list.
type MatchMetadataContractProgress struct {
	/** guild_id. */
	GuildID *uint32 `json:"guildId,omitempty"`
	/** event_id. */
	EventID *uint32 `json:"eventId,omitempty"`
	/** challenge_instance_id. */
	ChallengeInstanceID *uint32 `json:"challengeInstanceId,omitempty"`
	/** challenge_parameter. */
	ChallengeParameter *uint32 `json:"challengeParameter,omitempty"`
	/** contract_stars. */
	ContractStars *uint32 `json:"contractStars,omitempty"`
	/** contract_slot. */
	ContractSlot *uint32 `json:"contractSlot,omitempty"`
	/** completed. */
	Completed *bool `json:"completed,omitempty"`
}

// MatchMetadataEventData is one entry of a player's own `event_data` list.
// Only the ELEVEN scalar leaves plus the two repeated-message leaves the
// census actually observed are banked here — `event_data` declares 27
// fields on the proto (`wager_winnings`, `cavern_challenge_active`,
// `sub_challenges_with_progress`, etc.); the fifteen never observed under
// this callback are left undecoded, on the same "observed, not merely
// declared" discipline this file's package header states.
type MatchMetadataEventData struct {
	/** event_id. */
	EventID *uint32 `json:"eventId,omitempty"`
	/** event_points. */
	EventPoints *uint32 `json:"eventPoints,omitempty"`
	/** challenge_instance_id. */
	ChallengeInstanceID *uint32 `json:"challengeInstanceId,omitempty"`
	/** challenge_quest_id. */
	ChallengeQuestID *uint32 `json:"challengeQuestId,omitempty"`
	/** challenge_quest_challenge_id. */
	ChallengeQuestChallengeID *uint32 `json:"challengeQuestChallengeId,omitempty"`
	/** challenge_completed. */
	ChallengeCompleted *bool `json:"challengeCompleted,omitempty"`
	/** challenge_rank_completed. */
	ChallengeRankCompleted *uint32 `json:"challengeRankCompleted,omitempty"`
	/** challenge_rank_previously_completed. */
	ChallengeRankPreviouslyCompleted *uint32 `json:"challengeRankPreviouslyCompleted,omitempty"`
	/** event_owned. */
	EventOwned *bool `json:"eventOwned,omitempty"`
	/** periodic_point_adjustments. */
	PeriodicPointAdjustments *uint32 `json:"periodicPointAdjustments,omitempty"`
	/** active_season_id. */
	ActiveSeasonID *uint32 `json:"activeSeasonId,omitempty"`
	/**
	 * actions_granted — observed by the census as a repeated MESSAGE field
	 * (a container, `<repeated, N elements>`) but never walked past its own
	 * child fields: the census's nesting bound
	 * (`messageNestedDepth`, `messagecensus.go`) is reached exactly at this
	 * depth. Banked as an element COUNT rather than a fabricated sub-struct
	 * — this repo does not decode a shape the census never actually saw.
	 */
	ActionsGrantedCount int `json:"actionsGrantedCount"`
	/** periodic_resources — same census-depth limit as actions_granted above. */
	PeriodicResourcesCount int `json:"periodicResourcesCount"`
}

// MatchMetadataVictoryPrediction is one entry of a player's own
// `victory_prediction` list.
type MatchMetadataVictoryPrediction struct {
	/** item_id. */
	ItemID *uint64 `json:"itemId,omitempty"`
	/** item_def_index. */
	ItemDefIndex *uint32 `json:"itemDefIndex,omitempty"`
	/** starting_value. */
	StartingValue *uint32 `json:"startingValue,omitempty"`
	/** is_victory. */
	IsVictory *bool `json:"isVictory,omitempty"`
}

// MatchMetadataOverworldRewards is a player's own `overworld_rewards` —
// singular on the proto (`*CDOTAMatchMetadata_Team_Player_OverworldRewards`),
// unlike every other nested structure above, which are repeated lists.
type MatchMetadataOverworldRewards struct {
	/** overworld_id. */
	OverworldID *uint32 `json:"overworldId,omitempty"`
	/**
	 * tokens — observed by the census as a singular MESSAGE field
	 * (`<message CMsgOverworldTokenQuantity>`) but never walked past its own
	 * `token_counts` list, for the identical census-depth reason
	 * `MatchMetadataEventData.ActionsGrantedCount` states. Banked as an
	 * element count of `token_counts`, never a fabricated sub-struct.
	 */
	TokenCount int `json:"tokenCount"`
}

// MatchMetadataPlayer is one row of `OnCDOTAMatchMetadataFile`'s
// `metadata.teams.players[*]` — the Dota client's own post-match scoreboard,
// per player, per match. Ten rows per replay (two teams of five). See this
// file's own package header for the pointer discipline, the `_x16` caution,
// and the four-way name-collision clause.
type MatchMetadataPlayer struct {
	// --- Join keys — read straight, never pointers: a row nobody can join
	// to anything else is not worth emitting. ---

	/** match_id, from the message's own top level (CDOTAMatchMetadataFile), not the player. */
	MatchID uint64 `json:"matchId"`
	/**
	 * team_number, read off the PLAYER's own field (a `DOTA_GC_TEAM` enum),
	 * not derived from the team array's index — the census observed this
	 * leaf directly (`metadata.teams.players.team_number`) and it is both
	 * this row's join key AND the counters-family leaf the message-layer
	 * bar names.
	 */
	TeamNumber uint32 `json:"teamNumber"`
	/** player_slot. */
	PlayerSlot uint32 `json:"playerSlot"`

	// --- The per-player score family. ---

	/** farm_score. */
	FarmScore *float32 `json:"farmScore,omitempty"`
	/** fight_score. */
	FightScore *float32 `json:"fightScore,omitempty"`
	/** push_score. */
	PushScore *float32 `json:"pushScore,omitempty"`
	/** support_score. */
	SupportScore *float32 `json:"supportScore,omitempty"`

	// --- The per-player counters family. ---

	/** camps_stacked. */
	CampsStacked *uint32 `json:"campsStacked,omitempty"`
	/** wards_dewarded. */
	WardsDewarded *uint32 `json:"wardsDewarded,omitempty"`
	/** couriers_killed. */
	CouriersKilled *uint32 `json:"couriersKilled,omitempty"`
	/** rapiers_purchased. */
	RapiersPurchased *uint32 `json:"rapiersPurchased,omitempty"`
	/** aegis_snatched. */
	AegisSnatched *uint32 `json:"aegisSnatched,omitempty"`
	/** rampages. */
	Rampages *uint32 `json:"rampages,omitempty"`
	/** triple_kills. */
	TripleKills *uint32 `json:"tripleKills,omitempty"`
	/** observer_wards_placed. */
	ObserverWardsPlaced *uint32 `json:"observerWardsPlaced,omitempty"`
	/** sentry_wards_placed. */
	SentryWardsPlaced *uint32 `json:"sentryWardsPlaced,omitempty"`
	/** support_gold_spent. */
	SupportGoldSpent *uint32 `json:"supportGoldSpent,omitempty"`
	/** win_streak. */
	WinStreak *uint32 `json:"winStreak,omitempty"`
	/** best_win_streak. */
	BestWinStreak *uint32 `json:"bestWinStreak,omitempty"`
	/** lane_selection_flags. */
	LaneSelectionFlags *uint32 `json:"laneSelectionFlags,omitempty"`
	/** rank_mmr_boost_type, an EDOTAMMRBoostType enum, banked as its raw int32. */
	RankMmrBoostType *int32 `json:"rankMmrBoostType,omitempty"`
	/** hero_xp. */
	HeroXP *uint32 `json:"heroXp,omitempty"`
	/** featured_hero_sticker_index. */
	FeaturedHeroStickerIndex *uint32 `json:"featuredHeroStickerIndex,omitempty"`
	/** featured_hero_sticker_quality. */
	FeaturedHeroStickerQuality *uint32 `json:"featuredHeroStickerQuality,omitempty"`
	/** team_slot — distinct from the TeamNumber join key above. */
	TeamSlot *uint32 `json:"teamSlot,omitempty"`
	/** game_player_id. */
	GamePlayerID *int32 `json:"gamePlayerId,omitempty"`

	// --- The ranking family. `_x16` fields are banked EXACTLY as the wire
	// carries them — see this file's package header. ---

	/** net_worth_rank. */
	NetWorthRank *uint32 `json:"netWorthRank,omitempty"`
	/** avg_gpm_x16 — unscaled; see package header. */
	AvgGpmX16 *uint32 `json:"avgGpmX16,omitempty"`
	/** avg_xpm_x16 — unscaled; see package header. */
	AvgXpmX16 *uint32 `json:"avgXpmX16,omitempty"`
	/** avg_kills_x16 — unscaled; see package header. */
	AvgKillsX16 *uint32 `json:"avgKillsX16,omitempty"`
	/** avg_assists_x16 — unscaled; see package header. */
	AvgAssistsX16 *uint32 `json:"avgAssistsX16,omitempty"`
	/** avg_deaths_x16 — unscaled; see package header. */
	AvgDeathsX16 *uint32 `json:"avgDeathsX16,omitempty"`
	/** best_gpm_x16 — unscaled; see package header. */
	BestGpmX16 *uint32 `json:"bestGpmX16,omitempty"`
	/** best_xpm_x16 — unscaled; see package header. */
	BestXpmX16 *uint32 `json:"bestXpmX16,omitempty"`
	/** best_kills_x16 — unscaled; see package header. */
	BestKillsX16 *uint32 `json:"bestKillsX16,omitempty"`
	/** best_assists_x16 — unscaled; see package header. */
	BestAssistsX16 *uint32 `json:"bestAssistsX16,omitempty"`
	/** avg_stats_calibrated. */
	AvgStatsCalibrated *bool `json:"avgStatsCalibrated,omitempty"`

	/**
	 * stun_duration — THE NAMED COLLISION. A per-player, whole-match total,
	 * a DIFFERENT quantity from the combat log's per-event
	 * `PlayerStatsEvent.StunDuration`. The two may never inherit each
	 * other's meaning; 01.5-07 measures their agreement, never assumes it.
	 */
	StunDuration *float32 `json:"stunDuration,omitempty"`

	// --- The residual: repeated scalars, then the nested structures. ---

	/** ability_upgrades. */
	AbilityUpgrades []int32 `json:"abilityUpgrades,omitempty"`
	/** graph_hero_damage. */
	GraphHeroDamage []float32 `json:"graphHeroDamage,omitempty"`
	/** graph_net_worth. */
	GraphNetWorth []float32 `json:"graphNetWorth,omitempty"`
	/** guild_ids. */
	GuildIDs []uint32 `json:"guildIds,omitempty"`
	/** level_up_times. */
	LevelUpTimes []uint32 `json:"levelUpTimes,omitempty"`

	/** auto_style_criteria. Carries the named `value` collision. */
	AutoStyleCriteria []MatchMetadataAutoStyleCriterion `json:"autoStyleCriteria,omitempty"`
	/** contract_progress. */
	ContractProgress []MatchMetadataContractProgress `json:"contractProgress,omitempty"`
	/** event_data. */
	EventData []MatchMetadataEventData `json:"eventData,omitempty"`
	/** inventory_snapshot. Carries the named `last_hits` collision. */
	InventorySnapshot []MatchMetadataInventorySnapshot `json:"inventorySnapshot,omitempty"`
	/** items. */
	Items []MatchMetadataItemPurchase `json:"items,omitempty"`
	/** kills — this player's own kill breakdown, distinct from the team-wide kill feed (out of scope, not under players[*]). */
	Kills []MatchMetadataKillEntry `json:"kills,omitempty"`
	/** overworld_rewards — singular, not a list; see MatchMetadataOverworldRewards. */
	OverworldRewards *MatchMetadataOverworldRewards `json:"overworldRewards,omitempty"`
	/** victory_prediction. */
	VictoryPrediction []MatchMetadataVictoryPrediction `json:"victoryPrediction,omitempty"`
}

// matchMetadataCollector decodes ONE `OnCDOTAMatchMetadataFile` occurrence
// into typed `MatchMetadataPlayer` rows, one per player across both teams —
// the first per-player, per-match keyed reading of this callback (D-01,
// D-04). `emit` is called once per player, in team-then-player order; the
// first error returned by `emit` stops the walk and is returned.
type matchMetadataCollector struct {
	emit func(MatchMetadataPlayer) error
}

// onMatchMetadataFile is registered DIRECTLY on the parser's callbacks
// (`c.OnCDOTAMatchMetadataFile`) — never through the generic message-callback
// registrar the census's own forwarder goes through. manta appends handlers
// to a slice (`messagecensus.go`'s own comment on this exact point), so this
// registration safely coexists with the census's, when both are active.
func (c *matchMetadataCollector) onMatchMetadataFile(m *dota.CDOTAMatchMetadataFile) error {
	matchID := m.GetMatchId()
	for _, team := range m.GetMetadata().GetTeams() {
		for _, player := range team.GetPlayers() {
			if err := c.emit(newMatchMetadataPlayer(matchID, player)); err != nil {
				return err
			}
		}
	}
	return nil
}

// newMatchMetadataPlayer reads every field this file's package header
// documents off player, straight from the typed proto — nothing is guessed
// from a name.
func newMatchMetadataPlayer(matchID uint64, player *dota.CDOTAMatchMetadata_Team_Player) MatchMetadataPlayer {
	return MatchMetadataPlayer{
		MatchID:    matchID,
		TeamNumber: uint32(player.GetTeamNumber()),
		PlayerSlot: player.GetPlayerSlot(),

		FarmScore:    copyFloat32(player.FarmScore),
		FightScore:   copyFloat32(player.FightScore),
		PushScore:    copyFloat32(player.PushScore),
		SupportScore: copyFloat32(player.SupportScore),

		CampsStacked:               copyUint32(player.CampsStacked),
		WardsDewarded:              copyUint32(player.WardsDewarded),
		CouriersKilled:             copyUint32(player.CouriersKilled),
		RapiersPurchased:           copyUint32(player.RapiersPurchased),
		AegisSnatched:              copyUint32(player.AegisSnatched),
		Rampages:                   copyUint32(player.Rampages),
		TripleKills:                copyUint32(player.TripleKills),
		ObserverWardsPlaced:        copyUint32(player.ObserverWardsPlaced),
		SentryWardsPlaced:          copyUint32(player.SentryWardsPlaced),
		SupportGoldSpent:           copyUint32(player.SupportGoldSpent),
		WinStreak:                  copyUint32(player.WinStreak),
		BestWinStreak:              copyUint32(player.BestWinStreak),
		LaneSelectionFlags:         copyUint32(player.LaneSelectionFlags),
		RankMmrBoostType:           copyRankMmrBoostType(player.RankMmrBoostType),
		HeroXP:                     copyUint32(player.HeroXp),
		FeaturedHeroStickerIndex:   copyUint32(player.FeaturedHeroStickerIndex),
		FeaturedHeroStickerQuality: copyUint32(player.FeaturedHeroStickerQuality),
		TeamSlot:                   copyUint32(player.TeamSlot),
		GamePlayerID:               copyInt32(player.GamePlayerId),

		NetWorthRank:       copyUint32(player.NetWorthRank),
		AvgGpmX16:          copyUint32(player.AvgGpmX16),
		AvgXpmX16:          copyUint32(player.AvgXpmX16),
		AvgKillsX16:        copyUint32(player.AvgKillsX16),
		AvgAssistsX16:      copyUint32(player.AvgAssistsX16),
		AvgDeathsX16:       copyUint32(player.AvgDeathsX16),
		BestGpmX16:         copyUint32(player.BestGpmX16),
		BestXpmX16:         copyUint32(player.BestXpmX16),
		BestKillsX16:       copyUint32(player.BestKillsX16),
		BestAssistsX16:     copyUint32(player.BestAssistsX16),
		AvgStatsCalibrated: copyBool(player.AvgStatsCalibrated),

		StunDuration: copyFloat32(player.StunDuration),

		AbilityUpgrades: player.GetAbilityUpgrades(),
		GraphHeroDamage: player.GetGraphHeroDamage(),
		GraphNetWorth:   player.GetGraphNetWorth(),
		GuildIDs:        player.GetGuildIds(),
		LevelUpTimes:    player.GetLevelUpTimes(),

		AutoStyleCriteria: newMatchMetadataAutoStyleCriteria(player.GetAutoStyleCriteria()),
		ContractProgress:  newMatchMetadataContractProgress(player.GetContractProgress()),
		EventData:         newMatchMetadataEventData(player.GetEventData()),
		InventorySnapshot: newMatchMetadataInventorySnapshot(player.GetInventorySnapshot()),
		Items:             newMatchMetadataItemPurchases(player.GetItems()),
		Kills:             newMatchMetadataKillEntries(player.GetKills()),
		OverworldRewards:  newMatchMetadataOverworldRewards(player.GetOverworldRewards()),
		VictoryPrediction: newMatchMetadataVictoryPrediction(player.GetVictoryPrediction()),
	}
}

func newMatchMetadataKillEntries(kills []*dota.CDOTAMatchMetadata_Team_PlayerKill) []MatchMetadataKillEntry {
	if len(kills) == 0 {
		return nil
	}
	out := make([]MatchMetadataKillEntry, len(kills))
	for i, k := range kills {
		out[i] = MatchMetadataKillEntry{
			VictimSlot: copyUint32(k.VictimSlot),
			Count:      copyUint32(k.Count),
		}
	}
	return out
}

func newMatchMetadataItemPurchases(items []*dota.CDOTAMatchMetadata_Team_ItemPurchase) []MatchMetadataItemPurchase {
	if len(items) == 0 {
		return nil
	}
	out := make([]MatchMetadataItemPurchase, len(items))
	for i, item := range items {
		out[i] = MatchMetadataItemPurchase{
			ItemID:       copyInt32(item.ItemId),
			PurchaseTime: copyInt32(item.PurchaseTime),
		}
	}
	return out
}

func newMatchMetadataInventorySnapshot(snapshots []*dota.CDOTAMatchMetadata_Team_InventorySnapshot) []MatchMetadataInventorySnapshot {
	if len(snapshots) == 0 {
		return nil
	}
	out := make([]MatchMetadataInventorySnapshot, len(snapshots))
	for i, s := range snapshots {
		out[i] = MatchMetadataInventorySnapshot{
			ItemID:   s.GetItemId(),
			GameTime: copyInt32(s.GameTime),
			Kills:    copyUint32(s.Kills),
			Deaths:   copyUint32(s.Deaths),
			Assists:  copyUint32(s.Assists),
			Level:    copyUint32(s.Level),
			LastHits: copyUint32(s.LastHits),
			Denies:   copyUint32(s.Denies),
			Flags:    copyUint32(s.Flags),
		}
	}
	return out
}

func newMatchMetadataAutoStyleCriteria(criteria []*dota.CDOTAMatchMetadata_Team_AutoStyleCriteria) []MatchMetadataAutoStyleCriterion {
	if len(criteria) == 0 {
		return nil
	}
	out := make([]MatchMetadataAutoStyleCriterion, len(criteria))
	for i, c := range criteria {
		out[i] = MatchMetadataAutoStyleCriterion{
			NameToken: copyUint32(c.NameToken),
			Value:     copyFloat32(c.Value),
		}
	}
	return out
}

func newMatchMetadataContractProgress(progress []*dota.CDOTAMatchMetadata_Team_Player_ContractProgress) []MatchMetadataContractProgress {
	if len(progress) == 0 {
		return nil
	}
	out := make([]MatchMetadataContractProgress, len(progress))
	for i, p := range progress {
		out[i] = MatchMetadataContractProgress{
			GuildID:             copyUint32(p.GuildId),
			EventID:             copyUint32(p.EventId),
			ChallengeInstanceID: copyUint32(p.ChallengeInstanceId),
			ChallengeParameter:  copyUint32(p.ChallengeParameter),
			ContractStars:       copyUint32(p.ContractStars),
			ContractSlot:        copyUint32(p.ContractSlot),
			Completed:           copyBool(p.Completed),
		}
	}
	return out
}

func newMatchMetadataEventData(events []*dota.CDOTAMatchMetadata_Team_EventData) []MatchMetadataEventData {
	if len(events) == 0 {
		return nil
	}
	out := make([]MatchMetadataEventData, len(events))
	for i, e := range events {
		out[i] = MatchMetadataEventData{
			EventID:                          copyUint32(e.EventId),
			EventPoints:                      copyUint32(e.EventPoints),
			ChallengeInstanceID:              copyUint32(e.ChallengeInstanceId),
			ChallengeQuestID:                 copyUint32(e.ChallengeQuestId),
			ChallengeQuestChallengeID:        copyUint32(e.ChallengeQuestChallengeId),
			ChallengeCompleted:               copyBool(e.ChallengeCompleted),
			ChallengeRankCompleted:           copyUint32(e.ChallengeRankCompleted),
			ChallengeRankPreviouslyCompleted: copyUint32(e.ChallengeRankPreviouslyCompleted),
			EventOwned:                       copyBool(e.EventOwned),
			PeriodicPointAdjustments:         copyUint32(e.PeriodicPointAdjustments),
			ActiveSeasonID:                   copyUint32(e.ActiveSeasonId),
			ActionsGrantedCount:              len(e.GetActionsGranted()),
			PeriodicResourcesCount:           len(e.GetPeriodicResources()),
		}
	}
	return out
}

func newMatchMetadataVictoryPrediction(predictions []*dota.CDOTAMatchMetadata_Team_VictoryPrediction) []MatchMetadataVictoryPrediction {
	if len(predictions) == 0 {
		return nil
	}
	out := make([]MatchMetadataVictoryPrediction, len(predictions))
	for i, v := range predictions {
		out[i] = MatchMetadataVictoryPrediction{
			ItemID:        copyUint64(v.ItemId),
			ItemDefIndex:  copyUint32(v.ItemDefIndex),
			StartingValue: copyUint32(v.StartingValue),
			IsVictory:     copyBool(v.IsVictory),
		}
	}
	return out
}

func newMatchMetadataOverworldRewards(rewards *dota.CDOTAMatchMetadata_Team_Player_OverworldRewards) *MatchMetadataOverworldRewards {
	if rewards == nil {
		return nil
	}
	return &MatchMetadataOverworldRewards{
		OverworldID: copyUint32(rewards.OverworldId),
		TokenCount:  len(rewards.GetTokens().GetTokenCounts()),
	}
}

// copyUint64 is copyBool/copyUint32/copyFloat32/copyInt32's missing
// sibling — needed here because `VictoryPrediction.ItemId` is the first
// `*uint64` pointer field this package has decoded. Same reason as its
// siblings: manta hands us the message's own pointer, and the message is
// reused across callbacks, so the VALUE must be copied rather than the
// pointer aliased.
func copyUint64(p *uint64) *uint64 {
	if p == nil {
		return nil
	}
	value := *p
	return &value
}

// copyRankMmrBoostType copies `*dota.EDOTAMMRBoostType` the same way
// copyInt32 copies `*int32` — a named enum type over int32 is not directly
// assignable to `*int32`, so it needs its own one-line converter. Banked as
// a raw int32: no enum decode is claimed by this file.
func copyRankMmrBoostType(p *dota.EDOTAMMRBoostType) *int32 {
	if p == nil {
		return nil
	}
	value := int32(*p)
	return &value
}
