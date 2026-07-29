CREATE TABLE "focus_selections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"steam_account_id" bigint NOT NULL,
	"focus" jsonb NOT NULL,
	"chosen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cleared_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "focus_selections_account_idx" ON "focus_selections" USING btree ("steam_account_id","cleared_at","chosen_at");