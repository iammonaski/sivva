import "server-only";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { retrieveDocumentSources } from "@/features/tutor/services/retrieval-service";
import { generateDocumentQuiz } from "@/lib/ai/gemini-practice";
import { db } from "@/lib/db";
import { documents, quizAttempts, topicQuizzes, topics } from "@/lib/db/schema";
import type { QuizQuestion } from "../schemas/topic-quiz";
import {
  practiceInsufficientSource,
  practiceNotFound,
  publicQuiz,
  recordQuizAttempt,
  requireReadyMaterial,
  reviewAttempt,
} from "./quiz-helpers";

type MaterialScope = { materialId: string; userId: string };

const insufficient = () =>
  practiceInsufficientSource(
    "There wasn’t enough information in this document to generate a quiz.",
  );

function documentQuizzes(materialId: string, sourceDocumentId: string) {
  return db
    .select()
    .from(topicQuizzes)
    .where(
      and(
        eq(topicQuizzes.materialId, materialId),
        isNull(topicQuizzes.topicId),
        eq(topicQuizzes.sourceDocumentId, sourceDocumentId),
      ),
    )
    .orderBy(desc(topicQuizzes.createdAt), desc(topicQuizzes.id));
}

/** Load the latest whole-document quiz, recent attempts, and overall quiz progress for a material. */
export async function getDocumentPractice(input: MaterialScope) {
  await requireReadyMaterial(input);
  const [[document], attempts, allAttempts] = await Promise.all([
    db
      .select({ id: documents.id })
      .from(documents)
      .where(eq(documents.materialId, input.materialId))
      .orderBy(desc(documents.createdAt))
      .limit(1),
    db
      .select({
        id: quizAttempts.id,
        score: quizAttempts.score,
        total: quizAttempts.total,
        createdAt: quizAttempts.createdAt,
      })
      .from(quizAttempts)
      .innerJoin(topicQuizzes, eq(quizAttempts.quizId, topicQuizzes.id))
      .where(and(eq(topicQuizzes.materialId, input.materialId), isNull(topicQuizzes.topicId)))
      .orderBy(desc(quizAttempts.createdAt), desc(quizAttempts.id))
      .limit(10),
    db
      .select({
        score: quizAttempts.score,
        total: quizAttempts.total,
      })
      .from(quizAttempts)
      .innerJoin(topicQuizzes, eq(quizAttempts.quizId, topicQuizzes.id))
      .leftJoin(topics, eq(topicQuizzes.topicId, topics.id))
      .where(
        or(eq(topicQuizzes.materialId, input.materialId), eq(topics.materialId, input.materialId)),
      ),
  ]);

  const [quiz] = document ? await documentQuizzes(input.materialId, document.id) : [];

  const totalAttempts = allAttempts.length;
  const bestPercent =
    totalAttempts > 0
      ? Math.max(...allAttempts.map(({ score, total }) => Math.round((score / total) * 100)))
      : null;

  return {
    quiz: quiz ? publicQuiz(quiz) : null,
    attempts,
    summary: { totalAttempts, bestPercent },
  };
}

/** Return a matching whole-document question pack or prepare one from sampled excerpts. */
export async function createDocumentQuiz(
  input: MaterialScope & { regenerate: boolean; questionCount: number },
) {
  const material = await requireReadyMaterial(input);
  const [document] = await db
    .select({ id: documents.id })
    .from(documents)
    .where(eq(documents.materialId, input.materialId))
    .orderBy(desc(documents.createdAt))
    .limit(1);
  if (!document) throw insufficient();
  const savedQuizzes = await documentQuizzes(input.materialId, document.id);
  const matchingQuiz = savedQuizzes.find(
    ({ questions }) => questions.length === input.questionCount,
  );
  if (matchingQuiz && !input.regenerate) return publicQuiz(matchingQuiz);

  const sources = await retrieveDocumentSources(input);
  if (!sources.length) throw insufficient();

  const questions: QuizQuestion[] = [];
  const previousPrompts = savedQuizzes.flatMap(({ questions }) =>
    questions.map(({ prompt }) => prompt),
  );
  while (questions.length < input.questionCount) {
    const batchSize = Math.min(20, input.questionCount - questions.length);
    const batch = await generateDocumentQuiz({
      title: material.title,
      sources,
      previousPrompts,
      questionCount: batchSize,
    });
    if (!batch.length) break;
    questions.push(...batch.slice(0, batchSize));
    previousPrompts.push(...batch.map(({ prompt }) => prompt));
  }
  if (questions.length !== input.questionCount)
    throw practiceInsufficientSource(
      `Only ${questions.length} grounded questions could be prepared. Choose a shorter test and try again.`,
    );

  await requireReadyMaterial(input);
  const [currentDocument] = await db
    .select({ id: documents.id })
    .from(documents)
    .where(eq(documents.materialId, input.materialId))
    .orderBy(desc(documents.createdAt))
    .limit(1);
  if (currentDocument?.id !== document.id) throw insufficient();
  const [quiz] = await db
    .insert(topicQuizzes)
    .values({
      materialId: input.materialId,
      topicId: null,
      sourceDocumentId: document.id,
      questions,
    })
    .returning();
  return publicQuiz(quiz);
}

/** Load a graded whole-document quiz attempt for answer review. */
export async function getDocumentQuizAttempt(input: MaterialScope & { attemptId: string }) {
  await requireReadyMaterial(input);
  const [row] = await db
    .select({ quiz: topicQuizzes, attempt: quizAttempts })
    .from(quizAttempts)
    .innerJoin(topicQuizzes, eq(quizAttempts.quizId, topicQuizzes.id))
    .where(
      and(
        eq(quizAttempts.id, input.attemptId),
        eq(topicQuizzes.materialId, input.materialId),
        isNull(topicQuizzes.topicId),
      ),
    );
  if (!row) throw practiceNotFound();
  return reviewAttempt(row.quiz, row.attempt);
}

/** Grade and persist a whole-document quiz submission. */
export async function submitDocumentQuiz(
  input: MaterialScope & { quizId: string; attemptId: string; answers: (number | null)[] },
) {
  await requireReadyMaterial(input);
  const [quiz] = await db
    .select()
    .from(topicQuizzes)
    .where(
      and(
        eq(topicQuizzes.id, input.quizId),
        eq(topicQuizzes.materialId, input.materialId),
        isNull(topicQuizzes.topicId),
      ),
    );
  if (!quiz) throw practiceNotFound();
  return recordQuizAttempt({ quiz, attemptId: input.attemptId, answers: input.answers });
}
