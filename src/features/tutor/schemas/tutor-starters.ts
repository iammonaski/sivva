export const tutorStarterPrompts = {
  summarize: "Summarize the main ideas and key takeaways in these notes.",
  explain: "Explain the hardest concept in these notes in simple terms.",
  quiz: "Ask me a practice question based on these notes to test my understanding.",
  terms: "List the most important terms and definitions from these notes.",
};

const starterQuestions = new Set(
  Object.values(tutorStarterPrompts).map((question) => question.toLowerCase()),
);

export function isDocumentWideStarter(question: string) {
  return starterQuestions.has(question.trim().toLowerCase());
}
