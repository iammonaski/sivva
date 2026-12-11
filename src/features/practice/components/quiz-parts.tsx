"use client";

import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChartBar,
  Check,
  CheckCircle,
  ClockCounterClockwise,
  Flag,
  SquaresFour,
  Target,
  Trophy,
  X,
} from "@phosphor-icons/react";
import type { inferRouterOutputs } from "@trpc/server";
import { Popover } from "radix-ui";
import { LatticeLoader } from "@/components/shared/lattice-loader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AppRouter } from "@/server/trpc/routers/_app";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import { PracticeSession } from "./practice-session";

export type QuizData = NonNullable<inferRouterOutputs<AppRouter>["practice"]["topic"]["quiz"]>;
export type QuizAttemptSummary =
  inferRouterOutputs<AppRouter>["practice"]["topic"]["attempts"][number];
export type QuizAttemptDetail = inferRouterOutputs<AppRouter>["practice"]["attempt"];
export type QuizSessionOptions = {
  mode: "quiz" | "test";
  timed: boolean;
  autoStart?: boolean;
  timeLimitMinutes?: number | null;
  questionCount?: 5 | 10 | 15 | 20 | 40;
};

/** Render the multiple-choice quiz form and submit controls. */
export function QuizForm({
  materialId,
  quizId,
  onExit,
  returnFocusRef,
  session,
  questions,
  answers,
  busy,
  submitting,
  error,
  namePrefix = "quiz",
  onAnswer,
  onSubmit,
}: {
  materialId: string;
  quizId: string;
  onExit: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
  session?: QuizSessionOptions;
  questions: QuizData["questions"];
  answers: Record<number, number>;
  busy: boolean;
  submitting: boolean;
  error?: string | null;
  namePrefix?: string;
  onAnswer: (questionIndex: number, choiceIndex: number) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [mode, setMode] = useState<"quiz" | "test">(session?.mode ?? "quiz");
  const [started, setStarted] = useState(Boolean(session));
  const [timed, setTimed] = useState(
    session?.mode === "test" ? session.timeLimitMinutes != null : (session?.timed ?? false),
  );
  const [elapsed, setElapsed] = useState(0);
  const [remaining, setRemaining] = useState(
    session?.timeLimitMinutes ? session.timeLimitMinutes * 60 : null,
  );
  const [index, setIndex] = useState(0);
  const [flags, setFlags] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<
    Record<number, inferRouterOutputs<AppRouter>["practice"]["checkAnswer"]>
  >({});
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const timeExpiredRef = useRef(false);
  const check = trpc.practice.checkAnswer.useMutation();
  const heading = useRef<HTMLHeadingElement>(null);
  const formId = `${namePrefix}-form`;

  function goToQuestion(nextIndex: number) {
    if (nextIndex === index) return;
    check.reset();
    setIndex(nextIndex);
  }

  useEffect(() => {
    heading.current?.focus();
  }, [index]);
  useEffect(() => {
    if (!started || (!timed && remaining === null) || timeExpiredRef.current) return;
    const startedAt = Date.now();
    const limitSeconds = session?.mode === "test" ? (session.timeLimitMinutes ?? null) : null;
    const deadline = limitSeconds === null ? null : startedAt + limitSeconds * 60_000;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setElapsed(Math.floor((now - startedAt) / 1000));
      if (deadline === null) return;
      const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
      setRemaining(secondsLeft);
      if (secondsLeft === 0) {
        timeExpiredRef.current = true;
        window.clearInterval(interval);
        requestAnimationFrame(() => formRef.current?.requestSubmit());
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [session?.mode, session?.timeLimitMinutes, started, timed]);
  const question = questions[index];
  const checked = feedback[index];
  const answered = Object.keys(answers).length;
  const progress = mode === "quiz" ? Object.keys(feedback).length : answered;
  const progressLabel = mode === "quiz" ? "checked" : "answered";
  const complete = progress === questions.length;
  const firstUnanswered = questions.findIndex((_, step) => answers[step] === undefined);
  if (!started)
    return (
      <div className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div>
          <h3 className="text-lg font-medium">Make room to focus</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {questions.length} questions from your notes. Choose how you want to practice.
          </p>
        </div>
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="sr-only">Practice mode</legend>
          {(["quiz", "test"] as const).map((value) => (
            <label
              key={value}
              className="cursor-pointer rounded-lg border border-border p-4 has-[:checked]:border-primary has-[:checked]:bg-accent/50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
            >
              <input
                type="radio"
                name={`${namePrefix}-mode`}
                checked={mode === value}
                onChange={() => setMode(value)}
                className="mr-2 accent-primary"
              />
              <span className="font-medium">
                {value === "quiz" ? "Guided quiz" : "Test yourself"}
              </span>
              <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                {value === "quiz"
                  ? "Check each answer and learn from explanations as you go."
                  : "Move freely, flag questions, and see your results after submitting."}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={timed}
            onChange={(event) => setTimed(event.target.checked)}
            className="size-4 accent-primary"
          />
          Show elapsed time (no time limit)
        </label>
        <Button onClick={() => setStarted(true)}>Start {mode === "quiz" ? "quiz" : "test"}</Button>
      </div>
    );
  const activeTimer =
    remaining !== null ? (
      <span
        role="timer"
        aria-label="Time remaining"
        className={cn(
          "rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium tabular-nums",
          remaining <= 60 && "border-destructive/40 bg-destructive/10 text-destructive",
        )}
      >
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
      </span>
    ) : timed ? (
      <span
        role="timer"
        aria-label="Elapsed time"
        className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums"
      >
        {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")}
      </span>
    ) : null;

  const isFlagged = flags.includes(index);
  const progressPercent =
    questions.length > 0 ? Math.round((progress / questions.length) * 100) : 0;

  return (
    <PracticeSession
      title={mode === "quiz" ? "Guided quiz" : "Test mode"}
      description={
        mode === "quiz" ? "Check each answer as you go." : "Answers stay editable until you submit."
      }
      onExit={onExit}
      busy={busy || check.isPending}
      initialFocusRef={heading}
      returnFocusRef={returnFocusRef}
      headerMeta={
        <>
          {activeTimer}
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {index + 1} / {questions.length}
          </span>
        </>
      }
      topProgress={
        <div
          role="progressbar"
          aria-label={`Questions ${progressLabel}`}
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={questions.length}
          className="h-1 w-full bg-muted"
        >
          <div
            className="h-full bg-primary transition-[width] duration-200 ease-[var(--ease-out)]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={index === 0 || busy || check.isPending}
            onClick={() => goToQuestion(index - 1)}
            className="shrink-0"
          >
            <ArrowLeft aria-hidden="true" />
            <span className="hidden sm:inline">Previous</span>
          </Button>

          <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
            {progress} of {questions.length} {progressLabel}
          </span>

          {mode === "quiz" && !checked ? (
            <Button
              type="button"
              disabled={answers[index] === undefined || busy || check.isPending}
              className="flex-1 sm:min-w-36 sm:flex-none"
              onClick={() =>
                check.mutate(
                  { materialId, quizId, questionIndex: index, choice: answers[index] },
                  {
                    onSuccess: (result) =>
                      setFeedback((previous) => ({ ...previous, [index]: result })),
                  },
                )
              }
            >
              {check.isPending ? "Checking…" : "Check answer"}
            </Button>
          ) : index < questions.length - 1 ? (
            <Button
              type="button"
              disabled={busy}
              className="flex-1 sm:min-w-36 sm:flex-none"
              onClick={() => goToQuestion(index + 1)}
            >
              Next question <ArrowRight aria-hidden="true" />
            </Button>
          ) : complete ? (
            <Button
              type="submit"
              form={formId}
              disabled={busy || check.isPending}
              className="flex-1 sm:min-w-36 sm:flex-none"
            >
              {submitting ? "Saving results…" : mode === "test" ? "Submit test" : "See results"}
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled={busy || firstUnanswered === index}
              className="flex-1 sm:min-w-36 sm:flex-none"
              onClick={() => goToQuestion(firstUnanswered)}
            >
              {firstUnanswered === index ? "Answer to finish" : "Go to unanswered"}{" "}
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
        </div>
      }
    >
      <form
        id={formId}
        ref={formRef}
        onSubmit={(event) => {
          if ((!complete && !timeExpiredRef.current) || busy || check.isPending) {
            event.preventDefault();
            return;
          }
          onSubmit(event);
        }}
        className="space-y-5 sm:space-y-6"
        aria-busy={submitting}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium tracking-wide text-primary uppercase">
              Question {index + 1} of {questions.length}
            </span>
            {checked && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  checked.correct
                    ? "bg-accent text-accent-foreground"
                    : "bg-destructive/10 text-destructive",
                )}
              >
                {checked.correct ? "Correct" : "Incorrect"}
              </span>
            )}
          </div>

          {mode === "test" && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={isFlagged ? "secondary" : "ghost"}
                aria-pressed={isFlagged}
                onClick={() =>
                  setFlags((previous) =>
                    previous.includes(index)
                      ? previous.filter((item) => item !== index)
                      : [...previous, index],
                  )
                }
                className="h-8 gap-1.5 px-2.5 text-xs"
              >
                <Flag weight={isFlagged ? "fill" : "regular"} aria-hidden="true" />
                <span>{isFlagged ? "Flagged" : "Flag"}</span>
              </Button>

              <Popover.Root open={navigatorOpen} onOpenChange={setNavigatorOpen}>
                <Popover.Trigger asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label="Jump to question"
                    className="h-8 gap-1.5 px-2.5 text-xs"
                  >
                    <SquaresFour aria-hidden="true" />
                    <span>
                      All ({answered}/{questions.length})
                    </span>
                  </Button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    align="end"
                    sideOffset={6}
                    collisionPadding={12}
                    aria-label="Question navigation"
                    className="z-50 w-72 max-w-[calc(100vw-1.5rem)] space-y-3 rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-sm sm:w-80"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium">Jump to a question</p>
                      {flags.length > 0 && (
                        <p className="text-xs text-muted-foreground">{flags.length} flagged</p>
                      )}
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {questions.map((_, number) => {
                        const isAnswered = answers[number] !== undefined;
                        const isNumberFlagged = flags.includes(number);
                        return (
                          <Button
                            key={number}
                            type="button"
                            size="sm"
                            variant={
                              number === index ? "default" : isAnswered ? "accent" : "outline"
                            }
                            disabled={busy}
                            aria-current={number === index ? "step" : undefined}
                            aria-label={`Question ${number + 1}, ${isAnswered ? "answered" : "unanswered"}${isNumberFlagged ? ", flagged" : ""}`}
                            onClick={() => {
                              goToQuestion(number);
                              setNavigatorOpen(false);
                            }}
                            className="relative h-9 px-0 tabular-nums"
                          >
                            {number + 1}
                            {isNumberFlagged && (
                              <Flag
                                aria-hidden="true"
                                weight="fill"
                                className="absolute top-1 right-1 size-2.5"
                              />
                            )}
                          </Button>
                        );
                      })}
                    </div>
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            </div>
          )}
        </div>

        <h3
          ref={heading}
          tabIndex={-1}
          className="text-lg leading-7 font-medium tracking-tight wrap-anywhere outline-none sm:text-2xl sm:leading-8"
        >
          {question.prompt}
        </h3>

        <fieldset
          key={index}
          disabled={submitting || check.isPending || !!checked}
          className="min-w-0 space-y-2.5 sm:space-y-3"
        >
          <legend className="sr-only">Choose an answer</legend>
          {question.choices.map((choice, option) => {
            const isSelected = answers[index] === option;
            const isCorrect = checked?.correctChoice === option;
            const isMissed = Boolean(checked) && isSelected && !isCorrect;
            return (
              <label
                key={option}
                className={cn(
                  "flex min-h-13 items-start gap-3 rounded-xl border bg-surface px-3.5 py-3 text-sm leading-6 transition-[border-color,background-color,transform] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring sm:px-4 sm:py-3.5 sm:text-base",
                  isCorrect
                    ? "border-primary bg-accent/65"
                    : isMissed
                      ? "border-destructive/60 bg-destructive/5"
                      : isSelected
                        ? "border-primary bg-accent/50"
                        : "border-border",
                  !checked && "cursor-pointer hover:border-primary/50 active:scale-[0.995]",
                )}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={`${namePrefix}-${index}`}
                  checked={isSelected}
                  onChange={() => onAnswer(index, option)}
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-xs font-medium text-muted-foreground",
                    (isCorrect || (isSelected && !checked)) && "bg-primary text-primary-foreground",
                    isMissed && "bg-destructive/15 text-destructive",
                  )}
                >
                  {String.fromCharCode(65 + option)}
                </span>
                <span className="min-w-0 flex-1 self-center wrap-anywhere">{choice}</span>
                {isCorrect && (
                  <Check
                    className="size-5 shrink-0 self-center text-primary"
                    aria-label="Correct answer"
                  />
                )}
                {isMissed && (
                  <X
                    className="size-5 shrink-0 self-center text-destructive"
                    aria-label="Incorrect answer"
                  />
                )}
              </label>
            );
          })}
        </fieldset>

        {checked && (
          <div
            role="status"
            className={cn(
              "space-y-2.5 rounded-xl border p-4 text-sm leading-6 sm:p-5",
              checked.correct
                ? "border-primary/25 bg-accent/45"
                : "border-destructive/25 bg-destructive/5",
            )}
          >
            <p className="font-medium">
              {checked.correct
                ? "Correct!"
                : `Not quite — correct answer: ${question.choices[checked.correctChoice]}`}
            </p>
            <p className="text-foreground/90">{checked.explanation}</p>
            {(checked.source.pageNumber || checked.source.sectionHeading) && (
              <span
                title={checked.source.quote}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted-foreground"
              >
                {checked.source.pageNumber
                  ? `Source · Page ${checked.source.pageNumber}`
                  : `Source · ${checked.source.sectionHeading}`}
              </span>
            )}
          </div>
        )}

        {check.error && (
          <p role="alert" className="text-sm text-destructive">
            {check.error.message}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-muted-foreground">
            {error}
          </p>
        )}
      </form>
    </PracticeSession>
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
        {attempts.map((attempt) => {
          const percent = Math.round((attempt.score / attempt.total) * 100);
          return (
            <li
              key={attempt.id}
              className="flex flex-wrap items-center justify-between gap-x-3 py-2"
            >
              <div className="flex items-center gap-2.5 text-sm">
                <span className="inline-flex min-w-11 items-center justify-center rounded-sm bg-accent px-1.5 py-0.5 text-xs font-medium text-accent-foreground tabular-nums">
                  {percent}%
                </span>
                <span>
                  {attempt.score} of {attempt.total}
                </span>
                <span className="text-xs text-muted-foreground">
                  {attempt.createdAt.toLocaleDateString()}
                </span>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => onReview(attempt.id)}>
                Review
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Score pill badge with color-coded status indicator. */
export function AttemptScoreBadge({ percent }: { percent: number }) {
  const isStrong = percent >= 80;
  const isMid = percent >= 50 && percent < 80;
  return (
    <span
      className={cn(
        "inline-flex min-w-14 shrink-0 items-center justify-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums",
        isStrong
          ? "bg-accent text-accent-foreground"
          : isMid
            ? "bg-warning/15 text-warning"
            : "bg-destructive/10 text-destructive",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          isStrong ? "bg-primary" : isMid ? "bg-warning" : "bg-destructive",
        )}
      />
      {percent}%
    </span>
  );
}

/** Hub progress card and recent attempts table for the main practice canvas. */
export function QuizHistoryPanel({
  attempts,
  totalAttempts,
  bestPercent,
  allAttemptsHref = "/practice/attempts",
  onReview,
}: {
  attempts: QuizAttemptSummary[];
  totalAttempts: number;
  bestPercent: number | null;
  allAttemptsHref?: string;
  onReview: (attemptId: string) => void;
}) {
  const mobileAttempts = attempts.slice(0, 5);
  const desktopAttempts = attempts.slice(0, 8);
  const totalQuestions = attempts.reduce((sum, attempt) => sum + attempt.total, 0);
  const totalCorrect = attempts.reduce((sum, attempt) => sum + attempt.score, 0);
  const latestPercent = attempts[0]
    ? Math.round((attempts[0].score / attempts[0].total) * 100)
    : null;
  const displayPercent = bestPercent ?? latestPercent ?? 0;

  // Semi-circular arc geometry (radius 46, half circumference = pi * 46)
  const radius = 46;
  const arcLength = Math.PI * radius;
  const progressLength = totalAttempts > 0 ? (displayPercent / 100) * arcLength : 0;

  const callout =
    totalAttempts === 0
      ? { title: "Ready to start", body: "Take your first quiz to see your score and progress." }
      : displayPercent >= 80
        ? { title: "Great job!", body: "Strong recall. Keep reinforcing key concepts." }
        : { title: "Keep going!", body: "Review missed answers to lock in what matters." };

  return (
    <div className="space-y-6">
      <section
        aria-label="Practice progress"
        className="@container rounded-xl border border-border bg-surface p-4 sm:p-6"
      >
        <div className="mb-4 flex items-center gap-2.5 sm:mb-6">
          <ChartBar className="size-5 text-primary" aria-hidden="true" />
          <h3 className="text-base font-medium sm:text-lg">Your practice progress</h3>
        </div>

        <div className="grid items-center gap-5 @xl:grid-cols-[auto_repeat(3,minmax(0,1fr))_minmax(0,1.35fr)] @xl:gap-6">
          <div className="flex flex-col items-center justify-center @xl:pr-2">
            <div className="relative flex h-24 w-36 items-end justify-center sm:h-28 sm:w-40">
              <svg
                viewBox="0 0 120 68"
                className="h-full w-full overflow-visible"
                aria-hidden="true"
              >
                <path
                  d="M 14 58 A 46 46 0 0 1 106 58"
                  fill="none"
                  className="stroke-muted"
                  strokeWidth="9"
                  strokeLinecap="round"
                />
                {totalAttempts > 0 && (
                  <path
                    d="M 14 58 A 46 46 0 0 1 106 58"
                    fill="none"
                    className="stroke-primary transition-[stroke-dasharray] duration-300"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${progressLength} ${arcLength}`}
                  />
                )}
              </svg>
              <div className="absolute inset-x-0 bottom-1 text-center">
                <span className="block text-2xl leading-none font-medium tracking-tight tabular-nums sm:text-3xl">
                  {totalAttempts > 0 ? `${displayPercent}%` : "—"}
                </span>
                <span className="mt-1.5 block text-xs text-muted-foreground">Best score</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-border/70 border-y border-border/70 py-4 text-center @xl:contents @xl:text-left">
            <div className="flex flex-col items-center space-y-1 px-2 @xl:items-start @xl:space-y-1.5 @xl:border-l @xl:border-border/70 @xl:px-0 @xl:pl-5">
              <CheckCircle
                className="size-5 text-primary sm:size-6"
                weight="fill"
                aria-hidden="true"
              />
              <span className="block pt-0.5 text-xl font-medium tracking-tight tabular-nums sm:text-2xl">
                {totalQuestions}
              </span>
              <span className="block text-xs leading-4 text-muted-foreground">
                Questions answered
              </span>
            </div>

            <div className="flex flex-col items-center space-y-1 px-2 @xl:items-start @xl:space-y-1.5 @xl:border-l @xl:border-border/70 @xl:px-0 @xl:pl-5">
              <Target className="size-5 text-primary sm:size-6" aria-hidden="true" />
              <span className="block pt-0.5 text-xl font-medium tracking-tight tabular-nums sm:text-2xl">
                {totalCorrect}
              </span>
              <span className="block text-xs leading-4 text-muted-foreground">Correct answers</span>
            </div>

            <div className="flex flex-col items-center space-y-1 px-2 @xl:items-start @xl:space-y-1.5 @xl:border-l @xl:border-border/70 @xl:px-0 @xl:pl-5">
              <ChartBar className="size-5 text-primary sm:size-6" aria-hidden="true" />
              <span className="block pt-0.5 text-xl font-medium tracking-tight tabular-nums sm:text-2xl">
                {totalAttempts}
              </span>
              <span className="block text-xs leading-4 text-muted-foreground">
                {totalAttempts === 1 ? "Attempt" : "Attempts"}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-xl bg-accent/70 px-4 py-4 text-center sm:px-5 sm:py-5">
            <Trophy className="size-7 text-primary sm:size-8" weight="fill" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-medium text-accent-foreground">{callout.title}</p>
            <p className="mt-1 text-xs leading-4 text-accent-foreground/80">{callout.body}</p>
          </div>
        </div>
      </section>

      <section aria-label="Recent attempts" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClockCounterClockwise className="size-4 text-primary" aria-hidden="true" />
            <h3 className="text-sm font-medium">Recent attempts</h3>
          </div>
          <Link
            href={allAttemptsHref}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            All past attempts
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        {attempts.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            <ul className="divide-y divide-border sm:hidden">
              {mobileAttempts.map((attempt) => {
                const percent = Math.round((attempt.score / attempt.total) * 100);
                return (
                  <li key={attempt.id} className="space-y-2.5 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AttemptScoreBadge percent={percent} />
                        <span className="text-sm text-foreground tabular-nums">
                          {attempt.score} / {attempt.total}{" "}
                          <span className="text-muted-foreground">correct</span>
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0 rounded-full px-3.5"
                        onClick={() => onReview(attempt.id)}
                      >
                        Review
                        <ArrowRight aria-hidden="true" />
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {attempt.createdAt.toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}{" "}
                      ·{" "}
                      {attempt.createdAt.toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </li>
                );
              })}
            </ul>

            <div className="hidden sm:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                    <TableHead className="h-10 px-4 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                      Result
                    </TableHead>
                    <TableHead className="h-10 px-4 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                      Date
                    </TableHead>
                    <TableHead className="h-10 px-4 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                      Score breakdown
                    </TableHead>
                    <TableHead className="h-10 px-4 text-right text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {desktopAttempts.map((attempt) => {
                    const percent = Math.round((attempt.score / attempt.total) * 100);
                    const isStrong = percent >= 80;
                    const isMid = percent >= 50 && percent < 80;
                    return (
                      <TableRow
                        key={attempt.id}
                        className="border-b border-border/70 transition-colors last:border-b-0 hover:bg-muted/35"
                      >
                        <TableCell className="px-4 py-3.5">
                          <AttemptScoreBadge percent={percent} />
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-sm">
                          <span className="text-foreground">
                            {attempt.createdAt.toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                          <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">
                            {attempt.createdAt.toLocaleTimeString(undefined, {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-muted sm:block">
                              <div
                                className={cn(
                                  "h-full rounded-full",
                                  isStrong ? "bg-primary" : isMid ? "bg-warning" : "bg-destructive",
                                )}
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <span className="text-sm text-foreground tabular-nums">
                              {attempt.score} / {attempt.total}{" "}
                              <span className="text-muted-foreground">correct</span>
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="px-4 py-3.5 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="rounded-full px-3.5 hover:border-primary/40 hover:bg-accent/50 hover:text-accent-foreground"
                            onClick={() => onReview(attempt.id)}
                          >
                            Review
                            <ArrowRight aria-hidden="true" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-3">
              <span className="text-xs text-muted-foreground tabular-nums sm:hidden">
                Showing {mobileAttempts.length}{" "}
                {mobileAttempts.length === 1 ? "attempt" : "attempts"}
              </span>
              <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                Showing {desktopAttempts.length}{" "}
                {desktopAttempts.length === 1 ? "attempt" : "attempts"}
              </span>
              <Link
                href={allAttemptsHref}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
              >
                View all past attempts
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-border bg-surface px-4 py-5 text-sm text-muted-foreground">
            No attempts yet. Complete a session to review your answers and explanations here.
          </div>
        )}
      </section>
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

/** Positive, animated loader shown while AI generates quizzes, tests, or flashcards. */
export function PracticeGeneratingLoader({
  title,
  description,
  label,
}: {
  title: string;
  description: string;
  label: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={title}
      className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-5 py-10 text-center sm:px-8 sm:py-12"
    >
      <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-accent/70 text-primary">
        <LatticeLoader
          status="working"
          pattern="orbit"
          grid={3}
          cellSize={6}
          gap={2.5}
          color="currentColor"
          label=""
          showTimer={false}
        />
      </div>
      <h3 className="text-lg font-medium tracking-tight text-foreground sm:text-xl">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>
      <div className="mt-5 inline-flex items-center rounded-full border border-border bg-muted/40 px-3.5 py-1.5 text-xs text-muted-foreground">
        <LatticeLoader
          status="working"
          pattern="dots"
          grid={3}
          cellSize={3.5}
          gap={1.5}
          fontSize={12}
          color="var(--primary)"
          label={label}
          showTimer
        />
      </div>
    </div>
  );
}
