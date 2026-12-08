import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { retrieveSources } from "@/features/tutor/services/retrieval-service";
import { TutorError } from "@/features/tutor/tutor-error";
import { generateTopicQuiz } from "@/lib/ai/gemini-practice";
import { db } from "@/lib/db";
import { materials, quizAttempts, topicQuizzes, topics } from "@/lib/db/schema";
import { PracticeError } from "../practice-error";
import {
  practiceInsufficientSource,
  practiceNotFound,
  publicQuiz,
  recordQuizAttempt,
  reviewAttempt,
} from "./quiz-helpers";

type TopicScope = { materialId: string; topicId: string; userId: string };

const insufficient = () =>
  practiceInsufficientSource(
    "There wasn’t enough information in the notes to generate a quiz for this topic.",
  );

async function requireTopic({ materialId, topicId, userId }: TopicScope) {
  const [topic] = await db
    .select({ title: topics.title, summary: topics.summary, status: materials.status })
    .from(topics)
    .innerJoin(materials, eq(topics.materialId, materials.id))
    .where(and(eq(topics.id, topicId), eq(materials.id, materialId), eq(materials.userId, userId)));
  if (!topic) throw practiceNotFound();
  if (topic.status !== "ready")
    throw new PracticeError("NOT_READY", "Wait for your study notes before starting a quiz.");
  return topic;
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
      if (error.code === "NOT_FOUND") throw practiceNotFound();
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
    .values({ materialId: input.materialId, topicId: input.topicId, questions })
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
  if (!row) throw practiceNotFound();
  return reviewAttempt(row.quiz, row.attempt);
}

export async function submitTopicQuiz(
  input: TopicScope & { quizId: string; attemptId: string; answers: (number | null)[] },
) {
  await requireTopic(input);
  const [quiz] = await db
    .select()
    .from(topicQuizzes)
    .where(and(eq(topicQuizzes.id, input.quizId), eq(topicQuizzes.topicId, input.topicId)));
  if (!quiz) throw practiceNotFound();
  return recordQuizAttempt({ quiz, attemptId: input.attemptId, answers: input.answers });
}
