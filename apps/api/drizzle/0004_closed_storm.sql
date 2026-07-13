CREATE TABLE "corpus_labels" (
	"match_id" bigint NOT NULL,
	"cohort" text NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "corpus_labels_match_id_cohort_pk" PRIMARY KEY("match_id","cohort")
);
