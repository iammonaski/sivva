export function createQuizQuestion(overrides = {}) {
  return {
    prompt: "What does photosynthesis produce from light?",
    choices: ["Chemical energy", "Sound", "Heat only", "Electricity"],
    correctChoice: 0,
    explanation:
      "The notes say that light is converted into chemical energy, not sound, heat alone, or electricity.",
    sourceIndex: 1,
    sourceQuote: "Photosynthesis converts light into chemical energy.",
    ...overrides,
  };
}
