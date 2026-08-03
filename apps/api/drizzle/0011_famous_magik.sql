CREATE TABLE "capture_entitlements" (
	"steam_account_id" bigint PRIMARY KEY NOT NULL,
	"plan" text NOT NULL,
	"active_until" timestamp with time zone NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_drained_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "playback_capture_attempts" (
	"match_id" bigint PRIMARY KEY NOT NULL,
	"last_empty_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ingest_runs" ADD COLUMN "kind" text DEFAULT 'ingest' NOT NULL;--> statement-breakpoint
ALTER TABLE "ingest_runs" ADD COLUMN "summary" jsonb;