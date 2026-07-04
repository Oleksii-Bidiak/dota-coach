CREATE TABLE "player_match_summaries" (
	"steam_account_id" bigint NOT NULL,
	"match_id" bigint NOT NULL,
	"raw" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "player_match_summaries_steam_account_id_match_id_pk" PRIMARY KEY("steam_account_id","match_id")
);
--> statement-breakpoint
CREATE TABLE "vendor_call_counters" (
	"vendor" text NOT NULL,
	"day" text NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "vendor_call_counters_vendor_day_pk" PRIMARY KEY("vendor","day")
);
