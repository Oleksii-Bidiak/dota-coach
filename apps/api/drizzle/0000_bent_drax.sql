CREATE TABLE "benchmarks" (
	"hero_id" integer NOT NULL,
	"bracket" text NOT NULL,
	"raw" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "benchmarks_hero_id_bracket_pk" PRIMARY KEY("hero_id","bracket")
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"match_id" bigint PRIMARY KEY NOT NULL,
	"raw" jsonb NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL
);
