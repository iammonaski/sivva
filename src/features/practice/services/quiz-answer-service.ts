import "server-only";
import { and, eq, isNull, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { topicQuizzes, topics } from "@/lib/db/schema";
import { practiceNotFound, requireReadyMaterial } from "./quiz-helpers";

/** Check one answer without persisting an incomplete attempt. */
export async function checkQuizAnswer(input: {
  materialId: string;
  userId: string;
  quizId: string;
  questionIndex: number;
  choice: number;
}) {
  await requireReadyMaterial(input);
  const [row] = await db
    .select({ questions: topicQuizzes.questions })
    .from(topicQuizzes)
    .leftJoin(topics, eq(topicQuizzes.topicId, topics.id))
    .where(
      and(
        eq(topicQuizzes.id, input.quizId),
        or(
          and(eq(topicQuizzes.materialId, input.materialId), isNull(topicQuizzes.topicId)),
          eq(topics.materialId, input.materialId),
        ),
      ),
    );
  const question = row?.questions[input.questionIndex];
  if (!question) throw practiceNotFound();
  return {
    correct: question.correctChoice === input.choice,
    correctChoice: question.correctChoice,
    explanation: question.explanation,
    source: question.source,
  };
}
