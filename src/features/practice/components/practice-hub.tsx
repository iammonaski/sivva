"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowSquareOut,
  BookOpen,
  Cards,
  CaretDown,
  Check,
  ClipboardText,
  FileDoc,
  FilePdf,
  FileText,
  FolderSimple,
  ListChecks,
  MagnifyingGlass,
  Target,
} from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { Popover } from "radix-ui";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { MobileWorkspaceMenu } from "@/components/layout/workspace-menu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  updateStudyLocation,
  type SourceReference,
} from "@/features/materials/client/study-location";
import { materialPracticeInput } from "@/features/practice/schemas/flashcards";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import { DocumentPractice } from "./document-practice";
import { FlashcardDeck } from "./flashcard-deck";
import { PracticeNotePicker } from "./practice-note-picker";
import { PracticeSkeleton, type QuizSessionOptions } from "./quiz-parts";
import { TopicPractice } from "./topic-practice";

type Activity = "quiz" | "flashcards";
type QuizMode = "quiz" | "test";

function NoteFileIcon({ fileType }: { fileType?: string | null }) {
  if (fileType === "pdf")
    return <FilePdf className="size-4 shrink-0 text-primary" aria-hidden="true" />;
  if (fileType === "docx")
    return <FileDoc className="size-4 shrink-0 text-primary" aria-hidden="true" />;
  return <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />;
}

export function PracticeHub() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const utils = trpc.useUtils();
  const requestedMaterial = materialPracticeInput.safeParse({
    materialId: searchParams.get("material"),
  });
  const requestedTopic = searchParams.get("topic");
  const notes = trpc.practice.listNotes.useInfiniteQuery(
    { query: "" },
    { getNextPageParam: (page) => page.nextCursor },
  );
  const recent = notes.data?.pages[0]?.items;
  const requestedId = requestedMaterial.data?.materialId;
  const recentSelection = recent?.find(({ id }) => id === requestedId);
  const selected = trpc.practice.note.useQuery(
    requestedId && !recentSelection ? { materialId: requestedId } : skipToken,
  );
  const needsLookup = Boolean(requestedId && !recentSelection);
  const active = recentSelection ?? selected.data ?? recent?.[0];

  if (notes.isPending || (needsLookup && selected.isPending)) return <PracticeHubSkeleton />;

  if ((!recent && notes.error) || (needsLookup && selected.error)) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 py-10">
        <div role="alert" className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <p className="text-sm text-destructive">Practice notes couldn’t load.</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (notes.error) void notes.refetch();
              if (needsLookup && selected.error) void selected.refetch();
            }}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!active) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 py-10">
        <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <div className="space-y-1.5">
            <h1 className="text-lg font-medium">No notes ready for practice</h1>
            <p className="text-sm leading-6 text-muted-foreground">
              Upload a note in your library and wait for analysis to finish before practicing.
            </p>
          </div>
          <Button asChild>
            <Link href="/library">
              <FolderSimple aria-hidden="true" /> Go to Library
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const materialId = active.id;
  const noteHref = `/library/${encodeURIComponent(materialId)}`;
  const initialTopic = !requestedId || requestedId === materialId ? requestedTopic : null;

  function openSource(reference: SourceReference) {
    const params = updateStudyLocation(new URLSearchParams(), { view: "source", reference });
    router.push(`${noteHref}?${params.toString()}`);
  }

  return (
    <PracticeWorkspace
      key={`${materialId}:${initialTopic ?? ""}`}
      active={active}
      materialId={materialId}
      noteHref={noteHref}
      initialTopic={initialTopic}
      onSelectNote={(note) => {
        if (note.id === materialId) return;
        utils.practice.note.setData({ materialId: note.id }, note);
        const url = new URL(window.location.href);
        url.searchParams.set("material", note.id);
        url.searchParams.delete("topic");
        window.history.replaceState(null, "", url);
      }}
      onSource={openSource}
    />
  );
}

