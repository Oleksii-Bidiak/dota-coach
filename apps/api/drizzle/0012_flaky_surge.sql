CREATE TABLE "match_replay_derived" (
	"match_id" bigint PRIMARY KEY NOT NULL,
	"raw" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "replay_acquisition_attempts" (
	"match_id" bigint PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"detail" text,
	"last_attempt_at" timestamp with time zone DEFAULT now() NOT NULL
);
