import "server-only";
import { and, desc, eq, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { materials, quizAttempts, topicQuizzes, topics } from "@/lib/db/schema";

const PAGE_SIZE = 20;

/** List paginated quiz attempts across all ready or owned materials for a user. */
export async function listQuizAttempts({
  userId,
  materialId,
  cursor = 0,
}: {
  userId: string;
  materialId?: string;
  cursor?: number | null;
}) {
  const offset = cursor ?? 0;
  const rows = await db
    .select({
      id: quizAttempts.id,
      score: quizAttempts.score,
      total: quizAttempts.total,
      createdAt: quizAttempts.createdAt,
      materialId: materials.id,
      materialTitle: materials.title,
      topicId: topics.id,
      topicTitle: topics.title,
    })
    .from(quizAttempts)
    .innerJoin(topicQuizzes, eq(quizAttempts.quizId, topicQuizzes.id))
    .leftJoin(topics, eq(topicQuizzes.topicId, topics.id))
    .innerJoin(
      materials,
      or(eq(materials.id, topicQuizzes.materialId), eq(materials.id, topics.materialId)),
    )
    .where(and(eq(materials.userId, userId), materialId ? eq(materials.id, materialId) : undefined))
    .orderBy(desc(quizAttempts.createdAt), desc(quizAttempts.id))
    .limit(PAGE_SIZE + 1)
    .offset(offset);

  return {
    items: rows.slice(0, PAGE_SIZE),
    nextCursor: rows.length > PAGE_SIZE ? offset + PAGE_SIZE : null,
  };
}
