CREATE TABLE "flashcard_decks" (
	"id" text PRIMARY KEY NOT NULL,
	"material_id" text NOT NULL,
	"cards" jsonb NOT NULL,
	"completed_sessions" integer DEFAULT 0 NOT NULL,
	"last_known_count" integer,
	"last_total_count" integer,
	"last_studied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "flashcard_decks_material_id_unique" UNIQUE("material_id"),
	CONSTRAINT "flashcard_decks_sessions_nonneg" CHECK ("flashcard_decks"."completed_sessions" >= 0),
	CONSTRAINT "flashcard_decks_score_bounds" CHECK (("flashcard_decks"."last_known_count" is null and "flashcard_decks"."last_total_count" is null) or ("flashcard_decks"."last_known_count" >= 0 and "flashcard_decks"."last_known_count" <= "flashcard_decks"."last_total_count" and "flashcard_decks"."last_total_count" > 0))
);
--> statement-breakpoint
ALTER TABLE "topic_quizzes" ALTER COLUMN "topic_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "topic_quizzes" ADD COLUMN "material_id" text;--> statement-breakpoint
ALTER TABLE "flashcard_decks" ADD CONSTRAINT "flashcard_decks_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topic_quizzes" ADD CONSTRAINT "topic_quizzes_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "topic_quizzes_material_created_idx" ON "topic_quizzes" USING btree ("material_id","created_at" DESC NULLS LAST);