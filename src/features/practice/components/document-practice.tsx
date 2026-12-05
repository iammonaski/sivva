"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import type { SourceReference } from "@/features/materials/client/study-location";
import { trpc } from "@/lib/trpc/client";
import {
  AttemptHistory,
  PracticeSkeleton,
  QuizForm,
  QuizReview,
  type QuizData,
} from "./quiz-parts";

type QuizView =
  | { kind: "home" }
  | { kind: "quiz"; quiz: QuizData; attemptId: string }
  | { kind: "review"; attemptId: string };

/** Whole-document quiz workflow with attempt history and answer review. */
export function DocumentPractice({
  materialId,
  onSource,
}: {
  materialId: string;
  onSource: (source: SourceReference) => void;
}) {
  const utils = trpc.useUtils();
  const scope = { materialId };
  const [view, setView] = useState<QuizView>({ kind: "home" });
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const practice = trpc.practice.document.useQuery(scope);
  const review = trpc.practice.documentAttempt.useQuery(
    view.kind === "review" ? { materialId, attemptId: view.attemptId } : skipToken,
  );

  const start = (quiz: QuizData) => {
    setAnswers({});
    setView({ kind: "quiz", quiz, attemptId: crypto.randomUUID() });
  };

  const generate = trpc.practice.generateDocumentQuiz.useMutation({
    onSuccess(quiz) {
      utils.practice.document.setData(scope, (previous) => previous && { ...previous, quiz });
      start(quiz);
    },
  });

  const submit = trpc.practice.submitDocumentQuiz.useMutation({
    onSuccess(result) {
      utils.practice.documentAttempt.setData({ materialId, attemptId: result.id }, result);
      setView({ kind: "review", attemptId: result.id });
      void utils.practice.document.invalidate(scope);
    },
  });

  const busy = generate.isPending || submit.isPending;
  const savedQuiz = practice.data?.quiz;
  const history = practice.data?.attempts ?? [];
  const summary = practice.data?.summary;
  const result = review.data;

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.kind !== "quiz" || busy) return;
    const choices = view.quiz.questions.map((_, index) => answers[index]);
    if (choices.some((choice) => choice === undefined)) return;
    submit.mutate({
      materialId,
      quizId: view.quiz.id,
      attemptId: view.attemptId,
      answers: choices,
    });
  }

  return (
    <section aria-labelledby="document-quiz-heading" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="document-quiz-heading" className="text-lg font-medium tracking-tight">
          {view.kind === "review" ? "Document quiz review" : "Document quiz"}
        </h2>
        {view.kind !== "home" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              generate.reset();
              submit.reset();
              setView({ kind: "home" });
            }}
          >
            <ArrowLeft aria-hidden="true" />
            Back to practice
          </Button>
        )}
      </div>

      {generate.error && (
        <p role="alert" className="text-sm text-muted-foreground">
          {generate.error.message}
        </p>
      )}

      {generate.isPending ? (
        <PracticeSkeleton label="Generating document quiz" />
      ) : view.kind === "home" ? (
        practice.isPending ? (
          <PracticeSkeleton label="Loading document quiz" />
        ) : practice.error ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-muted-foreground">
              {practice.error.message}
            </p>
            <Button type="button" variant="outline" onClick={() => void practice.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-6 text-muted-foreground">
              Answer up to five questions drawn from across your notes, then review explanations and
              source references.
            </p>
            {summary && summary.totalAttempts > 0 && (
              <p className="text-sm text-muted-foreground">
                {summary.totalAttempts} {summary.totalAttempts === 1 ? "quiz" : "quizzes"}{" "}
                completed.
                {summary.bestPercent !== null && ` Best score: ${summary.bestPercent}%.`}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => (savedQuiz ? start(savedQuiz) : generate.mutate(scope))}
              >
                {savedQuiz ? "Take saved quiz" : "Generate document quiz"}
              </Button>
              {savedQuiz && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => generate.mutate({ ...scope, regenerate: true })}
                >
                  Generate a new quiz
                </Button>
              )}
            </div>
            <AttemptHistory
              attempts={history}
              onReview={(attemptId) => setView({ kind: "review", attemptId })}
            />
          </div>
        )
      ) : view.kind === "quiz" ? (
        <QuizForm
          questions={view.quiz.questions}
          answers={answers}
          busy={busy}
          submitting={submit.isPending}
          error={submit.error?.message}
          namePrefix="document-quiz"
          onAnswer={(questionIndex, choiceIndex) =>
            setAnswers((previous) => ({ ...previous, [questionIndex]: choiceIndex }))
          }
          onSubmit={submitAnswers}
        />
      ) : result ? (
        <QuizReview
          result={result}
          busy={busy}
          onSource={onSource}
          onRetry={() => {
            generate.reset();
            submit.reset();
            start({
              id: result.quizId,
              questions: result.questions.map(({ prompt, choices }) => ({ prompt, choices })),
            });
          }}
          onRegenerate={() => generate.mutate({ ...scope, regenerate: true })}
        />
      ) : review.error ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-muted-foreground">
            {review.error.message}
          </p>
          <Button type="button" variant="outline" onClick={() => void review.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <PracticeSkeleton label="Loading quiz review" />
      )}
    </section>
  );
}
