CREATE TABLE "room_reports" (
	"room_id" uuid NOT NULL,
	"account" bigint NOT NULL,
	"attached_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "room_reports_room_id_account_pk" PRIMARY KEY("room_id","account")
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token" text NOT NULL,
	"match_id" bigint NOT NULL,
	"creator_account" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "rooms_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "rooms_live_creator_match_idx" ON "rooms" USING btree ("creator_account","match_id") WHERE "rooms"."revoked_at" IS NULL;