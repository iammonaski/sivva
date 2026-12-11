"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowsClockwise, Play } from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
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

type QuizView =
  | { kind: "home" }
  | { kind: "quiz"; quiz: QuizData; attemptId: string }
  | { kind: "review"; attemptId: string };

/** Whole-document quiz workflow with attempt history and answer review. */
export function DocumentPractice({
  materialId,
  onSource,
  session,
  controls,
  onBackToSetup,
}: {
  materialId: string;
  onSource: (source: SourceReference) => void;
  session?: QuizSessionOptions;
  controls?: ReactNode;
  onBackToSetup?: () => void;
}) {
  const utils = trpc.useUtils();
  const scope = { materialId };
  const [view, setView] = useState<QuizView>({ kind: "home" });
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const launchButton = useRef<HTMLButtonElement>(null);
  const autoStartHandled = useRef(false);

  function exit() {
    generate.reset();
    submit.reset();
    setView({ kind: "home" });
  }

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
  const activityLabel = session?.mode === "test" ? "test" : "quiz";
  const requestedQuestionCount = session?.mode === "test" ? (session.questionCount ?? 20) : 5;

  useEffect(() => {
    if (!session?.autoStart || practice.isPending || autoStartHandled.current) return;
    autoStartHandled.current = true;
    if (practice.error) return;
    if (savedQuiz?.questions.length === (session.questionCount ?? 5)) start(savedQuiz);
    else generate.mutate({ ...scope, questionCount: session.questionCount ?? 5 });
  }, [
    generate,
    practice.error,
    practice.isPending,
    savedQuiz,
    scope,
    session?.autoStart,
    session?.questionCount,
  ]);

  function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (view.kind !== "quiz" || busy) return;
    const choices = view.quiz.questions.map((_, index) => answers[index] ?? null);
    submit.mutate({
      materialId,
      quizId: view.quiz.id,
      attemptId: view.attemptId,
      answers: choices,
    });
  }

  return (
    <section aria-labelledby="document-quiz-heading" className="space-y-5">
      <div className={session ? "contents" : "flex flex-wrap items-center justify-between gap-2"}>
        <h2
          id="document-quiz-heading"
          ref={heading}
          tabIndex={-1}
          className={session ? "sr-only" : "text-lg font-medium tracking-tight"}
        >
          {view.kind === "review" ? "Document quiz review" : "Document quiz"}
        </h2>
        {view.kind !== "home" && (!session || (view.kind === "review" && !result)) && (
          <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={exit}>
            <ArrowLeft aria-hidden="true" />
            Back to practice
          </Button>
        )}
        {session?.mode === "test" && generate.error && view.kind === "home" && onBackToSetup && (
          <Button type="button" variant="outline" size="sm" onClick={onBackToSetup}>
            Adjust test
          </Button>
        )}
      </div>

      {generate.error && (
        <p role="alert" className="text-sm text-muted-foreground">
          {generate.error.message}
        </p>
      )}

      {generate.isPending ? (
        <PracticeGeneratingLoader
          title={
            session?.mode === "test"
              ? `Preparing your ${requestedQuestionCount}-question test`
              : "Crafting your quiz"
          }
          description="Selecting key concepts, writing questions, and linking source references from your note."
          label={session?.mode === "test" ? "Building test" : "Generating questions"}
        />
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
        ) : session ? (
          <div className="space-y-6 sm:space-y-7">
            <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between lg:min-h-[102px]">
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-2xl font-medium tracking-tight sm:text-[32px] sm:leading-10">
                  Entire note
                </h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  {savedQuiz
                    ? `${savedQuiz.questions.length} ${savedQuiz.questions.length === 1 ? "question" : "questions"} ready · ${
                        session.mode === "test"
                          ? "Work independently and get your score at the end."
                          : "Test your knowledge and track your progress."
                      }`
                    : session?.mode === "test"
                      ? `Prepare ${requestedQuestionCount} questions from across your note. The timer starts after preparation.`
                      : "Generate up to five questions from across your note."}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center">
                <Button
                  ref={launchButton}
                  type="button"
                  className="w-full sm:w-auto"
                  onClick={() =>
                    savedQuiz?.questions.length === requestedQuestionCount
                      ? start(savedQuiz)
                      : generate.mutate({ ...scope, questionCount: requestedQuestionCount })
                  }
                >
                  <Play weight="fill" aria-hidden="true" />
                  {savedQuiz?.questions.length === requestedQuestionCount
                    ? `Start ${activityLabel}`
                    : session?.mode === "test"
                      ? `Prepare & start ${activityLabel}`
                      : `Generate & start ${activityLabel}`}
                </Button>
                {savedQuiz && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() =>
                      generate.mutate({
                        ...scope,
                        regenerate: true,
                        questionCount: requestedQuestionCount,
                      })
                    }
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
              totalAttempts={summary?.totalAttempts ?? history.length}
              bestPercent={summary?.bestPercent ?? null}
              allAttemptsHref={`/practice/attempts?from=${encodeURIComponent(materialId)}`}
              onReview={(attemptId) => setView({ kind: "review", attemptId })}
            />
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-6 text-muted-foreground">
              Answer up to five questions from across your notes, then review explanations and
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
                ref={launchButton}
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
          namePrefix="document-quiz"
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
