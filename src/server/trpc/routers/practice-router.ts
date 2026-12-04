import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { PracticeError } from "@/features/practice/practice-error";
import {
  quizAttemptInput,
  submitQuizInput,
  topicQuizInput,
} from "@/features/practice/schemas/topic-quiz";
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
});
