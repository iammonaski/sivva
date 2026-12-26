import { z } from "zod";

export const MAX_QUESTION_CHARACTERS = 2_000;
export const MAX_ANSWER_CHARACTERS = 16_000;
export const MAX_ATTACHMENTS_PER_TURN = 3;
export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;
export const DEFAULT_IMAGE_QUESTION = "What does this image show?";

export const attachmentMimeTypes = ["image/png", "image/jpeg", "image/webp"] as const;
export const attachmentMimeTypeSchema = z.enum(attachmentMimeTypes);
export type AttachmentMimeType = z.infer<typeof attachmentMimeTypeSchema>;

export const attachmentMetadataSchema = z.strictObject({
  id: z.uuid(),
  mimeType: attachmentMimeTypeSchema,
  fileName: z.string().trim().min(1).max(255),
  fileSize: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
});
export type AttachmentMetadata = z.infer<typeof attachmentMetadataSchema>;

export const tutorRequestSchema = z.strictObject({
  question: z.string().trim().min(1).max(MAX_QUESTION_CHARACTERS),
  conversationId: z.uuid().optional(),
  turnId: z.uuid().optional(),
  attachmentIds: z
    .array(z.uuid())
    .max(MAX_ATTACHMENTS_PER_TURN)
    .refine((ids) => new Set(ids).size === ids.length, "Duplicate attachments are not allowed.")
    .optional(),
});
export type TutorRequest = z.infer<typeof tutorRequestSchema>;
export type TutorImage = {
  attachmentId: string;
  mimeType: AttachmentMimeType;
  fileName: string;
  scope: "current" | "history";
  data: string;
};
export const conversationInputSchema = z.strictObject({
  materialId: z.uuid(),
  conversationId: z.uuid(),
});
export const citationSchema = z.strictObject({
  sourceId: z.string().regex(/^S[1-6]$/),
  chunkId: z.uuid(),
  pageNumber: z.number().int().positive().optional(),
  sectionHeading: z.string().optional(),
  text: z.string().max(8_000),
});
export const tutorGroundingSchema = z.enum(["source-grounded", "image-grounded", "unsupported"]);
export const messageSchema = z.strictObject({
  id: z.uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(MAX_ANSWER_CHARACTERS),
  citations: z.array(citationSchema).max(6).optional(),
  grounding: tutorGroundingSchema.optional(),
  attachments: z.array(attachmentMetadataSchema).max(MAX_ATTACHMENTS_PER_TURN).optional(),
  createdAt: z.iso.datetime(),
});
export const messagesSchema = z.array(messageSchema).max(100);
export const tutorAnswerSchema = z.strictObject({
  answer: z.string().min(1).max(MAX_ANSWER_CHARACTERS),
  sourceIds: z.array(z.string().regex(/^S[1-6]$/)).max(6),
  grounding: tutorGroundingSchema,
});
export const tutorEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("delta"), text: z.string() }),
  z.strictObject({ type: z.literal("done"), conversationId: z.uuid(), message: messageSchema }),
  z.strictObject({ type: z.literal("error"), code: z.string(), error: z.string() }),
]);
export type TutorAnswer = z.infer<typeof tutorAnswerSchema>;
export type TutorEvent = z.infer<typeof tutorEventSchema>;
export type RetrievedSource = {
  chunkId: string;
  content: string;
  pageNumber: number | null;
  sectionHeading: string | null;
};
