"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ClockCounterClockwise } from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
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
import {
  updateStudyLocation,
  type SourceReference,
} from "@/features/materials/client/study-location";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import { AttemptScoreBadge, PracticeSkeleton } from "./quiz-parts";
import { QuizReview } from "./session-review";

type SelectedAttempt = {
  id: string;
  materialId: string;
  topicId: string | null;
};

/** Full paginated history of all past quiz attempts across notes. */
export function PracticeAttemptsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromMaterial = searchParams.get("from");
  const backHref = fromMaterial
    ? `/practice?material=${encodeURIComponent(fromMaterial)}`
    : "/practice";

  const [selected, setSelected] = useState<SelectedAttempt | null>(null);
  const returnFocusRef = useRef<HTMLHeadingElement>(null);

  const query = trpc.practice.attempts.useInfiniteQuery(
    {},
    { getNextPageParam: (page) => page.nextCursor },
  );

  const topicReview = trpc.practice.attempt.useQuery(
    selected?.topicId
      ? {
          materialId: selected.materialId,
          topicId: selected.topicId,
          attemptId: selected.id,
        }
      : skipToken,
  );

  const documentReview = trpc.practice.documentAttempt.useQuery(
    selected && !selected.topicId
      ? {
          materialId: selected.materialId,
          attemptId: selected.id,
        }
      : skipToken,
  );

  const activeReview = selected?.topicId ? topicReview : documentReview;
  const items = query.data?.pages.flatMap((page) => page.items) ?? [];

  function openSource(materialId: string, reference: SourceReference) {
    const params = updateStudyLocation(new URLSearchParams(), { view: "source", reference });
    router.push(`/library/${encodeURIComponent(materialId)}?${params.toString()}`);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface dark:bg-background">
      <WorkspaceHeader>
        <Button asChild variant="ghost" size="sm" className="-ml-2 gap-1.5">
          <Link href={backHref}>
            <ArrowLeft aria-hidden="true" />
            <span>Back to practice</span>
          </Link>
        </Button>
      </WorkspaceHeader>

      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pt-5 pb-10 sm:px-8 sm:pt-7">
          <div className="space-y-1.5 border-b border-border pb-5">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-primary uppercase">
              <ClockCounterClockwise className="size-4" aria-hidden="true" />
              <span>Practice history</span>
            </div>
            <h1
              ref={returnFocusRef}
              tabIndex={-1}
              className="text-2xl font-medium tracking-tight outline-none sm:text-[32px] sm:leading-10"
            >
              All past attempts
            </h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Review your past quiz scores, explanations, and source references across all notes.
            </p>
          </div>

          {query.isPending ? (
            <PracticeAttemptsSkeleton />
          ) : query.error && items.length === 0 ? (
            <div role="alert" className="space-y-3 rounded-xl border border-border bg-card p-5">
              <p className="text-sm text-destructive">Past attempts couldn’t load.</p>
              <Button type="button" variant="outline" onClick={() => void query.refetch()}>
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="space-y-4 rounded-xl border border-border bg-card p-6">
              <div className="space-y-1">
                <h2 className="text-base font-medium">No quiz attempts yet</h2>
                <p className="text-sm leading-6 text-muted-foreground">
                  Complete a quiz or test on any note to see your attempt history here.
                </p>
              </div>
              <Button asChild>
                <Link href={backHref}>Go to practice</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-xl border border-border bg-surface">
                <ul className="divide-y divide-border sm:hidden">
                  {items.map((attempt) => {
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
                            onClick={() =>
                              setSelected({
                                id: attempt.id,
                                materialId: attempt.materialId,
                                topicId: attempt.topicId,
                              })
                            }
                          >
                            Review
                            <ArrowRight aria-hidden="true" />
                          </Button>
                        </div>
                        <div className="space-y-0.5">
                          <p className="truncate text-sm font-medium text-foreground">
                            {attempt.materialTitle}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {attempt.topicTitle ?? "Entire note"} ·{" "}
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
                        </div>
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
                          Note &amp; scope
                        </TableHead>
                        <TableHead className="h-10 px-4 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          Date
                        </TableHead>
                        <TableHead className="h-10 px-4 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          Score
                        </TableHead>
                        <TableHead className="h-10 px-4 text-right text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                          <span className="sr-only">Actions</span>
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {items.map((attempt) => {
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
                            <TableCell className="max-w-xs px-4 py-3.5">
                              <span className="block truncate text-sm font-medium text-foreground">
                                {attempt.materialTitle}
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                                {attempt.topicTitle ?? "Entire note"}
                              </span>
                            </TableCell>
                            <TableCell className="px-4 py-3.5 text-sm whitespace-nowrap">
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
                            <TableCell className="px-4 py-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted md:block">
                                  <div
                                    className={cn(
                                      "h-full rounded-full",
                                      isStrong
                                        ? "bg-primary"
                                        : isMid
                                          ? "bg-warning"
                                          : "bg-destructive",
                                    )}
                                    style={{ width: `${percent}%` }}
                                  />
                                </div>
                                <span className="text-sm text-foreground tabular-nums">
                                  {attempt.score} / {attempt.total}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="px-4 py-3.5 text-right">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="rounded-full px-3.5 hover:border-primary/40 hover:bg-accent/50 hover:text-accent-foreground"
                                onClick={() =>
                                  setSelected({
                                    id: attempt.id,
                                    materialId: attempt.materialId,
                                    topicId: attempt.topicId,
                                  })
                                }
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
              </div>

              {query.hasNextPage && (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={query.isFetchingNextPage}
                    onClick={() => void query.fetchNextPage()}
                  >
                    {query.isFetchingNextPage ? "Loading more…" : "Load more attempts"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {selected &&
        (activeReview.data ? (
          <QuizReview
            onExit={() => setSelected(null)}
            returnFocusRef={returnFocusRef}
            result={activeReview.data}
            busy={false}
            onSource={(reference) => openSource(selected.materialId, reference)}
          />
        ) : activeReview.error ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Attempt review error"
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4"
          >
            <div className="w-full max-w-md space-y-3 rounded-xl border border-border bg-surface p-5">
              <p role="alert" className="text-sm text-destructive">
                {activeReview.error.message}
              </p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setSelected(null)}>
                  Close
                </Button>
                <Button type="button" variant="outline" onClick={() => void activeReview.refetch()}>
                  Try again
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Loading quiz review"
            className="fixed inset-0 z-50 bg-background p-6 sm:p-10"
          >
            <div className="mx-auto max-w-3xl space-y-4">
              <PracticeSkeleton label="Loading quiz review" />
            </div>
          </div>
        ))}
    </div>
  );
}

export function PracticeAttemptsSkeleton() {
  return (
    <div role="status" aria-label="Loading past attempts" className="space-y-3">
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
      <Skeleton className="h-14 w-full rounded-xl" />
    </div>
  );
}
