import "server-only";
import { eq, sql } from "drizzle-orm";
import { retrieveDocumentSources } from "@/features/tutor/services/retrieval-service";
import { generateFlashcards } from "@/lib/ai/gemini-practice";
import { db } from "@/lib/db";
import { flashcardDecks, studyGuides } from "@/lib/db/schema";
import type { FlashcardItem } from "../schemas/flashcards";
import { practiceInsufficientSource, practiceNotFound, requireReadyMaterial } from "./quiz-helpers";

type MaterialScope = { materialId: string; userId: string };
type DeckRow = typeof flashcardDecks.$inferSelect;

function toDeckView(deck: DeckRow) {
  return {
    id: deck.id,
    cards: deck.cards,
    completedSessions: deck.completedSessions,
    lastKnownCount: deck.lastKnownCount,
    lastTotalCount: deck.lastTotalCount,
    lastStudiedAt: deck.lastStudiedAt,
  };
}

/** Load the saved flashcard deck and study progress for a material. */
export async function getFlashcards(input: MaterialScope) {
  await requireReadyMaterial(input);
  const [deck] = await db
    .select()
    .from(flashcardDecks)
    .where(eq(flashcardDecks.materialId, input.materialId))
    .limit(1);
  return { deck: deck ? toDeckView(deck) : null };
}

/** Generate (or return existing) flashcards from the material's key concepts, key terms, and notes. */
export async function createFlashcards(input: MaterialScope & { regenerate: boolean }) {
  const material = await requireReadyMaterial(input);
  const [existing] = await db
    .select()
    .from(flashcardDecks)
    .where(eq(flashcardDecks.materialId, input.materialId))
    .limit(1);
  if (existing && !input.regenerate) return toDeckView(existing);

  const [[guide], sources] = await Promise.all([
    db
      .select({ keyConcepts: studyGuides.keyConcepts, keyTerms: studyGuides.keyTerms })
      .from(studyGuides)
      .where(eq(studyGuides.materialId, input.materialId))
      .limit(1),
    retrieveDocumentSources(input),
  ]);

  const keyConcepts = guide?.keyConcepts ?? [];
  const keyTerms = guide?.keyTerms ?? [];
  if (!keyConcepts.length && !keyTerms.length && !sources.length) {
    throw practiceInsufficientSource(
      "There wasn’t enough information in this document to generate flashcards.",
    );
  }

  const cards = await generateFlashcards({
    title: material.title,
    keyConcepts,
    keyTerms,
    sources,
  });
  if (!cards.length) {
    throw practiceInsufficientSource(
      "There wasn’t enough information in this document to generate flashcards.",
    );
  }

  await requireReadyMaterial(input);
  const now = new Date();
  const [deck] = await db
    .insert(flashcardDecks)
    .values({ materialId: input.materialId, cards, updatedAt: now })
    .onConflictDoUpdate({
      target: flashcardDecks.materialId,
      set: { cards, updatedAt: now },
    })
    .returning();
  return toDeckView(deck);
}

/** Replace the flashcard deck's cards after editing, adding, or deleting cards. */
export async function updateFlashcards(input: MaterialScope & { cards: FlashcardItem[] }) {
  await requireReadyMaterial(input);
  const now = new Date();
  const [deck] = await db
    .insert(flashcardDecks)
    .values({ materialId: input.materialId, cards: input.cards, updatedAt: now })
    .onConflictDoUpdate({
      target: flashcardDecks.materialId,
      set: { cards: input.cards, updatedAt: now },
    })
    .returning();
  return toDeckView(deck);
}

/** Record a completed flashcard study session and the number of known cards. */
export async function completeFlashcardSession(
  input: MaterialScope & { knownCount: number; totalCount: number },
) {
  await requireReadyMaterial(input);
  const now = new Date();
  const [deck] = await db
    .update(flashcardDecks)
    .set({
      completedSessions: sql`${flashcardDecks.completedSessions} + 1`,
      lastKnownCount: input.knownCount,
      lastTotalCount: input.totalCount,
      lastStudiedAt: now,
      updatedAt: now,
    })
    .where(eq(flashcardDecks.materialId, input.materialId))
    .returning();
  if (!deck) throw practiceNotFound();
  return toDeckView(deck);
}
