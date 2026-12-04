import { check, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { QuizQuestion } from "@/features/practice/schemas/topic-quiz";
import { topics } from "./topics";

export const topicQuizzes = pgTable(
  "topic_quizzes",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    questions: jsonb("questions").$type<QuizQuestion[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("topic_quizzes_topic_created_idx").on(table.topicId, table.createdAt.desc())],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: text("id").primaryKey(),
    quizId: text("quiz_id")
      .notNull()
      .references(() => topicQuizzes.id, { onDelete: "cascade" }),
    answers: jsonb("answers").$type<number[]>().notNull(),
    score: integer("score").notNull(),
    total: integer("total").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("quiz_attempts_quiz_created_idx").on(table.quizId, table.createdAt.desc()),
    check(
      "quiz_attempts_score_bounds",
      sql`${table.score} >= 0 and ${table.score} <= ${table.total} and ${table.total} > 0`,
    ),
  ],
);
