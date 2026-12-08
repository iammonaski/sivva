import "server-only";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { retrieveDocumentSources } from "@/features/tutor/services/retrieval-service";
import { generateDocumentQuiz } from "@/lib/ai/gemini-practice";
import { db } from "@/lib/db";
import { quizAttempts, topicQuizzes, topics } from "@/lib/db/schema";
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

function latestDocumentQuiz(materialId: string) {
  return db
    .select()
    .from(topicQuizzes)
    .where(and(eq(topicQuizzes.materialId, materialId), isNull(topicQuizzes.topicId)))
    .orderBy(desc(topicQuizzes.createdAt), desc(topicQuizzes.id))
    .limit(1);
}

/** Load the latest whole-document quiz, recent attempts, and overall quiz progress for a material. */
export async function getDocumentPractice(input: MaterialScope) {
  await requireReadyMaterial(input);
  const [[quiz], attempts, allAttempts] = await Promise.all([
    latestDocumentQuiz(input.materialId),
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

/** Return the latest whole-document quiz or generate a fresh one from sampled excerpts. */
export async function createDocumentQuiz(
  input: MaterialScope & { regenerate: boolean; questionCount: number },
) {
  const material = await requireReadyMaterial(input);
  const [prior] = await latestDocumentQuiz(input.materialId);
  if (prior && !input.regenerate && prior.questions.length === input.questionCount)
    return publicQuiz(prior);

  const sources = await retrieveDocumentSources(input);
  if (!sources.length) throw insufficient();

  const questions = await generateDocumentQuiz({
    title: material.title,
    sources,
    previousPrompts: prior?.questions.map(({ prompt }) => prompt) ?? [],
    questionCount: input.questionCount,
  });
  if (!questions.length) throw insufficient();

  await requireReadyMaterial(input);
  const [quiz] = await db
    .insert(topicQuizzes)
    .values({ materialId: input.materialId, topicId: null, questions })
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
