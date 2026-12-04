import { z } from "zod";

export const MAX_FLASHCARDS = 24;
export const MAX_GENERATED_FLASHCARDS = 12;

export const flashcardDraftSchema = z.object({
  front: z.string().trim().min(1).max(200),
  back: z.string().trim().min(1).max(500),
});

export const generatedFlashcardsSchema = z.object({
  cards: z.array(flashcardDraftSchema).max(MAX_GENERATED_FLASHCARDS),
});

export const flashcardItemSchema = flashcardDraftSchema.extend({
  id: z.string().trim().min(1).max(100),
});

export const materialPracticeInput = z.strictObject({
  materialId: z.uuid(),
});

export const updateFlashcardsInput = materialPracticeInput.extend({
  cards: z.array(flashcardItemSchema).max(MAX_FLASHCARDS),
});

export const completeFlashcardSessionInput = materialPracticeInput
  .extend({
    knownCount: z.number().int().min(0).max(MAX_FLASHCARDS),
    totalCount: z.number().int().min(1).max(MAX_FLASHCARDS),
  })
  .refine((data) => data.knownCount <= data.totalCount, {
    message: "Known count cannot exceed total cards.",
    path: ["knownCount"],
  });

export type FlashcardItem = z.infer<typeof flashcardItemSchema>;