function PracticeWorkspace({
  active,
  materialId,
  noteHref,
  initialTopic,
  onSelectNote,
  onSource,
}: {
  active: { id: string; title: string; fileName: string };
  materialId: string;
  noteHref: string;
  initialTopic: string | null;
  onSelectNote: (note: { id: string; title: string; fileName: string }) => void;
  onSource: (reference: SourceReference) => void;
}) {
  const [activity, setActivity] = useState<Activity>("quiz");
  const [quizMode, setQuizMode] = useState<QuizMode>("quiz");
  const [testStarted, setTestStarted] = useState(false);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number | null>(30);
  const [questionCount, setQuestionCount] = useState<5 | 10 | 15 | 20 | 40>(20);
  const [topicId, setTopicId] = useState(initialTopic ?? "");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const mainPanelRef = useRef<HTMLDivElement>(null);

  const material = trpc.material.getById.useQuery({ id: materialId });
  const overview = trpc.analysis.getOverview.useQuery({ id: materialId });
  const topics = trpc.analysis.getTopics.useQuery({ id: materialId });

  const activeTopic = topics.data?.find(({ id }) => id === topicId);
  const session: QuizSessionOptions = {
    mode: quizMode,
    timed: false,
    autoStart: quizMode === "test" && testStarted,
    timeLimitMinutes: quizMode === "test" ? timeLimitMinutes : null,
    questionCount,
  };

  const scopeControl: ReactNode = (
    <div className="space-y-2.5">
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Target className="size-3.5 text-primary" aria-hidden="true" />
        Scope
      </span>
      {topics.isPending ? (
        <div role="status" aria-label="Loading quiz scope" className="flex flex-wrap gap-2">
          <Skeleton className="h-7 w-20 rounded-full md:h-8 md:w-24" />
          <Skeleton className="h-7 w-28 rounded-full md:h-8 md:w-32" />
          <Skeleton className="h-7 w-24 rounded-full md:h-8 md:w-28" />
        </div>
      ) : (
        <ScopeSelector
          topics={topics.data ?? []}
          activeTopicId={activeTopic?.id ?? ""}
          onSelect={setTopicId}
        />
      )}
      {topics.error && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <p role="alert" className="text-xs text-muted-foreground">
            Topics couldn’t load. You can still practice the entire note.
          </p>
          <Button variant="ghost" size="sm" onClick={() => void topics.refetch()}>
            Retry topics
          </Button>
        </div>
      )}
    </div>
  );

  const quizControls: ReactNode = <div className="space-y-4">{scopeControl}</div>;

  const mobileModeValue =
    activity === "flashcards" ? "flashcards" : quizMode === "test" ? "test" : "quiz";
  const mobileModeLabel =
    mobileModeValue === "flashcards" ? "Cards" : mobileModeValue === "test" ? "Test" : "Quiz";

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface dark:bg-background">
      <header
        aria-label="Practice workspace"
        className="flex min-h-14 shrink-0 items-center justify-between gap-1.5 border-b border-border bg-surface px-3 py-2 sm:px-5 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center md:gap-3 md:py-1 dark:bg-background"
      >
        <div className="min-w-0 flex-1 md:max-w-xs md:flex-none">
          <PracticeNotePicker note={active} onSelect={onSelectNote} />
        </div>

        <div
          role="tablist"
          aria-label="Practice activity"
          className="hidden gap-0.5 justify-self-center rounded-lg bg-muted/65 p-0.5 md:flex"
        >
          <Button
            type="button"
            role="tab"
            size="sm"
            variant="ghost"
            aria-selected={activity === "quiz"}
            onClick={() => setActivity("quiz")}
            className={cn(
              "min-w-11 gap-1.5 px-2.5",
              activity === "quiz"
                ? "bg-surface text-foreground hover:bg-surface"
                : "text-muted-foreground",
            )}
          >
            <ListChecks aria-hidden="true" />
            <span>Quiz</span>
          </Button>
          <Button
            type="button"
            role="tab"
            size="sm"
            variant="ghost"
            aria-selected={activity === "flashcards"}
            onClick={() => setActivity("flashcards")}
            className={cn(
              "min-w-11 gap-1.5 px-2.5",
              activity === "flashcards"
                ? "bg-surface text-foreground hover:bg-surface"
                : "text-muted-foreground",
            )}
          >
            <Cards aria-hidden="true" />
            <span>Flashcards</span>
          </Button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 md:gap-2 md:justify-self-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Practice mode: ${mobileModeLabel}`}
                className="shrink-0 gap-1.5 px-2.5 md:hidden"
              >
                {mobileModeValue === "flashcards" ? (
                  <Cards className="text-primary" aria-hidden="true" />
                ) : mobileModeValue === "test" ? (
                  <ClipboardText className="text-primary" aria-hidden="true" />
                ) : (
                  <ListChecks className="text-primary" aria-hidden="true" />
                )}
                <span>{mobileModeLabel}</span>
                <CaretDown className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Practice mode</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup
                value={mobileModeValue}
                onValueChange={(value) => {
                  if (value === "flashcards") {
                    setActivity("flashcards");
                  } else if (value === "test") {
                    setActivity("quiz");
                    setQuizMode("test");
                    setTestStarted(false);
                  } else {
                    setActivity("quiz");
                    setQuizMode("quiz");
                    setTestStarted(false);
                  }
                }}
              >
                <DropdownMenuRadioItem value="quiz">
                  <ListChecks aria-hidden="true" />
                  Quiz
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="test">
                  <ClipboardText aria-hidden="true" />
                  Test mode
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="flashcards">
                  <Cards aria-hidden="true" />
                  Flashcards
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {activity === "quiz" && (
            <Button
              type="button"
              size="sm"
              variant={quizMode === "test" ? "secondary" : "outline"}
              aria-pressed={quizMode === "test"}
              onClick={() => {
                setQuizMode((prev) => (prev === "test" ? "quiz" : "test"));
                setTestStarted(false);
              }}
              className="hidden gap-1.5 md:inline-flex"
            >
              <ClipboardText aria-hidden="true" />
              <span className="hidden lg:inline">Test mode</span>
            </Button>
          )}
          <NotificationsPopover />
          <ThemeToggle className="hidden lg:inline-flex" />
          <MobileWorkspaceMenu />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          ref={mainPanelRef}
          role="tabpanel"
          aria-label={activity === "quiz" ? "Quiz practice" : "Flashcards practice"}
          className="min-w-0 flex-1 overflow-y-auto bg-surface dark:bg-background"
        >
          <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-8 sm:px-8 sm:pt-6">
            {activity === "quiz" ? (
              quizMode === "test" && !testStarted ? (
                <TestSetupPanel
                  timeLimitMinutes={timeLimitMinutes}
                  questionCount={questionCount}
                  onTimeLimitChange={setTimeLimitMinutes}
                  onQuestionCountChange={setQuestionCount}
                  onStart={() => setTestStarted(true)}
                  onBack={() => setQuizMode("quiz")}
                />
              ) : quizMode === "test" ? (
                <DocumentPractice
                  key="test:whole-note"
                  materialId={materialId}
                  onSource={onSource}
                  session={session}
                  onBackToSetup={() => {
                    setTestStarted(false);
                  }}
                />
              ) : topics.isPending && topicId ? (
                <PracticeSkeleton label="Loading topic practice" />
              ) : activeTopic ? (
                <TopicPractice
                  key={`${quizMode}:${activeTopic.id}`}
                  materialId={materialId}
                  topicId={activeTopic.id}
                  topicTitle={activeTopic.title}
                  onSource={onSource}
                  defaultOpen
                  session={session}
                  controls={quizControls}
                />
              ) : (
                <DocumentPractice
                  key={quizMode}
                  materialId={materialId}
                  onSource={onSource}
                  session={session}
                  controls={quizControls}
                />
              )
            ) : (
              <FlashcardDeck materialId={materialId} variant="hub" />
            )}
          </div>
        </div>

        <aside
          aria-label="Current note details"
          className="w-full shrink-0 border-t border-border bg-background lg:w-80 lg:overflow-y-auto lg:border-t-0 lg:border-l xl:w-88 dark:bg-surface"
        >
          <button
            type="button"
            aria-expanded={detailsOpen}
            aria-controls="note-details-panel"
            onClick={() => setDetailsOpen((previous) => !previous)}
            className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:hidden"
          >
            <span className="min-w-0">
              <span className="block text-sm font-medium text-foreground">Note details</span>
              <span className="block truncate text-xs text-muted-foreground">
                Overview
                {topics.data?.length ? ` · ${topics.data.length} topics` : ""}
              </span>
            </span>
            <CaretDown
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
                detailsOpen && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>

          <div
            className={cn(
              "grid transition-[grid-template-rows,opacity,visibility] duration-[250ms] ease-[var(--ease-out)] motion-reduce:transition-none lg:visible lg:grid-rows-[1fr] lg:opacity-100",
              detailsOpen
                ? "visible grid-rows-[1fr] opacity-100"
                : "invisible grid-rows-[0fr] opacity-0",
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div id="note-details-panel" className="space-y-5 p-4 sm:space-y-6 sm:p-5">
                <section className="space-y-3 border-b border-border pb-5">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-md bg-accent">
                      <NoteFileIcon fileType={material.data?.fileType} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <h2 className="text-sm leading-5 font-medium wrap-anywhere">
                        {active.title}
                      </h2>
                      <p className="truncate text-xs text-muted-foreground" title={active.fileName}>
                        {active.fileName}
                        {material.data?.fileSize
                          ? ` · ${(material.data.fileSize / (1024 * 1024)).toFixed(2)} MB`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm" className="w-full justify-between">
                    <Link href={noteHref}>
                      <span className="flex items-center gap-2">
                        <BookOpen aria-hidden="true" />
                        Open in workspace
                      </span>
                      <ArrowSquareOut aria-hidden="true" />
                    </Link>
                  </Button>
                </section>

                <section className="space-y-2">
                  <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Overview
                  </h3>
                  {overview.isPending ? (
                    <div role="status" aria-label="Loading note overview" className="space-y-2">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-5/6" />
                      <Skeleton className="h-4 w-2/3" />
                    </div>
                  ) : overview.data?.overview ? (
                    <p className="text-sm leading-6 text-muted-foreground">
                      {overview.data.overview}
                    </p>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No overview available for this note.
                    </p>
                  )}
                </section>

                <section className="space-y-2.5 border-t border-border pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Topics
                    </h3>
                    {topics.data && topics.data.length > 0 && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {topics.data.length}
                      </span>
                    )}
                  </div>
                  {topics.isPending ? (
                    <div role="status" aria-label="Loading note topics" className="space-y-2">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-4/5" />
                    </div>
                  ) : topics.data && topics.data.length > 0 ? (
                    <ul className="space-y-1">
                      {topics.data.map((topic) => {
                        const isSelected = activity === "quiz" && topicId === topic.id;
                        return (
                          <li key={topic.id}>
                            <button
                              type="button"
                              onClick={() => {
                                setActivity("quiz");
                                setTopicId(topic.id);
                                setDetailsOpen(false);
                                if (window.innerWidth < 1024) {
                                  window.scrollTo({ top: 0 });
                                }
                                mainPanelRef.current?.scrollTo({ top: 0 });
                              }}
                              className={cn(
                                "w-full cursor-pointer rounded-md px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                                isSelected
                                  ? "bg-accent font-medium text-accent-foreground"
                                  : "text-foreground hover:bg-muted/70",
                              )}
                            >
                              <span className="block truncate">{topic.title}</span>
                              {topic.summary && (
                                <span className="mt-0.5 line-clamp-2 block text-xs leading-4 font-normal text-muted-foreground">
                                  {topic.summary}
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">No topics extracted.</p>
                  )}
                </section>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function TestSetupPanel({
  timeLimitMinutes,
  questionCount,
  onTimeLimitChange,
  onQuestionCountChange,
  onStart,
  onBack,
}: {
  timeLimitMinutes: number | null;
  questionCount: 5 | 10 | 15 | 20 | 40;
  onTimeLimitChange: (minutes: number | null) => void;
  onQuestionCountChange: (count: 5 | 10 | 15 | 20 | 40) => void;
  onStart: () => void;
  onBack: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section aria-labelledby="test-setup-title" className="mx-auto max-w-2xl space-y-6 py-4">
      <div className="space-y-2">
        <p className="text-xs font-medium tracking-wide text-primary uppercase">Test mode</p>
        <h1
          ref={heading}
          id="test-setup-title"
          tabIndex={-1}
          className="text-2xl font-medium tracking-tight sm:text-3xl"
        >
          Set up your test
        </h1>
        <p className="max-w-xl text-sm leading-6 text-muted-foreground">
          Answer questions from the whole note, then review your score and explanations after you
          submit.
        </p>
      </div>

      <div className="space-y-6 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="space-y-2">
          <h2 className="text-sm font-medium">Test scope</h2>
          <p className="text-sm text-muted-foreground">Questions from the whole note</p>
        </div>

        <div className="grid gap-5 border-t border-border pt-5 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="test-time-limit" className="block text-sm font-medium">
              Time limit
            </label>
            <p className="text-xs leading-5 text-muted-foreground">Choose how long you have.</p>
            <select
              id="test-time-limit"
              value={timeLimitMinutes ?? "none"}
              onChange={(event) =>
                onTimeLimitChange(event.target.value === "none" ? null : Number(event.target.value))
              }
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="none">No time limit</option>
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="test-question-count" className="block text-sm font-medium">
              Number of questions
            </label>
            <p className="text-xs leading-5 text-muted-foreground">Choose your test length.</p>
            <select
              id="test-question-count"
              value={questionCount}
              onChange={(event) =>
                onQuestionCountChange(Number(event.target.value) as 5 | 10 | 15 | 20 | 40)
              }
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value={5}>5 questions</option>
              <option value={10}>10 questions</option>
              <option value={15}>15 questions</option>
              <option value={20}>20 questions</option>
              <option value={40}>40 questions</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onBack}>
            Back to practice
          </Button>
          <Button type="button" onClick={onStart}>
            <ClipboardText aria-hidden="true" />
            Start test
          </Button>
        </div>
      </div>
    </section>
  );
}

const VISIBLE_TOPIC_LIMIT = 5;
const scopePillClass =
  "min-h-9 cursor-pointer rounded-full border px-3 py-1.5 text-xs transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out)] hover:-translate-y-px active:scale-[0.98] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:text-sm md:min-h-8 md:px-3.5";

function ScopeSelector({
  topics,
  activeTopicId,
  onSelect,
}: {
  topics: { id: string; title: string }[];
  activeTopicId: string;
  onSelect: (topicId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const hasOverflow = topics.length > VISIBLE_TOPIC_LIMIT + 1;
  const baseTopics = hasOverflow ? topics.slice(0, VISIBLE_TOPIC_LIMIT) : topics;
  const activeTopic = topics.find(({ id }) => id === activeTopicId);
  const visibleTopics =
    hasOverflow && activeTopic && !baseTopics.some(({ id }) => id === activeTopic.id)
      ? [...topics.slice(0, VISIBLE_TOPIC_LIMIT - 1), activeTopic]
      : baseTopics;
  const hiddenCount = topics.length - visibleTopics.length;

  const term = search.trim().toLowerCase();
  const filteredTopics = term
    ? topics.filter(({ title }) => title.toLowerCase().includes(term))
    : topics;

  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Quiz scope">
      <button
        type="button"
        role="radio"
        aria-checked={!activeTopicId}
        onClick={() => onSelect("")}
        className={cn(
          scopePillClass,
          !activeTopicId
            ? "border-primary bg-accent/70 font-medium text-accent-foreground"
            : "border-border bg-surface text-foreground hover:border-primary/50 hover:bg-muted/40",
        )}
      >
        All topics in note
      </button>

      {visibleTopics.map(({ id, title }) => {
        const selected = activeTopicId === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onSelect(id)}
            className={cn(
              scopePillClass,
              "max-w-full truncate",
              selected
                ? "border-primary bg-accent/70 font-medium text-accent-foreground"
                : "border-border bg-surface text-foreground hover:border-primary/50 hover:bg-muted/40",
            )}
          >
            {title}
          </button>
        );
      })}

      {hasOverflow && hiddenCount > 0 && (
        <Popover.Root
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (!nextOpen) setSearch("");
          }}
        >
          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={`Show all ${topics.length} topics`}
              className={cn(
                scopePillClass,
                "inline-flex items-center gap-1 border-dashed border-border bg-surface text-muted-foreground hover:border-primary/50 hover:bg-muted/40 hover:text-foreground",
              )}
            >
              <span>+{hiddenCount} more</span>
              <CaretDown className="size-3.5" aria-hidden="true" />
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              collisionPadding={12}
              aria-label="Choose a topic"
              className="z-50 flex max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2.5 rounded-xl border border-border bg-popover p-2.5 text-popover-foreground shadow-sm sm:w-80"
            >
              <div className="relative shrink-0">
                <MagnifyingGlass
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  autoComplete="off"
                  aria-label="Search topics"
                  placeholder="Search topics…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="max-h-64 min-h-0 overflow-y-auto overscroll-contain">
                {filteredTopics.length > 0 ? (
                  <ul aria-label="All topics" className="space-y-1">
                    {filteredTopics.map(({ id, title }) => {
                      const selected = activeTopicId === id;
                      return (
                        <li key={id}>
                          <button
                            type="button"
                            onClick={() => {
                              onSelect(id);
                              setOpen(false);
                              setSearch("");
                            }}
                            aria-current={selected ? "true" : undefined}
                            className={cn(
                              "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                              selected
                                ? "bg-muted font-medium text-foreground"
                                : "text-foreground hover:bg-muted/60",
                            )}
                          >
                            <span className="min-w-0 flex-1 truncate">{title}</span>
                            {selected && (
                              <Check
                                className="size-4 shrink-0 text-foreground"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
                    No matching topics.
                  </p>
                )}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}

export function PracticeHubSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading practice workspace"
      className="flex min-h-0 flex-1 flex-col bg-surface dark:bg-background"
    >
      <div className="flex min-h-14 items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-5 md:py-1">
        <Skeleton className="h-11 flex-1 md:h-9 md:w-52 md:flex-none" />
        <Skeleton className="hidden h-8 w-44 rounded-lg md:block" />
        <Skeleton className="h-11 w-40 shrink-0 md:h-8 md:w-28" />
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-6 sm:px-8 sm:py-8">
          <Skeleton className="h-10 w-56" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
        <div className="w-full space-y-4 border-t border-border bg-background p-5 lg:w-80 lg:border-t-0 lg:border-l dark:bg-surface">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}
