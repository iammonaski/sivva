import "server-only";
import { and, desc, eq, exists, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { chunks, documents, materials, studyGuides, topics } from "@/lib/db/schema";
import { generateDocumentAnalysis } from "@/lib/ai/gemini";
import { analysisSchema, MAX_ANALYSIS_CHARACTERS } from "@/lib/ai/schemas/document-analysis";
import { AnalysisError } from "../analysis-error";

type OwnedMaterialInput = { id: string; userId: string };

// Extraction commits the document and chunks before analysis starts. This also
// works for failures recorded before the retry button existed.
export function canRetryAnalysis() {
  const length = sql`char_length(${documents.rawText})`;
  // PostgreSQL counts code points; Gemini's JS input guard counts UTF-16 units.
  const utf16Length = sql`${length} + regexp_count(${documents.rawText}, ${"[\u{10000}-\u{10FFFF}]"})`;
  return sql<boolean>`(${materials.status} = 'error' and ${exists(
    db
      .select({ id: documents.id })
      .from(documents)
      .where(
        and(
          eq(documents.materialId, materials.id),
          sql`${length} > 0 and ${utf16Length} <= ${MAX_ANALYSIS_CHARACTERS}`,
        ),
      ),
  )})`;
}

export async function claimAnalysisRetry({ id, userId }: OwnedMaterialInput) {
  const owned = and(eq(materials.id, id), eq(materials.userId, userId));
  const [claimed] = await db
    .update(materials)
    .set({ status: "analyzing", errorMessage: null, updatedAt: new Date() })
    .where(and(owned, canRetryAnalysis()))
    .returning({ id: materials.id });
  if (claimed) return () => completeAnalysis({ id, userId });

  const [material] = await db.select({ status: materials.status }).from(materials).where(owned);
  if (!material) throw new AnalysisError("NOT_FOUND", "Material not found or access denied.");
  if (material.status === "analyzing") return null;
  throw new AnalysisError("NOT_RETRYABLE", "This document isn’t eligible for an analysis retry.");
}

export async function analyzeDocument({ id, userId }: OwnedMaterialInput): Promise<void> {
  const owned = and(eq(materials.id, id), eq(materials.userId, userId));
  // Atomic claim: only one invocation may call Gemini. No lock held over network I/O.
  const [claimed] = await db
    .update(materials)
    .set({
      status: "analyzing",
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(and(owned, eq(materials.status, "extracted")))
    .returning({ id: materials.id });
  if (!claimed) return;
  await completeAnalysis({ id, userId });
}

async function completeAnalysis({ id, userId }: OwnedMaterialInput) {
  const ownedAnalyzing = and(
    eq(materials.id, id),
    eq(materials.userId, userId),
    eq(materials.status, "analyzing"),
  );
  try {
    const [document] = await db
      .select({ rawText: documents.rawText })
      .from(documents)
      .innerJoin(materials, eq(documents.materialId, materials.id))
      .where(ownedAnalyzing)
      .limit(1);
    if (!document) throw new AnalysisError("NOT_FOUND", "Extracted document not found.");
    // Validate at the service boundary too; persistence must never trust an adapter.
    const result = analysisSchema.safeParse(
      await generateDocumentAnalysis({ rawText: document.rawText }),
    );
    if (!result.success)
      throw new AnalysisError("INVALID_OUTPUT", "AI analysis returned an invalid study guide.");
    await db.transaction(async (tx) => {
      // Serialize with deletion; an obsolete result cannot resurrect a material.
      const [material] = await tx
        .select({ id: materials.id })
        .from(materials)
        .where(ownedAnalyzing)
        .for("update");
      if (!material) return;
      await tx.delete(topics).where(eq(topics.materialId, id));
      await tx.delete(studyGuides).where(eq(studyGuides.materialId, id));
      await tx
        .insert(topics)
        .values(result.data.topics.map((topic, order) => ({ ...topic, materialId: id, order })));
      await tx.insert(studyGuides).values({ ...result.data.studyGuide, materialId: id });
      await tx
        .update(materials)
        .set({ status: "ready", errorMessage: null, updatedAt: new Date() })
        .where(ownedAnalyzing);
    });
  } catch (cause) {
    const error =
      cause instanceof AnalysisError
        ? cause
        : new AnalysisError(
            "PERSISTENCE_ERROR",
            "The study guide could not be saved. Please delete the document and upload again.",
          );
    // Log the category only: provider/validation errors may contain private source text.
    console.error("Document analysis failed", error.code);
    await db
      .update(materials)
      .set({ status: "error", errorMessage: error.message, updatedAt: new Date() })
      .where(ownedAnalyzing);
  }
}

export async function getStudyGuide({ id, userId }: OwnedMaterialInput) {
  const owned = and(eq(materials.id, id), eq(materials.userId, userId));
  const [material] = await db.select({ id: materials.id }).from(materials).where(owned).limit(1);
  if (!material) throw new AnalysisError("NOT_FOUND", "Material not found or access denied.");
  const [guide] = await db
    .select({
      overview: studyGuides.overview,
      keyConcepts: studyGuides.keyConcepts,
      keyTerms: studyGuides.keyTerms,
    })
    .from(studyGuides)
    .innerJoin(materials, eq(studyGuides.materialId, materials.id))
    .where(and(owned, eq(materials.status, "ready")))
    .limit(1);
  return guide ?? null;
}

export async function getOverview(input: OwnedMaterialInput) {
  const guide = await getStudyGuide(input);
  return guide ? { overview: guide.overview } : null;
}

export async function getTopics({ id, userId }: OwnedMaterialInput) {
  const owned = and(eq(materials.id, id), eq(materials.userId, userId));
  const [material] = await db.select({ id: materials.id }).from(materials).where(owned).limit(1);
  if (!material) throw new AnalysisError("NOT_FOUND", "Material not found or access denied.");
  return db
    .select({ id: topics.id, title: topics.title, summary: topics.summary, order: topics.order })
    .from(topics)
    .innerJoin(materials, eq(topics.materialId, materials.id))
    .where(and(owned, eq(materials.status, "ready")))
    .orderBy(topics.order);
}

export async function getTopicSources({
  id,
  topicId,
  userId,
}: OwnedMaterialInput & { topicId: string }) {
  const owned = and(eq(materials.id, id), eq(materials.userId, userId));
  const [topic] = await db
    .select({ title: topics.title, summary: topics.summary })
    .from(topics)
    .innerJoin(materials, eq(topics.materialId, materials.id))
    .where(and(owned, eq(topics.id, topicId), eq(materials.status, "ready")))
    .limit(1);
  if (!topic) throw new AnalysisError("NOT_FOUND", "Topic not found or access denied.");

  const searchText = `${topic.title} ${topic.summary}`.slice(0, 2_000);
  const query = sql`replace(plainto_tsquery('english', ${searchText})::text, ' & ', ' | ')::tsquery`;
  const vector = sql`to_tsvector('english', ${chunks.content})`;
  const rank = sql<number>`ts_rank_cd(${vector}, ${query})`;
  return db
    .select({
      pageNumber: chunks.pageNumber,
      sectionHeading: chunks.sectionHeading,
      excerpt: sql<string>`left(${chunks.content}, 520)`,
    })
    .from(chunks)
    .innerJoin(materials, eq(chunks.materialId, materials.id))
    .where(and(owned, eq(materials.status, "ready"), sql`${vector} @@ ${query}`))
    .orderBy(desc(rank), chunks.chunkIndex)
    .limit(3);
}
