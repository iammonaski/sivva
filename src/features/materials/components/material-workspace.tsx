"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  CaretRight,
  DotsThree,
  DownloadSimple,
  FileDoc,
  FilePdf,
  FileText,
  FolderSimple,
  Trash,
} from "@phosphor-icons/react";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { ErrorState } from "@/components/shared/error-state";
import { LatticeLoader } from "@/components/shared/lattice-loader";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { ThemeToggle } from "@/components/layout/theme-toggle";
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { DocumentAnalysis } from "@/features/analysis/components/document-analysis";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import {
  readStudyLocation,
  updateStudyLocation,
  type NotesSection,
  type SourceReference,
} from "../client/study-location";
import { MaterialMobileNavigation, MaterialNavigation } from "./material-navigation";
import { MaterialSource } from "./material-source";
import { MaterialStatus } from "./material-status";
import { MaterialTutor, useDockedTutor } from "./material-tutor";
import { fileTypeSchema } from "../schemas/material";
import { UploadDocument } from "./upload-document";

const processingStatuses = new Set(["pending", "processing", "extracted", "analyzing"]);

function MobileBreadcrumb({ title }: { title: string }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 lg:hidden">
      <ol className="flex min-w-0 items-center gap-2 text-sm">
        <li className="shrink-0">
          <Link
            href="/library"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <FolderSimple className="size-4" aria-hidden="true" />
            Library
          </Link>
        </li>
        <li aria-current="page" className="flex min-w-0 items-center gap-2">
          <CaretRight className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate text-muted-foreground">{title}</span>
        </li>
      </ol>
    </nav>
  );
}

