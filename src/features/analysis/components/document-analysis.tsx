"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkSimple,
  BookOpen,
  CaretDown,
  ChatCircleText,
  FileText,
  List,
  ListBullets,
  Video,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { TopicResources } from "@/features/resources/components/topic-resources";
import { trpc } from "@/lib/trpc/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StudyText } from "@/components/shared/study-text";
import { TutorChat } from "@/features/tutor/components/tutor-chat";
import { cn } from "@/lib/utils";

const tabs = [
  { value: "overview", label: "Overview", icon: FileText },
  { value: "topics", label: "Topics", icon: ListBullets },
  { value: "guide", label: "Study Guide", icon: BookOpen },
  { value: "ask", label: "Ask", icon: ChatCircleText },
  { value: "resources", label: "Resources", icon: Video },
] as const;
type StudyTab = (typeof tabs)[number]["value"];

type Topic = { id: string; title: string; summary: string; order: number };

// ─── Topic outline sidebar / picker shared state ───────────────────────────

function useTopicNavigation(
  topics: Topic[] | undefined,
  selectedTopicId: string | null,
  onSelect: (id: string) => void,
) {
  const index = topics?.findIndex((t) => t.id === selectedTopicId) ?? -1;
  const hasPrev = index > 0;
  const hasNext = topics ? index < topics.length - 1 && index >= 0 : false;

  const goTo = useCallback(
    (id: string) => {
      onSelect(id);
    },
    [onSelect],
  );

  const goPrev = useCallback(() => {
    if (topics && hasPrev) goTo(topics[index - 1].id);
  }, [topics, hasPrev, index, goTo]);

  const goNext = useCallback(() => {
    if (topics && hasNext) goTo(topics[index + 1].id);
  }, [topics, hasNext, index, goTo]);

  return { hasPrev, hasNext, goPrev, goNext, currentIndex: index };
}

// ─── Desktop topic outline sidebar ─────────────────────────────────────────

