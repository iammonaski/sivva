import { check, index, integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { FlashcardItem } from "@/features/practice/schemas/flashcards";
import type { QuizQuestion } from "@/features/practice/schemas/topic-quiz";
import { materials } from "./materials";
import { topics } from "./topics";

export const topicQuizzes = pgTable(
  "topic_quizzes",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    materialId: text("material_id").references(() => materials.id, { onDelete: "cascade" }),
    topicId: text("topic_id").references(() => topics.id, { onDelete: "cascade" }),
    sourceDocumentId: text("source_document_id"),
    questions: jsonb("questions").$type<QuizQuestion[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("topic_quizzes_topic_created_idx").on(table.topicId, table.createdAt.desc()),
    index("topic_quizzes_material_created_idx").on(table.materialId, table.createdAt.desc()),
  ],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: text("id").primaryKey(),
    quizId: text("quiz_id")
      .notNull()
      .references(() => topicQuizzes.id, { onDelete: "cascade" }),
    answers: jsonb("answers").$type<(number | null)[]>().notNull(),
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

export const flashcardDecks = pgTable(
  "flashcard_decks",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    materialId: text("material_id")
      .notNull()
      .unique()
      .references(() => materials.id, { onDelete: "cascade" }),
    cards: jsonb("cards").$type<FlashcardItem[]>().notNull(),
    completedSessions: integer("completed_sessions").notNull().default(0),
    lastKnownCount: integer("last_known_count"),
    lastTotalCount: integer("last_total_count"),
    lastStudiedAt: timestamp("last_studied_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("flashcard_decks_sessions_nonneg", sql`${table.completedSessions} >= 0`),
    check(
      "flashcard_decks_score_bounds",
      sql`(${table.lastKnownCount} is null and ${table.lastTotalCount} is null) or (${table.lastKnownCount} >= 0 and ${table.lastKnownCount} <= ${table.lastTotalCount} and ${table.lastTotalCount} > 0)`,
    ),
  ],
);
