"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ListChecks } from "@phosphor-icons/react";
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

type View =
  | { kind: "home" }
  | { kind: "quiz"; quiz: QuizData; attemptId: string }
  | { kind: "review"; attemptId: string };

export function TopicPractice({
  materialId,
  topicId,
  onSource,
  defaultOpen = false,
}: {
  materialId: string;
  topicId: string;
  onSource: (source: SourceReference) => void;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  return open ? (
    <PracticePanel
      materialId={materialId}
      topicId={topicId}
      onSource={onSource}
      canClose={!defaultOpen}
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
  canClose = true,
  onClose,
}: {
  materialId: string;
  topicId: string;
  onSource: (source: SourceReference) => void;
  canClose?: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const scope = { materialId, topicId };
  const [view, setView] = useState<View>({ kind: "home" });
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (canClose || view.kind !== "home") heading.current?.focus();
  }, [canClose, view.kind]);

  const practice = trpc.practice.topic.useQuery(scope);
  const review = trpc.practice.attempt.useQuery(
    view.kind === "review" ? { ...scope, attemptId: view.attemptId } : skipToken,
  );
  const start = (quiz: QuizData) => {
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
      void utils.practice.document.invalidate({ materialId });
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
        {(view.kind !== "home" || canClose) && (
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
        )}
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
          namePrefix={`topic-quiz-${topicId}`}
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