function TopicSidebar({
  topics,
  selectedId,
  savedId,
  onSelect,
}: {
  topics: Topic[];
  selectedId: string | null;
  savedId: string | null;
  onSelect: (id: string) => void;
}) {
  const listRef = useRef<HTMLOListElement>(null);

  // Scroll active item into view when selection changes
  useEffect(() => {
    if (!selectedId || !listRef.current) return;
    const el = listRef.current.querySelector(
      `[data-topic-id="${selectedId}"]`,
    ) as HTMLElement | null;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  return (
    <nav
      aria-label="Topic outline"
      className="flex h-full flex-col overflow-hidden"
    >
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-4 py-3">
        <ListBullets
          className="size-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <span className="text-sm font-medium">Topics</span>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {topics.length}
        </span>
      </div>
      <ol
        ref={listRef}
        className="flex-1 overflow-y-auto py-1.5"
        aria-label={`${topics.length} topics`}
      >
        {topics.map((topic, i) => {
          const active = topic.id === selectedId;
          const saved = topic.id === savedId && topic.id !== selectedId;
          return (
            <li key={topic.id}>
              <button
                type="button"
                data-topic-id={topic.id}
                aria-current={active ? "true" : undefined}
                aria-label={`Topic ${i + 1}: ${topic.title}${saved ? " (saved position)" : ""}`}
                onClick={() => onSelect(topic.id)}
                className={cn(
                  "group flex w-full items-start gap-2.5 rounded-md px-3 py-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-accent text-accent-foreground"
                    : "hover:bg-muted text-foreground",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded text-xs font-medium tabular-nums",
                    active
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground group-hover:bg-border",
                  )}
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block break-words text-sm leading-5",
                      active ? "font-medium" : "",
                    )}
                  >
                    {topic.title}
                  </span>
                  {saved && (
                    <span className="mt-0.5 flex items-center gap-1 text-xs text-primary">
                      <BookmarkSimple
                        weight="fill"
                        className="size-3"
                        aria-hidden="true"
                      />
                      Saved
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ─── Mobile topic picker (sheet-like dropdown) ──────────────────────────────

function MobileTopicPicker({
  topics,
  selectedId,
  savedId,
  currentIndex,
  onSelect,
}: {
  topics: Topic[];
  selectedId: string | null;
  savedId: string | null;
  currentIndex: number;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = topics.find((t) => t.id === selectedId);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={current ? `Topic ${currentIndex + 1}: ${current.title}. Open topic picker` : "Pick a topic"}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {current ? (
          <>
            <span className="flex size-5 shrink-0 items-center justify-center rounded bg-accent text-xs font-medium text-primary tabular-nums">
              {currentIndex + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {current.title}
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm text-muted-foreground">
            Pick a topic to study
          </span>
        )}
        <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          {currentIndex >= 0 && (
            <span className="tabular-nums">
              {currentIndex + 1}/{topics.length}
            </span>
          )}
          <CaretDown
            className={cn(
              "size-4 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Topic list"
          className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-border bg-surface shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <span className="text-xs font-medium text-muted-foreground">
              {topics.length} topics
            </span>
            <button
              type="button"
              aria-label="Close topic picker"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
          <ol>
            {topics.map((topic, i) => {
              const active = topic.id === selectedId;
              const saved = topic.id === savedId && topic.id !== selectedId;
              return (
                <li key={topic.id}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onSelect(topic.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-start gap-2.5 px-3 py-2.5 text-left outline-none focus-visible:bg-muted min-h-11 touch-manipulation",
                      active ? "bg-accent" : "hover:bg-muted",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded text-xs tabular-nums",
                        active
                          ? "bg-primary/15 font-medium text-primary"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block break-words text-sm leading-5",
                          active ? "font-medium text-accent-foreground" : "",
                        )}
                      >
                        {topic.title}
                      </span>
                      {saved && (
                        <span className="mt-0.5 flex items-center gap-1 text-xs text-primary">
                          <BookmarkSimple
                            weight="fill"
                            className="size-3"
                            aria-hidden="true"
                          />
                          Saved position
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}

// ─── Topic reading pane ─────────────────────────────────────────────────────

function TopicPane({
  topics,
  selectedId,
  savedId,
  savingId,
  failedId,
  previousSavedTitle,
  onSelect,
  onSetResume,
  onRetryPosition,
}: {
  topics: Topic[];
  selectedId: string | null;
  savedId: string | null;
  savingId: string | null;
  failedId: string | null;
  previousSavedTitle?: string;
  onSelect: (id: string) => void;
  onSetResume: (id: string) => void;
  onRetryPosition: () => void;
}) {
  const { hasPrev, hasNext, goPrev, goNext, currentIndex } =
    useTopicNavigation(topics, selectedId, onSelect);
  const topic = topics.find((t) => t.id === selectedId);
  const paneRef = useRef<HTMLDivElement>(null);

  // Scroll pane to top when topic changes
  useEffect(() => {
    paneRef.current?.scrollTo({ top: 0 });
  }, [selectedId]);

  if (topics.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <List
          className="mb-3 size-10 text-muted-foreground/40"
          aria-hidden="true"
        />
        <p className="text-sm text-muted-foreground">
          No topics were found in this document.
        </p>
      </div>
    );
  }

  if (!topic) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
        <ListBullets
          className="size-10 text-muted-foreground/40"
          aria-hidden="true"
        />
        <div>
          <p className="text-sm font-medium">Pick a topic to study</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Select any topic from the outline to read its summary.
          </p>
        </div>
        <Button onClick={() => onSelect(topics[0].id)}>
          Start with topic 1
        </Button>
      </div>
    );
  }

  return (
    <div ref={paneRef} className="flex flex-1 flex-col overflow-y-auto">
      {/* Reading area */}
      <article
        className="mx-auto w-full max-w-2xl flex-1 px-5 py-6 sm:px-8 sm:py-8"
        aria-label={`Topic ${currentIndex + 1}: ${topic.title}`}
      >
        {/* Number + title */}
        <div className="mb-5">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Topic {currentIndex + 1} of {topics.length}
          </span>
          <h2
            id={`topic-${topic.id}`}
            className="mt-1 scroll-mt-4 text-xl font-semibold leading-tight text-foreground sm:text-2xl"
          >
            {topic.title}
          </h2>
        </div>

        {/* Divider */}
        <div className="mb-5 h-px bg-border" aria-hidden="true" />

        {/* Summary */}
        <div className="text-[0.9375rem] leading-relaxed">
          <StudyText text={topic.summary} />
        </div>

        {/* Resume point status */}
        <div className="mt-8 border-t border-border pt-5">
          {savedId === topic.id ? (
            <p
              role="status"
              className="flex items-center gap-1.5 text-sm font-medium text-primary"
            >
              <BookmarkSimple weight="fill" className="size-4" aria-hidden="true" />
              Resume point saved here
            </p>
          ) : failedId === topic.id ? (
            <div className="rounded-lg border border-destructive/35 bg-destructive/5 p-3">
              <div role="alert" className="flex items-start gap-2">
                <WarningCircle
                  className="mt-0.5 size-5 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <div className="min-w-0 text-sm">
                  <p className="font-medium">Resume point couldn't be saved.</p>
                  {previousSavedTitle && (
                    <p className="mt-1 break-words text-muted-foreground">
                      Still saved at &ldquo;{previousSavedTitle}&rdquo;.
                    </p>
                  )}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={onRetryPosition}
              >
                Retry save
              </Button>
            </div>
          ) : savingId === topic.id ? (
            <Skeleton
              role="status"
              aria-label="Saving resume point"
              className="h-5 w-36"
            />
          ) : (
            <Button
              size="sm"
              variant="ghost"
              className="text-primary"
              aria-label={`Save resume point at: ${topic.title}`}
              onClick={() => onSetResume(topic.id)}
            >
              <BookmarkSimple aria-hidden="true" />
              Save as resume point
            </Button>
          )}
        </div>
      </article>

      {/* Prev / Next navigation bar */}
      <nav
        aria-label="Topic navigation"
        className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur-sm"
      >
        <Button
          variant="outline"
          size="sm"
          disabled={!hasPrev}
          onClick={goPrev}
          aria-label={
            hasPrev
              ? `Previous: ${topics[currentIndex - 1].title}`
              : "No previous topic"
          }
          className="min-w-0 max-w-[45%]"
        >
          <ArrowLeft className="shrink-0" aria-hidden="true" />
          <span className="truncate">
            {hasPrev ? topics[currentIndex - 1].title : "Previous"}
          </span>
        </Button>

        <span
          aria-hidden="true"
          className="shrink-0 text-xs tabular-nums text-muted-foreground"
        >
          {currentIndex + 1} / {topics.length}
        </span>

        <Button
          variant="outline"
          size="sm"
          disabled={!hasNext}
          onClick={goNext}
          aria-label={
            hasNext
              ? `Next: ${topics[currentIndex + 1].title}`
              : "No next topic"
          }
          className="min-w-0 max-w-[45%]"
        >
          <span className="truncate">
            {hasNext ? topics[currentIndex + 1].title : "Next"}
          </span>
          <ArrowRight className="shrink-0" aria-hidden="true" />
        </Button>
      </nav>
    </div>
  );
}

// ─── Main DocumentAnalysis component ───────────────────────────────────────

export function DocumentAnalysis({
  materialId,
  savedTopic,
  savingTopic,
  failedTopic,
  onRetryPosition,
}: {
  materialId: string;
  savedTopic: string | null;
  savingTopic: string | null;
  failedTopic: string | null;
  onRetryPosition: () => void;
}) {
  const params = useSearchParams();
  const tab: StudyTab =
    tabs.find((item) => item.value === params.get("tab"))?.value ?? "overview";
  const urlTopic = params.get("topic");

  // selectedTopicId: the topic the user is looking at in the Topics tab
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(
    urlTopic && tab === "topics" ? urlTopic : null,
  );

  const guide = trpc.analysis.getStudyGuide.useQuery({ id: materialId });
  const topicsQuery = trpc.analysis.getTopics.useQuery({ id: materialId });
  const topics = topicsQuery.data ?? [];

  // On first topic tab open, select the saved topic or first topic
  const prevTab = useRef(tab);
  useEffect(() => {
    if (tab === "topics" && prevTab.current !== "topics") {
      // Coming into topics tab: pick URL topic > saved topic > first topic
      const fromUrl = urlTopic && topics.some((t) => t.id === urlTopic) ? urlTopic : null;
      const fromSaved = savedTopic && topics.some((t) => t.id === savedTopic) ? savedTopic : null;
      setSelectedTopicId(fromUrl ?? fromSaved ?? topics[0]?.id ?? null);
    }
    prevTab.current = tab;
  }, [tab, urlTopic, savedTopic, topics]);

  // When URL topic changes (deep link) while on topics tab, follow it
  useEffect(() => {
    if (tab !== "topics") return;
    if (!urlTopic) return;
    if (topics.length === 0) return;
    const valid = topics.some((t) => t.id === urlTopic);
    setSelectedTopicId(valid ? urlTopic : topics[0]?.id ?? null);
  }, [urlTopic, topics, tab]);

  // Sync selected topic to URL and trigger position save
  const handleSelectTopic = useCallback(
    (id: string) => {
      setSelectedTopicId(id);
      const url = new URL(window.location.href);
      url.searchParams.set("tab", "topics");
      url.searchParams.set("topic", id);
      window.history.replaceState(null, "", url);
    },
    [],
  );

  // "Save as resume point" — just sets the URL topic (workspace records it)
  const handleSetResume = useCallback((id: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "topics");
    url.searchParams.set("topic", id);
    window.history.replaceState(null, "", url);
  }, []);

  function switchTab(value: string) {
    if (!tabs.some((item) => item.value === value)) return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", value);
    url.searchParams.delete("topic");
    window.history.replaceState(null, "", url);
  }

  const previousTopicTitle = topics.find((t) => t.id === savedTopic)?.title;
  const firstTopic = topics[0];
  const isTopicsTab = tab === "topics";
  const activeQuery = isTopicsTab || tab === "resources" ? topicsQuery : guide;
  const { isLoading: loading, error } = activeQuery;

  return (
    <Tabs value={tab} onValueChange={switchTab} className="@container/study min-w-0 gap-0">
      <div className="overflow-x-auto overscroll-x-contain border-b border-border">
        <TabsList
          variant="line"
          aria-label="Study workspace"
          className="min-h-11 min-w-full justify-start gap-1 p-0 sm:gap-3 md:min-h-9 group-data-[orientation=horizontal]/tabs:h-auto"
        >
          {tabs.map((item) => (
            <TabsTrigger
              key={item.value}
              value={item.value}
              className="min-h-11 flex-none gap-2 px-3.5 group-data-[orientation=horizontal]/tabs:after:bottom-0 data-[state=active]:text-primary sm:px-4 md:min-h-9 dark:data-[state=active]:text-primary"
            >
              <item.icon className="size-[17px]" aria-hidden="true" />
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent key={tab} value={tab} className="pt-5 sm:pt-6">
        {tab === "ask" ? (
          <TutorChat materialId={materialId} />
        ) : loading ? (
          <section
            aria-busy="true"
            aria-label={isTopicsTab ? "Fetching topics" : "Fetching study content"}
            className="space-y-4 rounded-xl border border-border bg-surface p-6"
          >
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </section>
        ) : error ? (
          <div role="alert" className="space-y-3">
            <p className="text-destructive">{error.message}</p>
            <Button variant="outline" onClick={() => void activeQuery.refetch()}>
              Retry
            </Button>
          </div>
        ) : isTopicsTab ? (
          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            {/* Desktop: sidebar + pane */}
            <div className="hidden lg:flex lg:min-h-[520px]">
              {/* Sidebar */}
              <div className="w-64 shrink-0 border-r border-border xl:w-72">
                <TopicSidebar
                  topics={topics}
                  selectedId={selectedTopicId}
                  savedId={savedTopic}
                  onSelect={handleSelectTopic}
                />
              </div>

              {/* Reading pane */}
              <TopicPane
                topics={topics}
                selectedId={selectedTopicId}
                savedId={savedTopic}
                savingId={savingTopic}
                failedId={failedTopic}
                previousSavedTitle={previousTopicTitle}
                onSelect={handleSelectTopic}
                onSetResume={handleSetResume}
                onRetryPosition={onRetryPosition}
              />
            </div>

            {/* Mobile: picker + pane */}
            <div className="flex flex-col lg:hidden">
              {/* Topic picker */}
              <div className="border-b border-border p-3">
                <MobileTopicPicker
                  topics={topics}
                  selectedId={selectedTopicId}
                  savedId={savedTopic}
                  currentIndex={topics.findIndex((t) => t.id === selectedTopicId)}
                  onSelect={handleSelectTopic}
                />
              </div>

              {/* Mobile pane (no sidebar) */}
              <TopicPane
                topics={topics}
                selectedId={selectedTopicId}
                savedId={savedTopic}
                savingId={savingTopic}
                failedId={failedTopic}
                previousSavedTitle={previousTopicTitle}
                onSelect={handleSelectTopic}
                onSetResume={handleSetResume}
                onRetryPosition={onRetryPosition}
              />
            </div>
          </div>
        ) : tab === "resources" ? (
          <TopicResources materialId={materialId} topics={topicsQuery.data ?? []} />
        ) : !guide.data ? (
          <p role="alert" className="text-destructive">
            No study guide was found. Refresh or upload the document again.
          </p>
        ) : tab === "overview" ? (
          <div className="grid min-w-0 gap-4 @min-[47rem]/study:grid-cols-[minmax(0,1fr)_17rem] @min-[66rem]/study:grid-cols-[minmax(0,1fr)_20rem]">
            <section aria-labelledby="document-overview" className="min-w-0 rounded-xl border border-border bg-surface p-5 sm:p-7 lg:p-8">
              <div className="mb-5 flex items-center gap-3">
                <FileText className="size-5 shrink-0 text-primary" weight="duotone" aria-hidden="true" />
                <h2 id="document-overview" className="text-xl font-medium tracking-tight sm:text-2xl">Document overview</h2>
              </div>
              <div className="[&>div]:max-w-[68ch] [&>div]:leading-7 sm:[&>div]:text-base sm:[&>div]:leading-8">
                <StudyText text={guide.data.overview} />
              </div>
              <p className="mt-6 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
                Generated from your document. Check important details against the original.
              </p>
            </section>
            <section aria-labelledby="study-document" className="-order-1 min-w-0 self-start rounded-xl border border-border bg-accent/30 p-5 sm:p-6 @min-[47rem]/study:order-none">
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                  <BookOpen className="size-5" weight="duotone" aria-hidden="true" />
                </span>
                <h2 id="study-document" className="text-lg font-medium tracking-tight">Study this document</h2>
              </div>
              {topicsQuery.isLoading ? (
                <div className="mt-4 space-y-3" aria-busy="true" aria-label="Fetching topics">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : topicsQuery.error ? (
                <p className="mt-3 text-sm leading-6 text-muted-foreground">Open Topics to retry loading the outline.</p>
              ) : firstTopic ? (
                <>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {topics.length} {topics.length === 1 ? "topic" : "topics"} in your study outline.
                  </p>
                  <p className="mt-4 border-t border-border pt-4 text-sm leading-6 wrap-anywhere">
                    <span className="block text-xs text-muted-foreground">First topic</span>
                    <span className="font-medium">{firstTopic.title}</span>
                  </p>
                  <Button className="mt-4 w-full justify-between" onClick={() => handleSelectTopic(firstTopic.id)}>
                    Start studying
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </>
              ) : (
                <p className="mt-3 text-sm leading-6 text-muted-foreground">No topics were found. You can still read the overview or ask about the document.</p>
              )}
            </section>
          </div>
        ) : (
          /* guide tab */
          <section className="space-y-8">
            <div>
              <h2 className="text-xl font-medium">Key concepts</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                The ideas and definitions to revisit while you study.
              </p>
              <dl className="mt-5 grid gap-4 md:grid-cols-2">
                {guide.data.keyConcepts.map((concept, index) => (
                  <div
                    key={index}
                    className="rounded-xl border border-border bg-surface p-5"
                  >
                    <dt className="mb-3 text-lg font-medium text-primary">
                      {concept.term}
                    </dt>
                    <dd>
                      <StudyText text={concept.definition} />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            {guide.data.keyTerms.length > 0 && (
              <div>
                <h3 className="text-lg font-medium">Glossary</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Terms from your document.
                </p>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {guide.data.keyTerms.map((term, index) => {
                    const definition = guide.data!.keyConcepts.find(
                      (c) => c.term.toLowerCase() === term.toLowerCase(),
                    )?.definition;
                    return (
                      <div
                        key={index}
                        className="rounded-lg border border-border bg-surface p-4"
                      >
                        <dt className="font-medium text-primary">{term}</dt>
                        <dd className="mt-2 text-sm leading-6 text-muted-foreground">
                          {definition ??
                            "Mentioned in your notes. Use Ask to explore this term."}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              AI-generated from your document. Check important details against
              the original.
            </p>
          </section>
        )}
      </TabsContent>
    </Tabs>
  );
}
