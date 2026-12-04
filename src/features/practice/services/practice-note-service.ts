import "server-only";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { materials } from "@/lib/db/schema";

const PAGE_SIZE = 10;
const note = { id: materials.id, title: materials.title, fileName: materials.fileName };
const readyNotes = (userId: string) =>
  and(eq(materials.userId, userId), eq(materials.status, "ready"));

export async function listPracticeNotes({
  userId,
  query,
  cursor = 0,
}: {
  userId: string;
  query: string;
  cursor?: number | null;
}) {
  const offset = cursor ?? 0;
  const pattern = `%${query.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db
    .select(note)
    .from(materials)
    .where(
      and(
        readyNotes(userId),
        query ? or(ilike(materials.title, pattern), ilike(materials.fileName, pattern)) : undefined,
      ),
    )
    .orderBy(
      sql`${materials.lastOpenedAt} desc nulls last`,
      desc(materials.createdAt),
      desc(materials.id),
    )
    .limit(PAGE_SIZE + 1)
    .offset(offset);

  return {
    items: rows.slice(0, PAGE_SIZE),
    nextCursor: rows.length > PAGE_SIZE ? offset + PAGE_SIZE : null,
  };
}

export async function getPracticeNote({
  userId,
  materialId,
}: {
  userId: string;
  materialId: string;
}) {
  const [selected] = await db
    .select(note)
    .from(materials)
    .where(and(readyNotes(userId), eq(materials.id, materialId)))
    .limit(1);

  return selected ?? null;
}
