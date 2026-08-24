ALTER TABLE "match_replay_derived" ADD COLUMN "positions" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "creep_deaths" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "hero_deaths" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "owned_units" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "item_purchases" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "item_uses" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "damage" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "modifiers" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "player_ranks" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "gold_lost_steps" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "resource_samples" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "item_states" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "item_state_descriptors" jsonb;--> statement-breakpoint
ALTER TABLE "match_replay_derived" ADD COLUMN "stream_manifest" jsonb;