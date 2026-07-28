ALTER TABLE "auth_handoff" ADD COLUMN "verified_at" timestamp with time zone NOT NULL;--> statement-breakpoint
ALTER TABLE "auth_handoff" ADD COLUMN "binding" text NOT NULL;--> statement-breakpoint
CREATE INDEX "openid_nonces_seen_at_idx" ON "openid_nonces" USING btree ("seen_at");