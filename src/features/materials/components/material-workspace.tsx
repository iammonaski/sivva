"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  DotsThree,
  DownloadSimple,
  Trash,
} from "@phosphor-icons/react";
import { trpc } from "@/lib/trpc/client";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DocumentAnalysis } from "@/features/analysis/components/document-analysis";
import { UploadDocument } from "./upload-document";
import { studyTabSchema } from "../schemas/material";
import { MaterialStatus } from "./material-status";

export function MaterialWorkspace({ materialId }: { materialId: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const [startedAfterProcessing, setStartedAfterProcessing] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const material = trpc.material.getById.useQuery({ id: materialId });
  const params = useSearchParams();
  const tab = studyTabSchema.catch("overview").parse(params.get("tab"));
  const requestedTopic = params.get("topic");
  const topicId =
    tab === "topics" && requestedTopic && requestedTopic.length <= 200
      ? requestedTopic
      : null;
  const lastRecorded = useRef<string | null>(null);
  const [confirmedTopic, setConfirmedTopic] = useState<
    string | null | undefined
  >(undefined);
  const save = trpc.material.markOpened.useMutation({
    retry: 1,
    scope: { id: "record-study-position" },
    onSuccess: (stored) => {
      setConfirmedTopic(stored.topicId);
      void utils.dashboard.getStats.invalidate();
    },
  });
  const { mutate: markOpened } = save;
  const status = trpc.material.getStatus.useQuery(
    { id: materialId },
    {
      refetchInterval: (query) =>
        ["pending", "processing", "extracted", "analyzing"].includes(
          query.state.data?.status ?? "processing",
        )
          ? 2000
          : false,
    },
  );
  const currentStatus = status.data?.status ?? material.data?.status;
  const [enteredReady, setEnteredReady] = useState<boolean | null>(null);
  const initialStatus = material.data?.status;
  useEffect(() => {
    if (enteredReady === null && initialStatus)
      setEnteredReady(initialStatus === "ready");
  }, [enteredReady, initialStatus]);
  const openedId = currentStatus === "ready" ? material.data?.id : undefined;
  useEffect(() => {
    if (!openedId || (!enteredReady && !startedAfterProcessing)) return;
    const position = JSON.stringify([openedId, tab, topicId]);
    if (lastRecorded.current === position) return;
    lastRecorded.current = position;
    markOpened({ id: openedId, tab, topicId });
  }, [openedId, markOpened, tab, topicId, enteredReady, startedAfterProcessing]);

  const deletion = trpc.material.delete.useMutation({
    onSuccess: () => {
      toast.success("Document deleted", {
        description:
          "The document and its study data have been permanently removed.",
      });
      void utils.material.list.invalidate();
      void utils.dashboard.invalidate();
      router.push("/library");
    },
    onError: (error) => {
      toast.error("Couldn't delete the document", {
        description: error.message,
      });
    },
  });

  if (material.isLoading)
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  if (material.error || !material.data)
    return (
      <div role="alert" className="space-y-4">
        <p className="text-destructive">
          {material.error?.message ?? "Material not found."}
        </p>
        <Link href="/library" className="text-primary underline">
          Return to library
        </Link>
      </div>
    );

  const processing = ["pending", "processing", "extracted", "analyzing"].includes(
    currentStatus ?? "",
  );
  const error = status.data?.errorMessage ?? material.data.errorMessage;
  const currentSave =
    save.variables?.id === materialId &&
    save.variables.tab === tab &&
    save.variables.topicId === topicId;
  const retryPosition = () => markOpened({ id: materialId, tab, topicId });
  const isHandoff =
    enteredReady === false && currentStatus === "ready" && !startedAfterProcessing;

  return (
    <div className="space-y-4 sm:space-y-5">
      <span className="sr-only" role="status" aria-atomic="true">
        {isHandoff ? "Your lecture is ready to study." : ""}
      </span>

      {/* ── Compact workspace header ── */}
      <div className="flex min-w-0 items-start gap-3 sm:items-center">
        {/* Back link */}
        <Link
          href="/library"
          className="inline-flex min-h-9 shrink-0 touch-manipulation items-center gap-1.5 rounded-md text-sm text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Back to Library"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">Library</span>
        </Link>

        {/* Title block */}
        <div className="min-w-0 flex-1">
          <h1
            className="truncate text-lg font-semibold leading-6 text-foreground sm:text-xl"
            title={material.data.title}
          >
            {material.data.title}
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <Badge className="shrink-0">
              {material.data.fileType.toUpperCase()}
            </Badge>
            <MaterialStatus status={currentStatus ?? material.data.status} />
          </div>
        </div>

        {/* Action area: download + overflow */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Download original */}
          <a
            href={`/api/materials/${encodeURIComponent(materialId)}/file`}
            download
            aria-label="Download original file"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm text-primary outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <DownloadSimple size={15} aria-hidden="true" />
            <span className="hidden sm:inline">Download</span>
          </a>

          {/* Overflow: metadata + delete */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label="More options"
                className="size-9"
              >
                <DotsThree size={18} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="bottom" align="end" sideOffset={6}>
              {/* Metadata */}
              <div className="px-3 py-2.5">
                <p
                  className="max-w-48 break-all text-xs font-medium text-foreground"
                  title={material.data.fileName}
                >
                  {material.data.fileName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(material.data.fileSize / 1024 / 1024).toFixed(2)} MB
                  &middot;{" "}
                  {new Date(material.data.createdAt).toLocaleDateString(
                    undefined,
                    { month: "short", day: "numeric", year: "numeric" },
                  )}
                </p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={deletion.isPending}
                onSelect={() => setConfirmDeleteOpen(true)}
              >
                <Trash size={15} aria-hidden="true" />
                Delete document
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium text-foreground wrap-anywhere">
                {material.data.title}
              </span>{" "}
              and all of its study data will be permanently removed. This
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletion.isPending}
              onClick={() => deletion.mutate({ id: materialId })}
            >
              Delete document
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Status alerts ── */}
      {currentSave &&
        save.isError &&
        (!topicId || tab !== "topics") && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 p-3 text-sm"
          >
            Your study position couldn&apos;t be saved.
            <Button size="sm" variant="outline" onClick={retryPosition}>
              Retry save
            </Button>
          </div>
        )}
      {status.error && (
        <p role="alert" className="text-sm text-destructive">
          {status.error.message}
        </p>
      )}

      {/* ── Main content area ── */}
      {processing ? (
        <section
          className="space-y-4 rounded-xl border border-border bg-surface p-6"
          aria-live="polite"
          aria-busy="true"
        >
          <h2 className="text-lg font-medium">Preparing your document</h2>
          <p className="text-sm text-muted-foreground">
            {["extracted", "analyzing"].includes(currentStatus ?? "")
              ? "Generating your overview, topics, and study guide."
              : "Extracting readable text and preserving source sections."}
          </p>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-24 w-full" />
        </section>
      ) : currentStatus === "error" ? (
        <section
          role="alert"
          className="rounded-xl border border-destructive/30 bg-surface p-6"
        >
          <h2 className="font-semibold text-destructive">
            Document processing failed
          </h2>
          <p className="mt-2 text-sm">{error ?? "Try another copy of the lecture notes."}</p>
          <UploadDocument
            className="mt-4"
            label="Upload a replacement"
            variant="outline"
          />
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            The new copy opens in its own workspace. This document stays in your
            library.
          </p>
        </section>
      ) : currentStatus === "ready" ? (
        isHandoff ? (
          <section className="space-y-4 rounded-xl border border-primary/20 bg-accent/60 p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-primary/10">
                <BookOpen
                  className="size-5 text-primary"
                  aria-hidden="true"
                />
              </span>
              <div>
                <h2 className="text-lg font-semibold">Your lecture is ready</h2>
                <p className="text-sm text-foreground/70">
                  Open the overview, explore topics, or ask a question.
                </p>
              </div>
            </div>
            <Button onClick={() => setStartedAfterProcessing(true)}>
              Start studying
            </Button>
          </section>
        ) : (
          <DocumentAnalysis
            key={materialId}
            materialId={materialId}
            savedTopic={
              confirmedTopic === undefined
                ? material.data.lastTopicId
                : confirmedTopic
            }
            savingTopic={currentSave && save.isPending ? topicId : null}
            failedTopic={currentSave && save.isError ? topicId : null}
            onRetryPosition={retryPosition}
          />
        )
      ) : null}
    </div>
  );
}
