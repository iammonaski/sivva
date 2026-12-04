import { beforeEach, describe, expect, it } from "vitest";
import { genai, resetGenai } from "../../../mocks/genai";
import { createQuizQuestion } from "../../../mocks/quiz-fixtures";
import { createGeminiResponse } from "../../../mocks/analysis-fixtures";
import { generateTopicQuiz } from "./gemini-practice";

const source = {
  content: "Photosynthesis converts light into\nchemical energy.",
  pageNumber: 2,
  sectionHeading: null,
};
const input = { topic: "Photosynthesis", sources: [source], previousPrompts: [] };

beforeEach(resetGenai);

describe("Gemini topic quiz generation", () => {
  it("keeps only distinct questions with verified excerpts and uses real citation metadata", async () => {
    const question = createQuizQuestion();
    genai.models.generateContent.mockResolvedValue(
      createGeminiResponse({
        output: {
          questions: [
            question,
            question,
            createQuizQuestion({ prompt: "Unknown source", sourceIndex: 2 }),
            createQuizQuestion({
              prompt: "Fabricated quote",
              sourceQuote: "This phrase does not occur in the notes.",
            }),
            createQuizQuestion({
              prompt: "Duplicate choices",
              choices: ["Energy", " energy ", "Other", "None"],
            }),
          ],
        },
      }),
    );
    await expect(generateTopicQuiz(input)).resolves.toEqual([
      {
        prompt: question.prompt,
        choices: question.choices,
        correctChoice: 0,
        explanation: question.explanation,
        source: { pageNumber: 2, sectionHeading: null, quote: question.sourceQuote },
      },
    ]);
    expect(genai.models.generateContent.mock.calls[0][0].config).toMatchObject({
      responseMimeType: "application/json",
      abortSignal: expect.any(AbortSignal),
    });
  });

  it("rejects a generation that only repeats a previous question", async () => {
    genai.models.generateContent.mockResolvedValue(
      createGeminiResponse({ output: { questions: [createQuizQuestion()] } }),
    );
    await expect(
      generateTopicQuiz({ ...input, previousPrompts: [createQuizQuestion().prompt] }),
    ).rejects.toMatchObject({ code: "INVALID_OUTPUT" });
  });

  it("allows an empty quiz when the model cannot find enough evidence", async () => {
    genai.models.generateContent.mockResolvedValue(
      createGeminiResponse({ output: { questions: [] } }),
    );
    await expect(generateTopicQuiz(input)).resolves.toEqual([]);
  });

  it("rejects malformed output and does not expose upstream errors", async () => {
    genai.models.generateContent.mockResolvedValueOnce(
      createGeminiResponse({ output: { questions: [createQuizQuestion({ correctChoice: 4 })] } }),
    );
    genai.models.generateContent.mockRejectedValueOnce(new Error("internal provider details"));
    await expect(generateTopicQuiz(input)).rejects.toMatchObject({ code: "INVALID_OUTPUT" });
    await expect(generateTopicQuiz(input)).rejects.toMatchObject({
      code: "PROVIDER_ERROR",
      message: expect.not.stringContaining("internal"),
    });
  });
});
