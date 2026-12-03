import { BookOpen, CheckCircle, Lightbulb, ListBullets } from "@phosphor-icons/react";
import { tutorStarterPrompts } from "../schemas/tutor-starters";

export const tutorStarters = [
  {
    command: "summarize",
    label: "Summarize notes",
    description: "Main ideas and takeaways",
    prompt: tutorStarterPrompts.summarize,
    icon: ListBullets,
  },
  {
    command: "explain",
    label: "Explain concept",
    description: "Explain the hardest concept",
    prompt: tutorStarterPrompts.explain,
    icon: Lightbulb,
  },
  {
    command: "quiz",
    label: "Practice question",
    description: "Practice question from notes",
    prompt: tutorStarterPrompts.quiz,
    icon: CheckCircle,
  },
  {
    command: "terms",
    label: "Key definitions",
    description: "Important terms & definitions",
    prompt: tutorStarterPrompts.terms,
    icon: BookOpen,
  },
];
