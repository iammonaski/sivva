CREATE TABLE "quiz_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"quiz_id" text NOT NULL,
	"answers" jsonb NOT NULL,
	"score" integer NOT NULL,
	"total" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quiz_attempts_score_bounds" CHECK ("quiz_attempts"."score" >= 0 and "quiz_attempts"."score" <= "quiz_attempts"."total" and "quiz_attempts"."total" > 0)
);
--> statement-breakpoint
CREATE TABLE "topic_quizzes" (
	"id" text PRIMARY KEY NOT NULL,
	"topic_id" text NOT NULL,
	"questions" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_quiz_id_topic_quizzes_id_fk" FOREIGN KEY ("quiz_id") REFERENCES "public"."topic_quizzes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topic_quizzes" ADD CONSTRAINT "topic_quizzes_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quiz_attempts_quiz_created_idx" ON "quiz_attempts" USING btree ("quiz_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "topic_quizzes_topic_created_idx" ON "topic_quizzes" USING btree ("topic_id","created_at" DESC NULLS LAST);