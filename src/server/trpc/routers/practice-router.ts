import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { PracticeError } from "@/features/practice/practice-error";
import {
  completeFlashcardSessionInput,
  materialPracticeInput,
  updateFlashcardsInput,
} from "@/features/practice/schemas/flashcards";
import {
  checkQuizAnswerInput,
  documentQuizAttemptInput,
  documentQuizInput,
  generateDocumentQuizInput,
  quizAttemptInput,
  submitDocumentQuizInput,
  submitQuizInput,
  topicQuizInput,
} from "@/features/practice/schemas/topic-quiz";
import {
  createDocumentQuiz,
  getDocumentPractice,
  getDocumentQuizAttempt,
  submitDocumentQuiz,
} from "@/features/practice/services/document-quiz-service";
import { listQuizAttempts } from "@/features/practice/services/attempts-service";
import {
  completeFlashcardSession,
  createFlashcards,
  getFlashcards,
  updateFlashcards,
} from "@/features/practice/services/flashcard-service";
import {
  getPracticeNote,
  listPracticeNotes,
} from "@/features/practice/services/practice-note-service";
import { checkQuizAnswer } from "@/features/practice/services/quiz-answer-service";
import {
  createTopicQuiz,
  getQuizAttempt,
  getTopicPractice,
  submitTopicQuiz,
} from "@/features/practice/services/topic-quiz-service";
import { createTRPCRouter } from "../init";
import { protectedProcedure } from "../middleware";

const codes = {
  NOT_FOUND: "NOT_FOUND",
  NOT_READY: "PRECONDITION_FAILED",
  NOT_ENOUGH_SOURCE: "UNPROCESSABLE_CONTENT",
  PROVIDER_ERROR: "SERVICE_UNAVAILABLE",
  INVALID_OUTPUT: "BAD_GATEWAY",
  INVALID_ANSWERS: "BAD_REQUEST",
  ATTEMPT_CONFLICT: "CONFLICT",
} as const;

function mapError(error: unknown): never {
  if (error instanceof PracticeError)
    throw new TRPCError({ code: codes[error.code], message: error.message });
  throw error;
}

export const practiceRouter = createTRPCRouter({
  checkAnswer: protectedProcedure
    .input(checkQuizAnswerInput)
    .mutation(({ input, ctx }) =>
      checkQuizAnswer({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  listNotes: protectedProcedure
    .input(
      z.strictObject({
        query: z.string().trim().max(200),
        cursor: z.int().nonnegative().nullish(),
        direction: z.enum(["forward", "backward"]).optional(),
      }),
    )
    .query(({ input, ctx }) =>
      listPracticeNotes({ userId: ctx.user.id, query: input.query, cursor: input.cursor }),
    ),
  note: protectedProcedure
    .input(materialPracticeInput)
    .query(({ input, ctx }) => getPracticeNote({ ...input, userId: ctx.user.id })),
  topic: protectedProcedure
    .input(topicQuizInput)
    .query(({ input, ctx }) => getTopicPractice({ ...input, userId: ctx.user.id }).catch(mapError)),
  generate: protectedProcedure
    .input(topicQuizInput.extend({ regenerate: z.boolean().default(false) }))
    .mutation(({ input, ctx }) =>
      createTopicQuiz({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  submit: protectedProcedure
    .input(submitQuizInput)
    .mutation(({ input, ctx }) =>
      submitTopicQuiz({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  attempt: protectedProcedure
    .input(quizAttemptInput)
    .query(({ input, ctx }) => getQuizAttempt({ ...input, userId: ctx.user.id }).catch(mapError)),

  document: protectedProcedure
    .input(documentQuizInput)
    .query(({ input, ctx }) =>
      getDocumentPractice({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  generateDocumentQuiz: protectedProcedure
    .input(generateDocumentQuizInput)
    .mutation(({ input, ctx }) =>
      createDocumentQuiz({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  submitDocumentQuiz: protectedProcedure
    .input(submitDocumentQuizInput)
    .mutation(({ input, ctx }) =>
      submitDocumentQuiz({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  documentAttempt: protectedProcedure
    .input(documentQuizAttemptInput)
    .query(({ input, ctx }) =>
      getDocumentQuizAttempt({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  attempts: protectedProcedure
    .input(
      z.strictObject({
        materialId: z.uuid().optional(),
        cursor: z.int().nonnegative().nullish(),
      }),
    )
    .query(({ input, ctx }) =>
      listQuizAttempts({
        userId: ctx.user.id,
        materialId: input.materialId,
        cursor: input.cursor,
      }),
    ),

  flashcards: protectedProcedure
    .input(materialPracticeInput)
    .query(({ input, ctx }) => getFlashcards({ ...input, userId: ctx.user.id }).catch(mapError)),
  generateFlashcards: protectedProcedure
    .input(materialPracticeInput.extend({ regenerate: z.boolean().default(false) }))
    .mutation(({ input, ctx }) =>
      createFlashcards({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  updateFlashcards: protectedProcedure
    .input(updateFlashcardsInput)
    .mutation(({ input, ctx }) =>
      updateFlashcards({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
  completeFlashcardSession: protectedProcedure
    .input(completeFlashcardSessionInput)
    .mutation(({ input, ctx }) =>
      completeFlashcardSession({ ...input, userId: ctx.user.id }).catch(mapError),
    ),
});
