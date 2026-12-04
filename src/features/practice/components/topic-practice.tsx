"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowSquareOut, ListChecks } from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { ErrorState } from "@/components/shared/error-state";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { SourceReference } from "@/features/materials/client/study-location";
import { trpc } from "@/lib/trpc/client";
import type { AppRouter } from "@/server/trpc/routers/_app";

type Quiz = NonNullable<inferRouterOutputs<AppRouter>["practice"]["topic"]["quiz"]>;
type View =
  | { kind: "home" }
  | { kind: "quiz"; quiz: Quiz; attemptId: string }
  | { kind: "review"; attemptId: string };

export function TopicPractice({
  materialId,
  topicId,
  onSource,
}: {
  materialId: string;
  topicId: string;
  onSource: (source: SourceReference) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return open ? (
    <PracticePanel
      materialId={materialId}
      topicId={topicId}
      onSource={onSource}
      onClose={() => {
        setOpen(false);
        requestAnimationFrame(() => trigger.current?.focus());
      }}
    />
  ) : (
    <Button ref={trigger} type="button" onClick={() => setOpen(true)}>
      <ListChecks aria-hidden="true" />
      Practice this topic
    </Button>
  );
}

function PracticePanel({
  materialId,
  topicId,
  onSource,
  onClose,
}: {
  materialId: string;
  topicId: string;
  onSource: (source: SourceReference) => void;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const scope = { materialId, topicId };
  const [view, setView] = useState<View>({ kind: "home" });
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [view.kind]);

  const practice = trpc.practice.topic.useQuery(scope);
  const review = trpc.practice.attempt.useQuery(
    view.kind === "review" ? { ...scope, attemptId: view.attemptId } : skipToken,
  );
  const start = (quiz: Quiz) => {
    setAnswers({});
    setView({ kind: "quiz", quiz, attemptId: crypto.randomUUID() });
  };
  const generate = trpc.practice.generate.useMutation({
    onSuccess(quiz) {
      utils.practice.topic.setData(scope, (previous) => previous && { ...previous, quiz });
      start(quiz);
    },
  });
  const submit = trpc.practice.submit.useMutation({
    onSuccess(result) {
      utils.practice.attempt.setData({ ...scope, attemptId: result.id }, result);
      setView({ kind: "review", attemptId: result.id });
      void utils.practice.topic.invalidate(scope);
    },
  });
  const busy = generate.isPending || submit.isPending;
  const history = practice.data?.attempts ?? [];
  const savedQuiz = practice.data?.quiz;
  const result = review.data;

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.kind !== "quiz" || busy) return;
    const choices = view.quiz.questions.map((_, index) => answers[index]);
    if (choices.some((choice) => choice === undefined)) return;
    submit.mutate({ ...scope, quizId: view.quiz.id, attemptId: view.attemptId, answers: choices });
  }

  return (
    <section
      aria-labelledby="topic-practice-heading"
      className="space-y-5 border-y border-border py-5 sm:py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3
          id="topic-practice-heading"
          ref={heading}
          tabIndex={-1}
          className="text-lg font-medium tracking-tight"
        >
          {view.kind === "quiz"
            ? "Topic quiz"
            : view.kind === "review"
              ? "Quiz review"
              : "Practice this topic"}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() => {
            generate.reset();
            submit.reset();
            if (view.kind === "home") onClose();
            else setView({ kind: "home" });
          }}
        >
          <ArrowLeft aria-hidden="true" />
          {view.kind === "home" ? "Back to topic" : "Back to practice"}
        </Button>
      </div>

      {generate.error && (
        <ErrorState
          variant="inline"
          title="The quiz couldn’t be generated"
          description={
            generate.error.data?.code === "UNPROCESSABLE_CONTENT"
              ? "There isn’t enough information in the notes for a quiz. Try practicing another topic."
              : generate.error.data?.code === "PRECONDITION_FAILED"
                ? "Wait until the study notes are ready, then try generating the quiz again."
                : "Try generating the quiz again in a moment, or go back to your notes."
          }
        />
      )}
      {generate.isPending ? (
        <PracticeSkeleton label="Generating topic quiz" />
      ) : view.kind === "home" ? (
        practice.isLoading ? (
          <PracticeSkeleton label="Loading topic practice" />
        ) : practice.error || (practice.isPaused && !practice.data) ? (
          <QueryErrorState
            variant="inline"
            title="Practice couldn’t load"
            error={practice.error}
            refetch={practice.refetch}
            fetchStatus={practice.fetchStatus}
            retryLabel="Retry practice"
          />
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-6 text-muted-foreground">
              Answer up to five questions from your notes, then review what you missed.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => (savedQuiz ? start(savedQuiz) : generate.mutate(scope))}
              >
                {savedQuiz ? "Take saved quiz" : "Generate quiz"}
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
            {history.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-medium">Recent attempts</h4>
                <ul className="divide-y divide-border border-y border-border">
                  {history.map((attempt) => (
                    <li
                      key={attempt.id}
                      className="flex flex-wrap items-center justify-between gap-x-3 py-1"
                    >
                      <p className="text-sm">
                        {attempt.score} of {attempt.total} correct{" "}
                        <span className="ml-1 text-xs text-muted-foreground">
                          {attempt.createdAt.toLocaleDateString()}
                        </span>
                      </p>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setView({ kind: "review", attemptId: attempt.id })}
                      >
                        Review attempt
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )
      ) : view.kind === "quiz" ? (
        <form onSubmit={submitAnswers} className="space-y-5" aria-busy={submit.isPending}>
          {view.quiz.questions.map(({ prompt, choices }, index) => (
            <fieldset
              key={index}
              disabled={submit.isPending}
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
                    name={`quiz-${index}`}
                    checked={answers[index] === option}
                    onChange={() => setAnswers((previous) => ({ ...previous, [index]: option }))}
                    required
                  />
                  <span className="min-w-0 wrap-anywhere">{choice}</span>
                </label>
              ))}
            </fieldset>
          ))}
          {submit.error && (
            <ErrorState
              variant="inline"
              title="Your answers couldn’t be submitted"
              description={
                submit.error.data?.code === "CONFLICT"
                  ? "This attempt was already submitted. Go back to practice to review it or start a new attempt."
                  : submit.error.data?.code === "UNAUTHORIZED"
                    ? "Sign in again to submit answers. This attempt will need to be restarted."
                    : "Your answers are still selected. Check them and try submitting again."
              }
            />
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              disabled={busy || Object.keys(answers).length !== view.quiz.questions.length}
            >
              {submit.isPending ? "Submitting…" : "Submit answers"}
            </Button>
            <p className="text-xs text-muted-foreground">
              {Object.keys(answers).length} of {view.quiz.questions.length} answered
            </p>
          </div>
        </form>
      ) : result ? (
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
            <Button
              type="button"
              onClick={() => {
                generate.reset();
                submit.reset();
                start({
                  id: result.quizId,
                  questions: result.questions.map(({ prompt, choices }) => ({ prompt, choices })),
                });
              }}
            >
              Retry quiz
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => generate.mutate({ ...scope, regenerate: true })}
            >
              Generate a new quiz
            </Button>
          </div>
        </div>
      ) : review.error || review.isPaused ? (
        <QueryErrorState
          variant="inline"
          title="The quiz review couldn’t load"
          error={review.error}
          refetch={review.refetch}
          fetchStatus={review.fetchStatus}
          retryLabel="Retry quiz review"
        />
      ) : (
        <PracticeSkeleton label="Loading quiz review" />
      )}
    </section>
  );
}

function PracticeSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-2">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  );
}
