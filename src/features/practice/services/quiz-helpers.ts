import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { materials, quizAttempts, topicQuizzes } from "@/lib/db/schema";
import { PracticeError } from "../practice-error";

export type Quiz = typeof topicQuizzes.$inferSelect;
export type Attempt = typeof quizAttempts.$inferSelect;

export const practiceNotFound = () =>
  new PracticeError("NOT_FOUND", "Practice content not found or access denied.");

export const practiceInsufficientSource = (
  message = "There wasn’t enough information in the notes to generate practice content.",
) => new PracticeError("NOT_ENOUGH_SOURCE", message);

/** Verify the material exists, is owned by the user, and has finished processing. */
export async function requireReadyMaterial({
  materialId,
  userId,
}: {
  materialId: string;
  userId: string;
}) {
  const [material] = await db
    .select({ id: materials.id, title: materials.title, status: materials.status })
    .from(materials)
    .where(and(eq(materials.id, materialId), eq(materials.userId, userId)))
    .limit(1);
  if (!material) throw practiceNotFound();
  if (material.status !== "ready")
    throw new PracticeError("NOT_READY", "Wait for your study notes before starting practice.");
  return material;
}

/** Strip answer keys and explanations before sending a quiz to the client. */
export function publicQuiz(quiz: Quiz) {
  return {
    id: quiz.id,
    questions: quiz.questions.map(({ prompt, choices }) => ({ prompt, choices })),
  };
}

/** Combine a quiz with a submitted attempt for answer review. */
export function reviewAttempt(quiz: Quiz, attempt: Attempt) {
  return {
    id: attempt.id,
    quizId: quiz.id,
    score: attempt.score,
    total: attempt.total,
    questions: quiz.questions.map((question, index) => ({
      ...question,
      selectedChoice: attempt.answers[index],
    })),
  };
}

/** Grade and idempotently persist a quiz attempt, rejecting conflicting resubmissions. */
export async function recordQuizAttempt({
  quiz,
  attemptId,
  answers,
}: {
  quiz: Quiz;
  attemptId: string;
  answers: (number | null)[];
}) {
  if (answers.length !== quiz.questions.length)
    throw new PracticeError("INVALID_ANSWERS", "Answer every question before submitting.");

  const score = quiz.questions.filter(
    ({ correctChoice }, index) => correctChoice === answers[index],
  ).length;
  const [inserted] = await db
    .insert(quizAttempts)
    .values({
      id: attemptId,
      quizId: quiz.id,
      answers,
      score,
      total: quiz.questions.length,
    })
    .onConflictDoNothing()
    .returning();
  if (inserted) return reviewAttempt(quiz, inserted);

  // A network retry of the same submission must not count as another attempt.
  const [previous] = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.id, attemptId), eq(quizAttempts.quizId, quiz.id)));
  if (previous && previous.answers.every((answer, index) => answer === answers[index]))
    return reviewAttempt(quiz, previous);
  throw new PracticeError(
    "ATTEMPT_CONFLICT",
    "This attempt was already submitted. Start a new attempt to submit different answers.",
  );
}
