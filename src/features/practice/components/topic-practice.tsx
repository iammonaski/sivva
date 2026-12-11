"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowsClockwise, ListChecks, Play } from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/shared/error-state";
import { QueryErrorState } from "@/components/shared/query-error-state";
import type { SourceReference } from "@/features/materials/client/study-location";
import { trpc } from "@/lib/trpc/client";
import {
  AttemptHistory,
  PracticeGeneratingLoader,
  PracticeSkeleton,
  QuizForm,
  QuizHistoryPanel,
  type QuizData,
  type QuizSessionOptions,
} from "./quiz-parts";
import { QuizReview } from "./session-review";

type View =
  | { kind: "home" }
  | { kind: "quiz"; quiz: QuizData; attemptId: string }
  | { kind: "review"; attemptId: string };

export function TopicPractice({
  materialId,
  topicId,
  topicTitle,
  onSource,
  defaultOpen = false,
  session,
  controls,
}: {
  materialId: string;
  topicId: string;
  topicTitle?: string;
  onSource: (source: SourceReference) => void;
  defaultOpen?: boolean;
  session?: QuizSessionOptions;
  controls?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const trigger = useRef<HTMLButtonElement>(null);
  return open ? (
    <PracticePanel
      materialId={materialId}
      topicId={topicId}
      topicTitle={topicTitle}
      onSource={onSource}
      canClose={!defaultOpen}
      session={session}
      controls={controls}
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
  topicTitle,
  onSource,
  canClose = true,
  session,
  controls,
  onClose,
}: {
  materialId: string;
  topicId: string;
  topicTitle?: string;
  onSource: (source: SourceReference) => void;
  canClose?: boolean;
  session?: QuizSessionOptions;
  controls?: ReactNode;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const scope = { materialId, topicId };
  const [view, setView] = useState<View>({ kind: "home" });
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const launchButton = useRef<HTMLButtonElement>(null);
  const autoStartHandled = useRef(false);

  function exit() {
    generate.reset();
    submit.reset();
    setView({ kind: "home" });
  }

  const hasSessionOptions = Boolean(session);
  useEffect(() => {
    if (!hasSessionOptions && (view.kind === "quiz" || (view.kind === "home" && canClose))) {
      heading.current?.focus();
    }
  }, [canClose, hasSessionOptions, view.kind]);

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
  const activityLabel = session?.mode === "test" ? "test" : "quiz";

  useEffect(() => {
    if (!session?.autoStart || practice.isPending || autoStartHandled.current) return;
    autoStartHandled.current = true;
    if (practice.error) return;
    if (savedQuiz) start(savedQuiz);
    else generate.mutate(scope);
  }, [
    generate,
    practice.error,
    practice.isPending,
    savedQuiz,
    session?.autoStart,
    topicId,
    materialId,
  ]);

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.kind !== "quiz" || busy) return;
    const choices = view.quiz.questions.map((_, index) => answers[index] ?? null);
    submit.mutate({ ...scope, quizId: view.quiz.id, attemptId: view.attemptId, answers: choices });
  }

  return (
    <section
      aria-labelledby="topic-practice-heading"
      className={session ? "space-y-5" : "space-y-5 border-y border-border py-5 sm:py-6"}
    >
      <div className={session ? "contents" : "flex flex-wrap items-center justify-between gap-2"}>
        <h3
          id="topic-practice-heading"
          ref={heading}
          tabIndex={-1}
          className={session ? "sr-only" : "text-lg font-medium tracking-tight"}
        >
          {view.kind === "quiz"
            ? "Topic quiz"
            : view.kind === "review"
              ? "Quiz review"
              : "Practice this topic"}
        </h3>
        {(canClose ||
          (view.kind !== "home" && (!session || (view.kind === "review" && !result)))) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              if (view.kind === "home") onClose();
              else exit();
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
        <PracticeGeneratingLoader
          title="Crafting your topic quiz"
          description={
            topicTitle
              ? `Pulling focused questions and explanations for ${topicTitle}.`
              : "Pulling focused questions and explanations from your notes."
          }
          label="Generating questions"
        />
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
        ) : session ? (
          <div className="space-y-6 sm:space-y-7">
            <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between lg:min-h-[102px]">
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-2xl font-medium tracking-tight wrap-anywhere sm:text-[32px] sm:leading-10">
                  {topicTitle ?? "Topic practice"}
                </h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  {savedQuiz
                    ? `${savedQuiz.questions.length} ${savedQuiz.questions.length === 1 ? "question" : "questions"} ready · ${
                        session.mode === "test"
                          ? "Work independently and get your score at the end."
                          : "Test your knowledge and track your progress."
                      }`
                    : "Generate up to five questions on this topic."}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  ref={launchButton}
                  type="button"
                  className="w-full sm:w-auto"
                  onClick={() => (savedQuiz ? start(savedQuiz) : generate.mutate(scope))}
                >
                  <Play weight="fill" aria-hidden="true" />
                  {savedQuiz ? `Start ${activityLabel}` : `Generate & start ${activityLabel}`}
                </Button>
                {savedQuiz && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => generate.mutate({ ...scope, regenerate: true })}
                  >
                    <ArrowsClockwise aria-hidden="true" />
                    New questions
                  </Button>
                )}
              </div>
            </div>

            {controls}

            <QuizHistoryPanel
              attempts={history}
              totalAttempts={history.length}
              bestPercent={
                history.length > 0
                  ? Math.max(...history.map((a) => Math.round((a.score / a.total) * 100)))
                  : null
              }
              allAttemptsHref={`/practice/attempts?from=${encodeURIComponent(materialId)}`}
              onReview={(attemptId) => setView({ kind: "review", attemptId })}
            />
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-6 text-muted-foreground">
              Answer up to five questions from your notes, then review what you missed.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                ref={launchButton}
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
          key={view.attemptId}
          materialId={materialId}
          quizId={view.quiz.id}
          onExit={exit}
          returnFocusRef={session ? launchButton : heading}
          session={session}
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
          onExit={exit}
          returnFocusRef={session ? launchButton : heading}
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
          onRegenerate={() => {
            exit();
            generate.mutate({ ...scope, regenerate: true });
          }}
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
