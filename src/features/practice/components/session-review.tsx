"use client";

import { useState, type RefObject } from "react";
import {
  ArrowClockwise,
  ArrowLeft,
  ArrowSquareOut,
  Check,
  CheckCircle,
  Target,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import type { SourceReference as StudySourceReference } from "@/features/materials/client/study-location";
import { cn } from "@/lib/utils";
import { PracticeSession } from "./practice-session";
import type { QuizAttemptDetail } from "./quiz-parts";

type ReviewFilter = "all" | "missed" | "correct";
type ReviewQuestion = QuizAttemptDetail["questions"][number] & { originalIndex: number };

const RESULT_TIERS = {
  excellent: {
    label: "Excellent work",
    container: "border-primary/20 bg-accent/55",
    iconClass: "text-primary",
    percentClass: "text-primary",
    Icon: CheckCircle,
  },
  partial: {
    label: "Good progress",
    container: "border-warning/30 bg-warning/10",
    iconClass: "text-warning",
    percentClass: "text-foreground",
    Icon: Target,
  },
  poor: {
    label: "Keep practicing",
    container: "border-destructive/25 bg-destructive/8",
    iconClass: "text-destructive",
    percentClass: "text-destructive",
    Icon: WarningCircle,
  },
} as const;

function getResultTier(percent: number) {
  if (percent >= 80) return RESULT_TIERS.excellent;
  if (percent >= 50) return RESULT_TIERS.partial;
  return RESULT_TIERS.poor;
}

function SessionResultSummary({ score, total }: { score: number; total: number }) {
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;
  const tier = getResultTier(percent);
  const Icon = tier.Icon;

  return (
    <section
      role="status"
      aria-label="Session result summary"
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 sm:px-5 sm:py-4",
        tier.container,
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Icon
          className={cn("size-6 shrink-0 sm:size-7", tier.iconClass)}
          weight="fill"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground sm:text-base">{tier.label}</p>
          <p className="text-xs text-muted-foreground tabular-nums sm:text-sm">
            {score} of {total} correct
          </p>
        </div>
      </div>
      <span
        className={cn(
          "shrink-0 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl",
          tier.percentClass,
        )}
      >
        {percent}%
      </span>
    </section>
  );
}

function QuestionHeader({
  questionNumber,
  status,
}: {
  questionNumber: number;
  status: "correct" | "incorrect" | "skipped";
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-medium text-muted-foreground tabular-nums">
        Question {questionNumber}
      </span>
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
          status === "correct"
            ? "bg-accent text-accent-foreground"
            : status === "incorrect"
              ? "bg-destructive/10 text-destructive"
              : "bg-muted text-muted-foreground",
        )}
      >
        {status === "correct" ? (
          <Check className="size-3" aria-hidden="true" />
        ) : (
          <X className="size-3" aria-hidden="true" />
        )}
        {status === "correct" ? "Correct" : status === "incorrect" ? "Incorrect" : "Skipped"}
      </span>
    </div>
  );
}

function QuestionPrompt({ prompt }: { prompt: string }) {
  return (
    <h4 className="text-base leading-6 font-medium wrap-anywhere text-foreground sm:text-[17px] sm:leading-7">
      {prompt}
    </h4>
  );
}

function SubmittedAnswer({
  choices,
  selectedChoice,
  correctChoice,
  isCorrect,
}: {
  choices: string[];
  selectedChoice: number | null;
  correctChoice: number;
  isCorrect: boolean;
}) {
  return (
    <div
      className={cn(
        "space-y-1.5 border-l-2 py-0.5 pl-3 text-sm leading-5",
        isCorrect ? "border-primary/45" : "border-destructive/45",
      )}
    >
      <p className="wrap-anywhere text-foreground">
        <span className="mr-1.5 text-xs font-medium text-muted-foreground">Your answer:</span>
        <span className={selectedChoice === null ? "text-muted-foreground italic" : undefined}>
          {selectedChoice === null ? "Not answered" : choices[selectedChoice]}
        </span>
      </p>
      {!isCorrect && (
        <p className="wrap-anywhere text-foreground">
          <span className="mr-1.5 text-xs font-medium text-primary">Correct answer:</span>
          <span className="font-medium">{choices[correctChoice]}</span>
        </p>
      )}
    </div>
  );
}

function AnswerExplanation({ explanation }: { explanation: string }) {
  return <p className="text-sm leading-6 wrap-anywhere text-muted-foreground">{explanation}</p>;
}

function SourceCitation({
  page,
  heading,
  quote,
  onNavigate,
}: {
  page?: number;
  heading?: string;
  quote: string;
  onNavigate: () => void;
}) {
  if (!page && !heading) return null;
  return (
    <div>
      <button
        type="button"
        title={quote}
        onClick={onNavigate}
        className="inline-flex min-h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent/55 hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span className="min-w-0 truncate">{page ? `Page ${page}` : heading}</span>
        <ArrowSquareOut className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      </button>
    </div>
  );
}