export function MaterialWorkspace({ materialId }: { materialId: string }) {
  const router = useRouter();
  const utils = trpc.useUtils();
  const location = readStudyLocation(useSearchParams());
  const docked = useDockedTutor();
  const [tutorPreference, setTutorPreference] = useState<boolean | null>(null);
  const [suggestion, setSuggestion] = useState<{ text: string } | null>(null);
  const [startedAfterProcessing, setStartedAfterProcessing] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [enteredReady, setEnteredReady] = useState<boolean | null>(null);
  const material = trpc.material.getById.useQuery({ id: materialId });
  const sourceFileType = fileTypeSchema.safeParse(material.data?.fileType).data;
  const status = trpc.material.getStatus.useQuery(
    { id: materialId },
    {
      enabled:
        !!material.data && (enteredReady === false || processingStatuses.has(material.data.status)),
      refetchInterval: (query) =>
        processingStatuses.has(query.state.data?.status ?? "processing") ? 2000 : false,
    },
  );
  const currentStatus = status.data?.status ?? material.data?.status;
  const canRetryAnalysis = status.data?.canRetryAnalysis ?? material.data?.canRetryAnalysis;
  const retryAnalysis = trpc.material.retryAnalysis.useMutation({
    onSuccess: async (nextStatus) => {
      const input = { id: materialId };
      await utils.material.getStatus.cancel(input);
      utils.material.getStatus.setData(input, nextStatus);
      void utils.material.getStatus.invalidate(input);
      void utils.material.list.invalidate();
    },
    onError: (error) => {
      toast.error("Couldn’t start analysis", { description: error.message });
      void utils.material.getStatus.invalidate({ id: materialId });
    },
  });
  const processing = !!currentStatus && processingStatuses.has(currentStatus);
  // Remember whether this visit began before processing finished, even if the query later refreshes.
  if (enteredReady === null && material.data) setEnteredReady(material.data.status === "ready");
  const isHandoff = enteredReady === false && currentStatus === "ready" && !startedAfterProcessing;
  const ready = currentStatus === "ready" && !isHandoff;
  const tutorOpen = ready && (tutorPreference ?? (location.legacyAsk || !!location.chatId));
  const mobileTutor = tutorOpen && !docked;

  const topics = trpc.analysis.getTopics.useQuery({ id: materialId }, { enabled: ready });
  const lastRecorded = useRef<string | null>(null);
  const [confirmedTopic, setConfirmedTopic] = useState<string | undefined>();
  const savedTopic = confirmedTopic ?? material.data?.lastTopicId ?? null;
  const requestedTopic = topics.data?.find(({ id }) => id === location.topic)?.id;
  const selectedTopic =
    location.section === "topics"
      ? (requestedTopic ??
        topics.data?.find(({ id }) => id === savedTopic)?.id ??
        topics.data?.[0]?.id ??
        null)
      : (requestedTopic ?? null);
  const positionTopic = location.section === "topics" ? selectedTopic : null;
  const save = trpc.material.markOpened.useMutation({
    retry: 1,
    scope: { id: "record-study-position" },
    onSuccess: (stored) => {
      if (stored.topicId) setConfirmedTopic(stored.topicId);
      void utils.dashboard.getStats.invalidate();
    },
  });
  const { mutate: markOpened } = save;
  const { section, source, legacyAsk } = location;
  const hasTopicData = !!topics.data;
  const hadSavedTopic = !!material.data?.lastTopicId;
  useEffect(() => {
    if (
      !ready ||
      source ||
      (!enteredReady && !startedAfterProcessing) ||
      (section === "topics" && !hasTopicData)
    )
      return;
    if (lastRecorded.current === null && section === "overview" && hadSavedTopic && !legacyAsk)
      return;
    const tab = legacyAsk ? "ask" : section;
    const position = JSON.stringify([tab, positionTopic]);
    if (lastRecorded.current === position) return;
    lastRecorded.current = position;
    markOpened({ id: materialId, tab, topicId: positionTopic });
  }, [
    ready,
    source,
    section,
    positionTopic,
    materialId,
    markOpened,
    enteredReady,
    startedAfterProcessing,
    hasTopicData,
    hadSavedTopic,
    legacyAsk,
  ]);
  const saveFailed =
    save.isError &&
    save.variables?.tab === (legacyAsk ? "ask" : section) &&
    save.variables?.topicId === positionTopic;
  const retrySave = () =>
    markOpened({ id: materialId, tab: legacyAsk ? "ask" : section, topicId: positionTopic });

  const deletion = trpc.material.delete.useMutation({
    onSuccess: () => {
      toast.success("Document deleted", {
        description: "The document and its study data have been permanently removed.",
      });
      void utils.material.list.invalidate();
      void utils.dashboard.invalidate();
      router.push("/library");
    },
    onError: (error) => toast.error("Couldn't delete the document", { description: error.message }),
  });

  const main = useRef<HTMLElement>(null);
  const notesScroll = useRef<HTMLDivElement>(null);
  const sourceScroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    notesScroll.current?.scrollTo({ top: 0 });
  }, [section, selectedTopic]);
  useEffect(() => {
    sourceScroll.current?.scrollTo({ top: 0 });
  }, [location.page]);

  function navigate(change: Parameters<typeof updateStudyLocation>[1], replace = false) {
    const url = new URL(window.location.href);
    const before = url.href;
    updateStudyLocation(url.searchParams, change);
    if (before !== url.href) window.history[replace ? "replaceState" : "pushState"](null, "", url);
  }
  function selectSection(nextSection: NotesSection, topic?: string) {
    const nextTopic =
      nextSection === "topics"
        ? (topic ?? selectedTopic ?? savedTopic ?? topics.data?.[0]?.id)
        : topic;
    navigate({ view: "notes", section: nextSection, topic: nextTopic });
  }
  function viewSource(reference?: SourceReference) {
    navigate({ view: "source", reference });
    if (reference && mobileTutor) setTutorPreference(false);
    if (reference) requestAnimationFrame(() => main.current?.focus({ preventScroll: true }));
  }

  const navigation = {
    current: section,
    source,
    ready,
    selectedTopic,
    topics: topics.data,
    loadingTopics: topics.isLoading,
    onSelect: selectSection,
  };
  const documentOptions = material.data && (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          aria-label="Document options"
          className="text-muted-foreground"
        >
          <DotsThree weight="bold" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <p className="text-xs font-medium wrap-anywhere">{material.data.fileName}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {(material.data.fileSize / (1024 * 1024)).toFixed(2)} MB
          </p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href={`/api/materials/${encodeURIComponent(materialId)}/file`} download>
            <DownloadSimple aria-hidden="true" />
            Download original
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          disabled={deletion.isPending}
          onSelect={() => setConfirmDeleteOpen(true)}
        >
          <Trash aria-hidden="true" />
          Delete document
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div data-material-workspace className="flex h-dvh min-h-0 overflow-hidden bg-background">
      <div inert={mobileTutor} className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <a
          href="#main-content"
          className="sr-only z-50 rounded-md bg-primary p-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Skip to content
        </a>
        <MaterialNavigation {...navigation} />
        <main
          id="main-content"
          tabIndex={-1}
          ref={main}
          className="@container/workspace flex min-h-0 min-w-0 flex-1 flex-col bg-surface outline-none dark:bg-background"
        >
          <header
            aria-label="Study workspace"
            className="grid min-h-14 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 border-b border-border px-2 pt-[max(0.25rem,env(safe-area-inset-top))] pb-1 sm:gap-3 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:@lg/workspace:grid-cols-[minmax(0,1fr)_auto_auto] lg:@6xl/workspace:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
          >
            <div className="flex min-w-0 items-center sm:gap-1 lg:col-span-2 lg:@lg/workspace:col-span-1">
              <MaterialMobileNavigation {...navigation} />
              <nav
                aria-label="Breadcrumb"
                className={cn(
                  "min-w-0 flex-1",
                  material.data && !material.error && "hidden lg:block",
                )}
              >
                <ol className="flex min-w-0 items-center gap-1.5 text-sm">
                  <li className={cn("shrink-0", material.data && "hidden @lg/workspace:block")}>
                    <Button
                      asChild
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:bg-transparent hover:text-foreground/80 @lg/workspace:w-auto @lg/workspace:px-2"
                    >
                      <Link href="/library" aria-label="Library">
                        <FolderSimple aria-hidden="true" />
                        <span className="hidden @lg/workspace:inline">Library</span>
                      </Link>
                    </Button>
                  </li>
                  {material.data && (
                    <>
                      <li className="shrink-0 @lg/workspace:hidden">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Show full breadcrumb"
                              className="touch-manipulation text-muted-foreground"
                            >
                              <DotsThree weight="bold" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="start"
                            className="w-64 max-w-[calc(100vw-1rem)]"
                          >
                            <DropdownMenuItem asChild>
                              <Link href="/library">
                                <FolderSimple aria-hidden="true" />
                                Library
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuLabel className="wrap-anywhere">
                              {material.data.title}
                            </DropdownMenuLabel>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </li>
                      <li aria-current="page" className="flex min-w-0 items-center gap-1.5">
                        <CaretRight
                          className="size-3 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 truncate font-medium" title={material.data.title}>
                          {material.data.title}
                        </span>
                      </li>
                    </>
                  )}
                </ol>
              </nav>
            </div>
            <div className="justify-self-center lg:justify-self-start lg:@lg/workspace:justify-self-center">
              {material.data && !material.error && (
                <div
                  role="group"
                  aria-label="Document view"
                  className="flex gap-0.5 rounded-lg bg-muted/65 p-0.5"
                >
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Study notes"
                    title="Study notes"
                    aria-pressed={!source}
                    onClick={() => navigate({ view: "notes" })}
                    className={cn(
                      "min-w-11 gap-1.5 px-1.5 sm:px-2.5",
                      !source
                        ? "bg-surface text-foreground hover:bg-surface"
                        : "text-muted-foreground",
                    )}
                  >
                    <BookOpen className="min-[360px]:hidden sm:block" aria-hidden="true" />
                    <span className="hidden min-[360px]:inline sm:hidden">Notes</span>
                    <span className="hidden sm:inline">Study notes</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Source"
                    title="Source"
                    aria-pressed={source}
                    onClick={() => viewSource()}
                    className={cn(
                      "min-w-11 gap-1.5 px-1.5 sm:px-2.5",
                      source
                        ? "bg-surface text-foreground hover:bg-surface"
                        : "text-muted-foreground",
                    )}
                  >
                    <FileText className="min-[360px]:hidden sm:block" aria-hidden="true" />
                    <span className="hidden min-[360px]:inline">Source</span>
                  </Button>
                </div>
              )}
            </div>
            <div className="flex items-center justify-self-end sm:gap-1">
              <NotificationsPopover />
              <ThemeToggle />
            </div>
          </header>
          {material.isLoading ? (
            <div
              className="mx-auto w-full max-w-3xl space-y-5 px-5 py-10 sm:px-10"
              aria-label="Loading document"
              aria-busy="true"
            >
              <Skeleton className="size-12" />
              <Skeleton className="h-9 w-2/3" />
              <Skeleton className="h-40 w-full" />
            </div>
          ) : material.error || !material.data ? (
            <QueryErrorState
              variant="page"
              className="min-h-0 flex-1 overflow-y-auto"
              title={
                material.error?.data?.code === "NOT_FOUND"
                  ? "Document not found"
                  : "The document couldn’t be opened"
              }
              error={material.error}
              refetch={material.refetch}
              fetchStatus={material.fetchStatus}
              fallback={
                <Button asChild variant="outline">
                  <Link href="/library">Back to library</Link>
                </Button>
              }
            />
          ) : (
            <>
              <div
                ref={notesScroll}
                hidden={source}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
              >
                <div
                  className={cn(
                    "mx-auto w-full max-w-[49rem] px-5 pt-2 pb-24 sm:px-9 lg:px-12 lg:pt-14",
                    !source &&
                      "animate-[workspace-enter_200ms_var(--ease-out)_both] motion-reduce:animate-[fade-in_200ms_var(--ease-out)_both]",
                  )}
                >
                  <MobileBreadcrumb title={material.data.title} />
                  <div className="mb-7 border-b border-border pb-6 sm:mb-9 sm:pb-7">
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <span
                        className="grid size-12 place-items-center rounded-lg bg-accent text-accent-foreground"
                        aria-hidden="true"
                      >
                        {material.data.fileType === "pdf" ? (
                          <FilePdf className="size-7" weight="duotone" />
                        ) : (
                          <FileDoc className="size-7" weight="duotone" />
                        )}
                      </span>
                      {documentOptions}
                    </div>
                    <h1 className="text-[1.75rem] leading-tight font-medium tracking-tight wrap-anywhere sm:text-[2rem]">
                      {material.data.title}
                    </h1>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                      <span>{material.data.fileType.toUpperCase()}</span>
                      <time dateTime={new Date(material.data.createdAt).toISOString()}>
                        {new Date(material.data.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </time>
                      {!ready && <MaterialStatus status={currentStatus ?? material.data.status} />}
                    </div>
                  </div>
                  {status.error && (
                    <QueryErrorState
                      variant="inline"
                      className="mb-4"
                      title="The document status couldn’t be checked"
                      error={status.error}
                      refetch={status.refetch}
                      fetchStatus={status.fetchStatus}
                      retryLabel="Check status"
                    />
                  )}
                  {processing ? (
                    <section aria-busy="true" aria-live="polite" className="space-y-4">
                      <h2 className="text-xl font-medium">Preparing your study notes</h2>
                      <LatticeLoader
                        status="working"
                        label={
                          currentStatus === "extracted" || currentStatus === "analyzing"
                            ? "Generating study notes"
                            : "Extracting text"
                        }
                        cellSize={4}
                        gap={1.5}
                        fontSize={13}
                        className="text-muted-foreground"
                      />
                      <p className="text-sm text-muted-foreground">
                        {currentStatus === "extracted" || currentStatus === "analyzing"
                          ? "Generating your overview, topics, and study guide."
                          : "Extracting readable text from your document."}{" "}
                        You can open Source in the meantime.
                      </p>
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                    </section>
                  ) : currentStatus === "error" ? (
                    <ErrorState
                      title="Study notes aren’t available"
                      description={
                        canRetryAnalysis
                          ? "Your document is saved. Retry analysis without uploading it again, or read the original."
                          : (status.data?.errorMessage ??
                            material.data.errorMessage ??
                            "Read the original or upload a new copy to try again.")
                      }
                      actions={
                        <>
                          {canRetryAnalysis && (
                            <Button
                              disabled={retryAnalysis.isPending}
                              onClick={() => retryAnalysis.mutate({ id: materialId })}
                            >
                              {retryAnalysis.isPending ? "Starting analysis…" : "Retry analysis"}
                            </Button>
                          )}
                          <Button variant="outline" onClick={() => viewSource()}>
                            View source
                          </Button>
                          {!canRetryAnalysis && (
                            <UploadDocument label="Upload a new copy" variant="outline" />
                          )}
                        </>
                      }
                    />
                  ) : isHandoff ? (
                    <section className="space-y-3" aria-live="polite">
                      <h2 className="text-xl font-medium">Your study notes are ready</h2>
                      <p className="text-sm text-muted-foreground">
                        Read the overview, explore the topics, or ask about your notes.
                      </p>
                      <Button onClick={() => setStartedAfterProcessing(true)}>
                        Start studying
                      </Button>
                    </section>
                  ) : (
                    ready && (
                      <DocumentAnalysis
                        materialId={materialId}
                        section={section}
                        selectedTopicId={selectedTopic}
                        savedTopicId={savedTopic}
                        topicsQuery={topics}
                        saveFailed={saveFailed}
                        retrySave={retrySave}
                        onTopic={(topic) => selectSection("topics", topic)}
                        onResources={(topic) => selectSection("resources", topic)}
                        onPractice={() => selectSection("practice")}
                        onSource={viewSource}
                        onAsk={(text) => {
                          setSuggestion({ text });
                          setTutorPreference(true);
                        }}
                      />
                    )
                  )}
                </div>
              </div>
              {source && (
                <div
                  ref={sourceScroll}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
                >
                  <div
                    className={cn(
                      "mx-auto w-full animate-[workspace-enter_200ms_var(--ease-out)_both] px-5 pt-2 pb-24 motion-reduce:animate-[fade-in_200ms_var(--ease-out)_both] sm:px-9 lg:pt-10",
                      material.data.fileType === "pdf" ? "max-w-[64rem]" : "max-w-[49rem] lg:px-12",
                    )}
                  >
                    <MobileBreadcrumb title={material.data.title} />
                    <div className="mb-5 flex items-start justify-between gap-3">
                      <h1 className="min-w-0 text-2xl font-medium tracking-tight wrap-anywhere">
                        {material.data.title}
                      </h1>
                      {documentOptions}
                    </div>
                    {sourceFileType ? (
                      <MaterialSource
                        materialId={materialId}
                        fileType={sourceFileType}
                        page={location.page}
                        heading={location.heading}
                        onPage={(page) => navigate({ view: "source", reference: { page } }, true)}
                      />
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        A preview isn’t available for this file format. Use Document options to
                        download the original.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
      {ready && (
        <MaterialTutor
          materialId={materialId}
          linkedChatId={location.chatId}
          onChatChange={(chatId, replace) => {
            if (!replace) setTutorPreference(true);
            navigate({ view: "chat", chatId }, replace);
          }}
          docked={docked}
          open={tutorOpen}
          suggestion={suggestion}
          setOpen={setTutorPreference}
          onSource={viewSource}
        />
      )}
      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document?</AlertDialogTitle>
            <AlertDialogDescription>
              <span className="font-medium wrap-anywhere text-foreground">
                {material.data?.title}
              </span>{" "}
              and all of its study data will be permanently removed. This cannot be undone.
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
    </div>
  );
}
