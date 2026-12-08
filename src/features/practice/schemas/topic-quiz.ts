import { z } from "zod";

export const MAX_QUIZ_QUESTIONS = 40;
export const quizQuestionCountSchema = z.union([
  z.literal(5),
  z.literal(10),
  z.literal(15),
  z.literal(20),
  z.literal(40),
]);
export const quizChoiceSchema = z.number().int().min(0).max(3);

const generatedQuestionSchema = z.object({
  prompt: z.string().trim().min(1).max(400),
  choices: z.array(z.string().trim().min(1).max(280)).length(4),
  correctChoice: quizChoiceSchema,
  explanation: z.string().trim().min(1).max(600),
  sourceIndex: z.number().int().min(1).max(6),
  sourceQuote: z.string().trim().min(12).max(380),
});

export const generatedQuizSchema = z.object({
  questions: z.array(generatedQuestionSchema).max(20),
});

export const topicQuizInput = z.strictObject({ materialId: z.uuid(), topicId: z.uuid() });
export const quizAttemptInput = topicQuizInput.extend({ attemptId: z.uuid() });
export const submitQuizInput = quizAttemptInput.extend({
  quizId: z.uuid(),
  answers: z.array(quizChoiceSchema.nullable()).min(1).max(MAX_QUIZ_QUESTIONS),
});

export const documentQuizInput = z.strictObject({ materialId: z.uuid() });
export const generateDocumentQuizInput = documentQuizInput.extend({
  regenerate: z.boolean().default(false),
  questionCount: quizQuestionCountSchema.default(5),
});
export const checkQuizAnswerInput = documentQuizInput.extend({
  quizId: z.uuid(),
  questionIndex: z
    .int()
    .min(0)
    .max(MAX_QUIZ_QUESTIONS - 1),
  choice: quizChoiceSchema,
});
export const documentQuizAttemptInput = documentQuizInput.extend({ attemptId: z.uuid() });
export const submitDocumentQuizInput = documentQuizAttemptInput.extend({
  quizId: z.uuid(),
  answers: z.array(quizChoiceSchema.nullable()).min(1).max(MAX_QUIZ_QUESTIONS),
});

export type QuizQuestion = Omit<
  z.infer<typeof generatedQuestionSchema>,
  "sourceIndex" | "sourceQuote"
> & {
  source: { pageNumber: number | null; sectionHeading: string | null; quote: string };
};
