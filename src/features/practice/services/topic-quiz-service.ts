import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { retrieveSources } from "@/features/tutor/services/retrieval-service";
import { TutorError } from "@/features/tutor/tutor-error";
import { generateTopicQuiz } from "@/lib/ai/gemini-practice";
import { db } from "@/lib/db";
import { materials, quizAttempts, topicQuizzes, topics } from "@/lib/db/schema";
import { PracticeError } from "../practice-error";

type TopicScope = { materialId: string; topicId: string; userId: string };
type Quiz = typeof topicQuizzes.$inferSelect;
type Attempt = typeof quizAttempts.$inferSelect;

const notFound = () =>
  new PracticeError("NOT_FOUND", "Practice content not found or access denied.");
const insufficient = () =>
  new PracticeError(
    "NOT_ENOUGH_SOURCE",
    "There wasn’t enough information in the notes to generate a quiz for this topic.",
  );

async function requireTopic({ materialId, topicId, userId }: TopicScope) {
  const [topic] = await db
    .select({ title: topics.title, summary: topics.summary, status: materials.status })
    .from(topics)
    .innerJoin(materials, eq(topics.materialId, materials.id))
    .where(and(eq(topics.id, topicId), eq(materials.id, materialId), eq(materials.userId, userId)));
  if (!topic) throw notFound();
  if (topic.status !== "ready")
    throw new PracticeError("NOT_READY", "Wait for your study notes before starting a quiz.");
  return topic;
}

function publicQuiz(quiz: Quiz) {
  return {
    id: quiz.id,
    questions: quiz.questions.map(({ prompt, choices }) => ({ prompt, choices })),
  };
}

function reviewAttempt(quiz: Quiz, attempt: Attempt) {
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

function latestQuiz(topicId: string) {
  return db
    .select()
    .from(topicQuizzes)
    .where(eq(topicQuizzes.topicId, topicId))
    .orderBy(desc(topicQuizzes.createdAt), desc(topicQuizzes.id))
    .limit(1);
}

export async function getTopicPractice(input: TopicScope) {
  await requireTopic(input);
  const [[quiz], attempts] = await Promise.all([
    latestQuiz(input.topicId),
    db
      .select({
        id: quizAttempts.id,
        score: quizAttempts.score,
        total: quizAttempts.total,
        createdAt: quizAttempts.createdAt,
      })
      .from(quizAttempts)
      .innerJoin(topicQuizzes, eq(quizAttempts.quizId, topicQuizzes.id))
      .where(eq(topicQuizzes.topicId, input.topicId))
      .orderBy(desc(quizAttempts.createdAt), desc(quizAttempts.id))
      .limit(10),
  ]);
  return { quiz: quiz ? publicQuiz(quiz) : null, attempts };
}

export async function createTopicQuiz(input: TopicScope & { regenerate: boolean }) {
  const topic = await requireTopic(input);
  const [prior] = await latestQuiz(input.topicId);
  if (prior && !input.regenerate) return publicQuiz(prior);
  // Reuse the tutor's bounded, owned full-text retrieval, but ground questions only in original excerpts.
  const sources = await retrieveSources({
    ...input,
    question: `${topic.title}\n${topic.summary}`,
  }).catch((error: unknown) => {
    if (error instanceof TutorError) {
      if (error.code === "NOT_FOUND") throw notFound();
      if (error.code === "NOT_READY")
        throw new PracticeError("NOT_READY", "Wait for your study notes before starting a quiz.");
    }
    throw error;
  });
  if (!sources.length) throw insufficient();
  const questions = await generateTopicQuiz({
    topic: topic.title,
    sources,
    previousPrompts: prior?.questions.map(({ prompt }) => prompt) ?? [],
  });
  if (!questions.length) throw insufficient();
  await requireTopic(input);
  const [quiz] = await db
    .insert(topicQuizzes)
    .values({ topicId: input.topicId, questions })
    .returning();
  return publicQuiz(quiz);
}

export async function getQuizAttempt(input: TopicScope & { attemptId: string }) {
  await requireTopic(input);
  const [row] = await db
    .select({ quiz: topicQuizzes, attempt: quizAttempts })
    .from(quizAttempts)
    .innerJoin(topicQuizzes, eq(quizAttempts.quizId, topicQuizzes.id))
    .where(and(eq(quizAttempts.id, input.attemptId), eq(topicQuizzes.topicId, input.topicId)));
  if (!row) throw notFound();
  return reviewAttempt(row.quiz, row.attempt);
}

export async function submitTopicQuiz(
  input: TopicScope & { quizId: string; attemptId: string; answers: number[] },
) {
  await requireTopic(input);
  const [quiz] = await db
    .select()
    .from(topicQuizzes)
    .where(and(eq(topicQuizzes.id, input.quizId), eq(topicQuizzes.topicId, input.topicId)));
  if (!quiz) throw notFound();
  if (input.answers.length !== quiz.questions.length)
    throw new PracticeError("INVALID_ANSWERS", "Answer every question before submitting.");

  const score = quiz.questions.filter(
    ({ correctChoice }, index) => correctChoice === input.answers[index],
  ).length;
  const [inserted] = await db
    .insert(quizAttempts)
    .values({
      id: input.attemptId,
      quizId: quiz.id,
      answers: input.answers,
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
    .where(and(eq(quizAttempts.id, input.attemptId), eq(quizAttempts.quizId, quiz.id)));
  if (previous && previous.answers.every((answer, index) => answer === input.answers[index]))
    return reviewAttempt(quiz, previous);
  throw new PracticeError(
    "ATTEMPT_CONFLICT",
    "This attempt was already submitted. Start a new attempt to submit different answers.",
  );
}
