"use client";

import { useId, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowSquareOut,
  BookOpen,
  CaretDown,
  FileText,
  MagnifyingGlass,
  PlayCircle,
} from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";

// Keep Brave-backed searches out of the workspace until they’re ready to enable.
const showBraveReading = false;

const searchOptions = {
  staleTime: 30 * 60_000,
  retry: false,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
} as const;

type SearchKind = "videos" | "papers" | "web" | "textbooks";
type SearchError = { message: string; data?: { code?: string } | null };
type Resource = {
  title: string;
  url: string;
  detail: string;
  reason: string;
  thumbnail?: string;
};

function SearchSkeleton({ label, videos }: { label: string; videos: boolean }) {
  return (
    <div role="status" aria-label={label} className="divide-y divide-border border-t border-border">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex gap-3 px-2 py-4 sm:gap-4">
          <Skeleton className={videos ? "aspect-video w-20 shrink-0 sm:w-28" : "size-9 shrink-0"} />
          <div className="min-w-0 flex-1 space-y-2 py-0.5">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ResourceList({ resources }: { resources: Resource[] }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {resources.map(({ title, url, detail, reason, thumbnail }) => (
        <li key={url}>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="group/result flex items-start gap-3 rounded-md px-2 py-4 hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:gap-4"
          >
            {thumbnail ? (
              <div
                aria-hidden="true"
                className="relative aspect-video w-20 shrink-0 overflow-hidden rounded-sm bg-muted sm:w-28"
              >
                <PlayCircle className="absolute inset-0 m-auto size-5 text-muted-foreground" />
                <Image
                  src={thumbnail}
                  alt=""
                  fill
                  sizes="(min-width: 640px) 112px, 80px"
                  className="object-cover text-transparent"
                />
              </div>
            ) : (
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-sm bg-accent text-accent-foreground"
              >
                <FileText className="size-4" />
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p
                className={cn(
                  "text-sm font-medium wrap-anywhere underline-offset-4 group-hover/result:text-primary group-hover/result:underline sm:text-base",
                  thumbnail && "max-sm:line-clamp-2",
                )}
              >
                {title}
                <span className="sr-only"> (opens in a new tab)</span>
              </p>
              <p className="text-xs wrap-anywhere text-muted-foreground">{detail}</p>
              <p
                className={cn(
                  "text-xs leading-5 wrap-anywhere text-muted-foreground sm:text-sm",
                  thumbnail && "max-sm:line-clamp-2",
                )}
              >
                {reason}
              </p>
            </div>
            <ArrowSquareOut
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

function SearchPanel({
  label,
  provider,
  description,
  buttonLabel,
  searched,
  fetching,
  paused,
  error,
  resources,
  onSearch,
  privacyId,
  videos,
}: {
  label: string;
  provider: string;
  description: string;
  buttonLabel: string;
  searched: boolean;
  fetching: boolean;
  paused: boolean;
  error: SearchError | null;
  resources?: Resource[];
  onSearch: () => void;
  privacyId: string;
  videos: boolean;
}) {
  const retry =
    error &&
    (!error.data?.code ||
      ["SERVICE_UNAVAILABLE", "INTERNAL_SERVER_ERROR", "TOO_MANY_REQUESTS"].includes(
        error.data.code,
      ));
  const successful = !error && !fetching && !!resources?.length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="min-w-0 space-y-1">
          <h3 className="text-base font-medium">{label}</h3>
          <p className="text-sm leading-6 text-muted-foreground">
            {successful
              ? `${resources.length} ${resources.length === 1 ? "match" : "matches"} from ${provider}`
              : description}
          </p>
        </div>
        {(!searched || fetching || paused || retry) && (
          <Button
            type="button"
            onClick={onSearch}
            disabled={fetching || paused}
            aria-describedby={privacyId}
          >
            <MagnifyingGlass aria-hidden="true" />
            {retry ? "Retry search" : buttonLabel}
          </Button>
        )}
      </div>
      {searched &&
        (fetching && !resources ? (
          <SearchSkeleton label={`Searching ${provider}`} videos={videos} />
        ) : paused && !resources ? (
          <p role="status" className="border-t border-border pt-4 text-sm text-muted-foreground">
            Search will start when you’re back online.
          </p>
        ) : error ? (
          <ErrorState
            variant="inline"
            title={`Search on ${provider} couldn’t load`}
            description={
              error.data?.code === "PRECONDITION_FAILED"
                ? "This search provider isn’t available in Sivva. Try a different resource tab."
                : error.data?.code === "NOT_FOUND"
                  ? "Choose another topic to search for resources."
                  : error.data?.code === "UNAUTHORIZED"
                    ? "Sign in again to search for resources."
                    : error.data?.code === "TOO_MANY_REQUESTS"
                      ? "This provider has reached its search limit. Try later or use a different resource tab."
                      : retry
                        ? "Retry the search or try a different resource tab."
                        : "Try a different resource tab or choose another topic."
            }
            actions={
              error.data?.code === "UNAUTHORIZED" ? (
                <Button asChild size="sm">
                  <Link href="/login">Sign in</Link>
                </Button>
              ) : undefined
            }
          />
        ) : resources?.length ? (
          <div>
            <p role="status" className="sr-only">
              {resources.length} {resources.length === 1 ? "result" : "results"} found.
            </p>
            <ResourceList resources={resources} />
          </div>
        ) : resources ? (
          <p role="status" className="border-t border-border pt-4 text-sm text-muted-foreground">
            Nothing matched this topic. Choose another topic to search again.
          </p>
        ) : null)}
    </div>
  );
}

export function TopicResources({
  materialId,
  topics,
  initialTopicId,
}: {
  materialId: string;
  topics: { id: string; title: string }[];
  initialTopicId?: string | null;
}) {
  const pickerId = useId();
  const [selection, setSelection] = useState(initialTopicId ?? "");
  const [requested, setRequested] = useState<{ topicId: string; kinds: Set<SearchKind> }>();
  const topic = topics.find(({ id }) => id === selection) ?? topics[0];
  const searches = requested?.topicId === topic?.id ? requested?.kinds : undefined;
  const input = topic ? { materialId, topicId: topic.id } : null;
  const videos = trpc.resources.findVideos.useQuery(
    input && searches?.has("videos") ? input : skipToken,
    searchOptions,
  );
  const papers = trpc.resources.findPapers.useQuery(
    input && searches?.has("papers") ? input : skipToken,
    searchOptions,
  );
  const web = trpc.resources.findReading.useQuery(
    showBraveReading && input && searches?.has("web") ? { ...input, kind: "web" } : skipToken,
    searchOptions,
  );
  const textbooks = trpc.resources.findReading.useQuery(
    showBraveReading && input && searches?.has("textbooks")
      ? { ...input, kind: "textbooks" }
      : skipToken,
    searchOptions,
  );
  const sections = [
    {
      kind: "videos",
      tab: "Video lessons",
      label: "Learn with video",
      provider: "YouTube",
      description: "Find YouTube lessons and walkthroughs for this topic.",
      buttonLabel: "Find lessons",
      icon: PlayCircle,
      query: videos,
      resources: videos.data?.map((video) => ({ ...video, detail: video.channel })),
    },
    {
      kind: "papers",
      tab: "Papers",
      label: "Read the research",
      provider: "OpenAlex",
      description: "Find open-access papers and reviews on OpenAlex.",
      buttonLabel: "Find papers",
      icon: FileText,
      query: papers,
      resources: papers.data?.map((paper) => ({
        ...paper,
        detail: paper.year ? `Open-access paper, ${paper.year}` : "Open-access paper",
      })),
    },
    ...(showBraveReading
      ? ([
          {
            kind: "web",
            tab: "Articles & docs",
            label: "Explore the topic",
            provider: "Brave Search",
            description: "Find tutorials, articles, and documentation on the web.",
            buttonLabel: "Find articles & docs",
            icon: BookOpen,
            query: web,
            resources: web.data?.map((result) => ({
              ...result,
              detail: `${result.type}, ${result.source}`,
            })),
          },
          {
            kind: "textbooks",
            tab: "Textbooks",
            label: "Study from a textbook",
            provider: "the Open Textbook Library",
            description: "Find free-to-read books in the Open Textbook Library.",
            buttonLabel: "Find textbooks",
            icon: BookOpen,
            query: textbooks,
            resources: textbooks.data?.map((result) => ({ ...result, detail: result.source })),
          },
        ] as const)
      : []),
  ] as const;

  return (
    <section aria-labelledby={`${pickerId}-heading`} className="space-y-5">
      <header className="space-y-1.5">
        <h2 id={`${pickerId}-heading`} className="text-2xl font-medium tracking-tight">
          Related resources
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Explore a topic from your notes with material from outside this document.
        </p>
      </header>
      {topic ? (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-accent/65 px-3 py-3 sm:px-4">
            <label
              htmlFor={pickerId}
              className="flex items-center gap-2 text-sm font-medium text-accent-foreground"
            >
              <BookOpen aria-hidden="true" className="size-[18px]" />
              Study topic
            </label>
            <div className="relative min-w-0 flex-[1_1_12rem]">
              <select
                id={pickerId}
                value={topic.id}
                onChange={(event) => {
                  setSelection(event.target.value);
                  setRequested(undefined);
                }}
                className="h-11 w-full appearance-none truncate rounded-md border border-border bg-surface pr-9 pl-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:h-9 md:text-sm"
              >
                {topics.map(({ id, title }) => (
                  <option key={id} value={id}>
                    {title}
                  </option>
                ))}
              </select>
              <CaretDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
            </div>
          </div>
          <p id={`${pickerId}-privacy`} className="text-xs leading-5 text-muted-foreground">
            Searches share only the topic title with the provider. Results aren’t used by the tutor.
          </p>
          <Tabs defaultValue="videos" className="gap-5">
            <TabsList
              aria-label="Resource type"
              variant="line"
              className="w-full justify-start gap-3 border-b border-border p-0 group-data-[orientation=horizontal]/tabs:h-11"
            >
              {sections.map(({ kind, tab, icon: Icon }) => (
                <TabsTrigger
                  key={kind}
                  value={kind}
                  className="flex-none px-2.5 group-data-[orientation=horizontal]/tabs:after:bottom-0"
                >
                  <Icon aria-hidden="true" />
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
            {sections.map(
              ({ kind, label, provider, description, buttonLabel, query, resources }) => (
                <TabsContent
                  key={kind}
                  value={kind}
                  className="min-w-0 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  <SearchPanel
                    label={label}
                    provider={provider}
                    description={description}
                    buttonLabel={buttonLabel}
                    searched={searches?.has(kind) ?? false}
                    fetching={query.isFetching}
                    paused={query.isPaused}
                    error={query.error}
                    resources={resources}
                    privacyId={`${pickerId}-privacy`}
                    videos={kind === "videos"}
                    onSearch={() => {
                      if (searches?.has(kind)) {
                        void query.refetch();
                      } else {
                        setRequested((current) => ({
                          topicId: topic.id,
                          kinds: new Set([
                            ...(current?.topicId === topic.id ? current.kinds : []),
                            kind,
                          ]),
                        }));
                      }
                    }}
                  />
                </TabsContent>
              ),
            )}
          </Tabs>
        </>
      ) : (
        <p className="border-t border-border pt-4 text-sm text-muted-foreground">
          No topics were found in this document.
        </p>
      )}
    </section>
  );
}
