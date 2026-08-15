CREATE TABLE "match_episode_facts" (
	"match_id" bigint PRIMARY KEY NOT NULL,
	"raw" jsonb NOT NULL,
	"episode_version" integer NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