function AnswerReviewItem({
  question,
  onNavigateSource,
}: {
  question: ReviewQuestion;
  onNavigateSource: (source: StudySourceReference) => void;
}) {
  const isCorrect = question.selectedChoice === question.correctChoice;
  const status = isCorrect ? "correct" : question.selectedChoice === null ? "skipped" : "incorrect";
  const page = question.source.pageNumber ?? undefined;
  const heading = question.source.sectionHeading ?? undefined;

  return (
    <li className="space-y-3 py-5 first:pt-1 last:pb-1 sm:py-6">
      <QuestionHeader questionNumber={question.originalIndex + 1} status={status} />
      <QuestionPrompt prompt={question.prompt} />
      <SubmittedAnswer
        choices={question.choices}
        selectedChoice={question.selectedChoice}
        correctChoice={question.correctChoice}
        isCorrect={isCorrect}
      />
      <AnswerExplanation explanation={question.explanation} />
      <SourceCitation
        page={page}
        heading={heading}
        quote={question.source.quote}
        onNavigate={() => onNavigateSource({ page, heading })}
      />
    </li>
  );
}

function AnswerReviewList({
  questions,
  onNavigateSource,
}: {
  questions: ReviewQuestion[];
  onNavigateSource: (source: StudySourceReference) => void;
}) {
  return (
    <ol aria-label="Answered questions" className="divide-y divide-border">
      {questions.map((question) => (
        <AnswerReviewItem
          key={question.originalIndex}
          question={question}
          onNavigateSource={onNavigateSource}
        />
      ))}
    </ol>
  );
}

function SessionActionBar({
  busy,
  onExit,
  onRetry,
  onRegenerate,
}: {
  busy: boolean;
  onExit: () => void;
  onRetry?: () => void;
  onRegenerate?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={busy}
        onClick={onExit}
        className="shrink-0 px-2.5 sm:px-3"
      >
        <ArrowLeft className="sm:hidden" aria-hidden="true" />
        <span className="sm:hidden">Done</span>
        <span className="hidden sm:inline">Back to practice</span>
      </Button>
      {(onRetry || onRegenerate) && (
        <div className="flex items-center gap-2">
          {onRegenerate && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={onRegenerate}
            >
              New quiz
            </Button>
          )}
          {onRetry && (
            <Button type="button" size="sm" disabled={busy} onClick={onRetry}>
              <ArrowClockwise aria-hidden="true" />
              <span className="sm:hidden">Retry</span>
              <span className="hidden sm:inline">Retry quiz</span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/** Render the graded quiz review with result summary, answer breakdown, and source citations. */
export function QuizReview({
  onExit,
  returnFocusRef,
  result,
  busy,
  onSource,
  onRetry,
  onRegenerate,
}: {
  onExit: () => void;
  returnFocusRef: RefObject<HTMLElement | null>;
  result: QuizAttemptDetail;
  busy: boolean;
  onSource: (source: StudySourceReference) => void;
  onRetry?: () => void;
  onRegenerate?: () => void;
}) {
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const missedCount = result.total - result.score;
  const filteredQuestions: ReviewQuestion[] = result.questions
    .map((q, index) => ({ ...q, originalIndex: index }))
    .filter(({ selectedChoice, correctChoice }) => {
      if (filter === "missed") return selectedChoice !== correctChoice;
      if (filter === "correct") return selectedChoice === correctChoice;
      return true;
    });

  return (
    <PracticeSession
      title="Session review"
      description="Review your answers and return to the notes behind them."
      onExit={onExit}
      busy={busy}
      confirmOnExit={false}
      returnFocusRef={returnFocusRef}
      headerMeta={
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {result.score}/{result.total}
        </span>
      }
      footer={
        <SessionActionBar
          busy={busy}
          onExit={onExit}
          onRetry={onRetry}
          onRegenerate={onRegenerate}
        />
      }
    >
      <div className="space-y-4 sm:space-y-5">
        <SessionResultSummary score={result.score} total={result.total} />

        {missedCount > 0 && result.score > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter review questions">
            {(
              [
                { id: "all", label: `All (${result.total})` },
                { id: "missed", label: `Missed (${missedCount})` },
                { id: "correct", label: `Correct (${result.score})` },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                variant={filter === tab.id ? "secondary" : "outline"}
                onClick={() => setFilter(tab.id)}
                className="rounded-full"
              >
                {tab.label}
              </Button>
            ))}
          </div>
        )}

        <AnswerReviewList
          questions={filteredQuestions}
          onNavigateSource={(source) => {
            onExit();
            onSource(source);
          }}
        />
      </div>
    </PracticeSession>
  );
}
