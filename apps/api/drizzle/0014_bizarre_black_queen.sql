CREATE TABLE "replay_reach_observations" (
	"match_id" bigint PRIMARY KEY NOT NULL,
	"cluster" integer NOT NULL,
	"observed_at" timestamp with time zone DEFAULT now() NOT NULL
);
