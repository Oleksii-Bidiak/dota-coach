CREATE TABLE "ingest_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cohort" text NOT NULL,
	"requested" integer,
	"status" text NOT NULL,
	"discovered" integer DEFAULT 0 NOT NULL,
	"already_cached" integer DEFAULT 0 NOT NULL,
	"fetched" integer DEFAULT 0 NOT NULL,
	"skipped" integer DEFAULT 0 NOT NULL,
	"calls_spent" integer DEFAULT 0 NOT NULL,
	"stopped_early" text,
	"error" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"heartbeat_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "ingest_runs_single_active_idx" ON "ingest_runs" USING btree ("status") WHERE "ingest_runs"."status" = 'running';--> statement-breakpoint
CREATE INDEX "ingest_runs_started_idx" ON "ingest_runs" USING btree ("started_at");