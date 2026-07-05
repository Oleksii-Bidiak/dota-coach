CREATE TABLE "sessions" (
	"token" text PRIMARY KEY NOT NULL,
	"steam_account_id" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
