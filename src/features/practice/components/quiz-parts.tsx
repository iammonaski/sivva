"use client";

import type { FormEvent } from "react";
import { ArrowSquareOut } from "@phosphor-icons/react";
import type { inferRouterOutputs } from "@trpc/server";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { SourceReference } from "@/features/materials/client/study-location";
import type { AppRouter } from "@/server/trpc/routers/_app";

export type QuizData = NonNullable<inferRouterOutputs<AppRouter>["practice"]["topic"]["quiz"]>;
export type QuizAttemptSummary =
  inferRouterOutputs<AppRouter>["practice"]["topic"]["attempts"][number];
export type QuizAttemptDetail = inferRouterOutputs<AppRouter>["practice"]["attempt"];

/** Render the multiple-choice quiz form and submit controls. */
export function QuizForm({
  questions,
  answers,
  busy,
  submitting,
  error,
  namePrefix = "quiz",
  onAnswer,
  onSubmit,
}: {
  questions: QuizData["questions"];
  answers: Record<number, number>;
  busy: boolean;
  submitting: boolean;
  error?: string | null;
  namePrefix?: string;
  onAnswer: (questionIndex: number, choiceIndex: number) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-5" aria-busy={submitting}>
      {questions.map(({ prompt, choices }, index) => (
        <fieldset
          key={index}
          disabled={submitting}
          className="min-w-0 space-y-2 border-b border-border pb-4"
        >
          <legend className="mb-2 text-base font-medium wrap-anywhere">
            {index + 1}. {prompt}
          </legend>
          {choices.map((choice, option) => (
            <label
              key={option}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-md border border-border px-3 py-2.5 text-sm leading-5 has-[:checked]:border-primary/70 has-[:checked]:bg-accent/70 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                className="mt-0.5 size-4 shrink-0 accent-primary"
                name={`${namePrefix}-${index}`}
                checked={answers[index] === option}
                onChange={() => onAnswer(index, option)}
                required
              />
              <span className="min-w-0 wrap-anywhere">{choice}</span>
            </label>
          ))}
        </fieldset>
      ))}
      {error && (
        <p role="alert" className="text-sm text-muted-foreground">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy || Object.keys(answers).length !== questions.length}>
          {submitting ? "Submitting…" : "Submit answers"}
        </Button>
        <p className="text-xs text-muted-foreground">
          {Object.keys(answers).length} of {questions.length} answered
        </p>
      </div>
    </form>
  );
}

/** Render the graded quiz review with answer explanations and source citations. */
export function QuizReview({
  result,
  busy,
  onSource,
  onRetry,
  onRegenerate,
}: {
  result: QuizAttemptDetail;
  busy: boolean;
  onSource: (source: SourceReference) => void;
  onRetry: () => void;
  onRegenerate: () => void;
}) {
  return (
    <div className="space-y-4">
      <p
        role="status"
        className="rounded-md bg-accent px-4 py-3 text-base font-medium text-accent-foreground"
      >
        {result.score} of {result.total} correct
      </p>
      <ol className="divide-y divide-border border-y border-border">
        {result.questions.map(
          ({ prompt, choices, selectedChoice, correctChoice, explanation, source }, index) => {
            const correct = selectedChoice === correctChoice;
            const page = source.pageNumber ?? undefined;
            const heading = source.sectionHeading ?? undefined;
            return (
              <li key={index} className="space-y-2 py-4 text-sm leading-6 wrap-anywhere">
                <h4 className="font-medium">
                  {index + 1}. {prompt}
                </h4>
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {correct ? "Correct" : "Incorrect"}:
                  </span>{" "}
                  {choices[selectedChoice]}
                </p>
                {!correct && (
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Correct answer:</span>{" "}
                    {choices[correctChoice]}
                  </p>
                )}
                <p>{explanation}</p>
                <blockquote className="border-l-2 border-border pl-3 text-muted-foreground">
                  {source.quote}
                </blockquote>
                {(page || heading) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onSource({ page, heading })}
                    className="h-auto min-h-11 max-w-full justify-start py-2 text-left whitespace-normal md:min-h-8"
                  >
                    <ArrowSquareOut aria-hidden="true" />
                    <span className="min-w-0 wrap-anywhere">
                      {page ? `View page ${page}` : `View ${heading}`}
                    </span>
                  </Button>
                )}
              </li>
            );
          },
        )}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={onRetry}>
          Retry quiz
        </Button>
        <Button type="button" variant="outline" disabled={busy} onClick={onRegenerate}>
          Generate a new quiz
        </Button>
      </div>
    </div>
  );
}

/** Render recent quiz attempts with links to review each attempt. */
export function AttemptHistory({
  attempts,
  onReview,
}: {
  attempts: QuizAttemptSummary[];
  onReview: (attemptId: string) => void;
}) {
  if (!attempts.length) return null;
  return (
    <div>
      <h4 className="mb-2 text-sm font-medium">Recent attempts</h4>
      <ul className="divide-y divide-border border-y border-border">
        {attempts.map((attempt) => (
          <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-x-3 py-1">
            <p className="text-sm">
              {attempt.score} of {attempt.total} correct{" "}
              <span className="ml-1 text-xs text-muted-foreground">
                {attempt.createdAt.toLocaleDateString()}
              </span>
            </p>
            <Button type="button" variant="ghost" size="sm" onClick={() => onReview(attempt.id)}>
              Review attempt
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Loading skeleton for practice panels. */
export function PracticeSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-2">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
