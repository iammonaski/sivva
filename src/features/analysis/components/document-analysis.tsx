"use client";

import {
  ArrowLeft,
  BookOpen,
  ChatCircleText,
  Compass,
  FileText,
  ListChecks,
} from "@phosphor-icons/react";
import type { inferRouterOutputs } from "@trpc/server";
import { ButtonChevron } from "@/components/shared/button-chevron";
import { ErrorState } from "@/components/shared/error-state";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { StudyText } from "@/components/shared/study-text";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TopicResources } from "@/features/resources/components/topic-resources";
import { DocumentPractice } from "@/features/practice/components/document-practice";
import { FlashcardDeck } from "@/features/practice/components/flashcard-deck";
import { PracticeTabs } from "@/features/practice/components/practice-tabs";
import { TopicPractice } from "@/features/practice/components/topic-practice";
import { trpc } from "@/lib/trpc/client";
import type { NotesSection, SourceReference } from "@/features/materials/client/study-location";
import type { AppRouter } from "@/server/trpc/routers/_app";
type Topic = inferRouterOutputs<AppRouter>["analysis"]["getTopics"][number];

export function DocumentAnalysis({
  materialId,
  section,
  selectedTopicId,
  savedTopicId,
  topicsQuery,
  onTopic,
  onAsk,
  onPractice,
  onResources,
  onSource,
  saveFailed,
  retrySave,
}: {
  materialId: string;
  section: NotesSection;
  selectedTopicId: string | null;
  savedTopicId: string | null;
  topicsQuery: {
    data?: Topic[];
    isLoading: boolean;
    fetchStatus: "fetching" | "paused" | "idle";
    error: unknown;
    refetch: () => Promise<unknown>;
  };
  onTopic: (id: string) => void;
  onAsk: (prompt: string) => void;
  onPractice: () => void;
  onResources: (topicId: string) => void;
  onSource: (reference: SourceReference) => void;
  saveFailed: boolean;
  retrySave: () => void;
}) {
  const readsGuide = section === "overview" || section === "guide";
  const guide = trpc.analysis.getStudyGuide.useQuery({ id: materialId }, { enabled: readsGuide });
  const query = readsGuide ? guide : topicsQuery;
  const topics = topicsQuery.data ?? [];
  const index = topics.findIndex(({ id }) => id === selectedTopicId);
  const topic = topics[index];
  const topicSources = trpc.analysis.getTopicSources.useQuery(
    { id: materialId, topicId: topic?.id ?? "" },
    { enabled: section === "topics" && !!topic },
  );

  if (section !== "practice" && query.isLoading)
    return (
      <div className="space-y-4" aria-label="Loading study notes" aria-busy="true">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    );

  if (section !== "practice" && query.error)
    return (
      <QueryErrorState
        title={readsGuide ? "Study notes couldn’t load" : "The topic outline couldn’t load"}
        error={query.error}
        refetch={query.refetch}
        fetchStatus={query.fetchStatus}
      />
    );

  const resumeTopic = topics.find(({ id }) => id === savedTopicId);
  const nextStudyTopic = resumeTopic ?? topics[0];

  return (
    <div className="space-y-5">
      {saveFailed && (
        <ErrorState
          variant="inline"
          title="Your study position couldn’t be saved"
          description="You can keep reading or try saving your place again."
          actions={
            <Button size="sm" variant="outline" onClick={retrySave}>
              Retry save
            </Button>
          }
        />
      )}
      <div
        key={`${section}-${selectedTopicId ?? ""}`}
        className="animate-[workspace-enter_200ms_var(--ease-out)_both] motion-reduce:animate-[fade-in_200ms_var(--ease-out)_both]"
      >
        {section === "practice" ? (
          <PracticeTabs
            key={materialId}
            panels={[
              {
                mode: "document",
                content: <DocumentPractice materialId={materialId} onSource={onSource} />,
              },
              { mode: "flashcards", content: <FlashcardDeck materialId={materialId} /> },
            ]}
          />
        ) : section === "resources" ? (
          <TopicResources
            key={selectedTopicId}
            materialId={materialId}
            topics={topics}
            initialTopicId={selectedTopicId}
          />
        ) : section === "topics" ? (
          topic ? (
            <article aria-labelledby="reading-heading" className="space-y-7">
              <div>
                <p className="mb-2 text-sm text-muted-foreground">
                  Topic {index + 1} of {topics.length}
                </p>
                <h2
                  id="reading-heading"
                  className="text-2xl leading-tight font-medium tracking-tight wrap-anywhere sm:text-3xl"
                >
                  {topic.title}
                </h2>
              </div>
              <div className="[&>div]:text-base [&>div]:leading-8 [&>div]:wrap-anywhere">
                <StudyText text={topic.summary} />
              </div>
              <section aria-labelledby="topic-sources-heading" className="space-y-3">
                <div>
                  <h3 id="topic-sources-heading" className="text-sm font-medium">
                    In your source
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Passages matched to this topic. Open one to check the original context.
                  </p>
                </div>
                {topicSources.isPending ? (
                  <div className="space-y-2" aria-label="Loading source passages" aria-busy="true">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : topicSources.error ? (
                  <QueryErrorState
                    variant="inline"
                    title="Source passages couldn’t load"
                    error={topicSources.error}
                    refetch={topicSources.refetch}
                    fetchStatus={topicSources.fetchStatus}
                  />
                ) : topicSources.data?.length ? (
                  <ul className="space-y-2">
                    {topicSources.data.map((source, sourceIndex) => (
                      <li
                        key={`${source.pageNumber ?? source.sectionHeading ?? "source"}-${sourceIndex}`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onSource({
                              page: source.pageNumber ?? undefined,
                              heading: source.sectionHeading ?? undefined,
                            })
                          }
                          className="w-full rounded-lg border border-border bg-background p-3 text-left text-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                        >
                          <span className="mb-1 block text-xs font-medium text-primary">
                            {source.pageNumber
                              ? `Page ${source.pageNumber}`
                              : source.sectionHeading || "Document passage"}
                          </span>
                          <span className="line-clamp-3 text-muted-foreground">
                            {source.excerpt}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-lg border border-border bg-background p-3 text-sm text-muted-foreground">
                    No matching passages were found. Open the source to browse the document.
                  </p>
                )}
              </section>
              <section className="rounded-xl border border-border bg-background p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-medium">Check your understanding</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Try a few questions, then review the source passages behind your answers.
                    </p>
                  </div>
                  <TopicPractice
                    materialId={materialId}
                    topicId={topic.id}
                    topicTitle={topic.title}
                    onSource={onSource}
                  />
                </div>
              </section>
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <Button variant="outline" onClick={() => onSource({})}>
                  <FileText aria-hidden="true" />
                  Open original source
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => onAsk(`Help me understand ${topic.title} using my notes.`)}
                >
                  <ChatCircleText aria-hidden="true" />
                  Ask about this topic
                </Button>
                <Button variant="ghost" onClick={() => onResources(topic.id)}>
                  <Compass aria-hidden="true" />
                  Find related resources
                </Button>
              </div>
              <nav
                aria-label="Topic navigation"
                className="flex flex-wrap justify-between gap-2 border-t border-border pt-4"
              >
                <Button
                  variant="ghost"
                  disabled={index === 0}
                  onClick={() => onTopic(topics[index - 1].id)}
                >
                  <ArrowLeft aria-hidden="true" />
                  Previous topic
                </Button>
                <Button
                  variant="outline"
                  disabled={index === topics.length - 1}
                  onClick={() => onTopic(topics[index + 1].id)}
                >
                  Next topic
                  <ButtonChevron />
                </Button>
              </nav>
            </article>
          ) : (
            <p className="text-sm text-muted-foreground">
              No topics were found in this document. You can still read the overview or ask about
              your notes.
            </p>
          )
        ) : !guide.data ? (
          <p className="text-sm text-muted-foreground">
            Study notes aren’t available for this document.
          </p>
        ) : section === "overview" ? (
          <article aria-labelledby="reading-heading">
            <h2 id="reading-heading" className="mb-5 text-2xl font-medium tracking-tight">
              Overview
            </h2>
            <div className="[&>div]:text-base [&>div]:leading-8 [&>div]:wrap-anywhere">
              <StudyText text={guide.data.overview} />
            </div>
            {nextStudyTopic && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-accent/45 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted-foreground">
                    {resumeTopic
                      ? "Pick up where you left off"
                      : `Study outline · ${topics.length} ${topics.length === 1 ? "topic" : "topics"}`}
                  </p>
                  <p className="mt-1 text-sm font-medium wrap-anywhere">{nextStudyTopic.title}</p>
                </div>
                <Button onClick={() => onTopic(nextStudyTopic.id)}>
                  <BookOpen aria-hidden="true" />
                  {resumeTopic ? "Continue studying" : "Start studying"}
                </Button>
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => onSource({})}>
                <FileText aria-hidden="true" />
                Read original source
              </Button>
              <Button variant="outline" onClick={onPractice}>
                <ListChecks aria-hidden="true" />
                Check understanding
              </Button>
              <Button
                variant="ghost"
                onClick={() => onAsk("Help me understand the main ideas in this document.")}
              >
                <ChatCircleText aria-hidden="true" />
                Ask about this document
              </Button>
            </div>
            <p className="mt-6 text-xs leading-5 text-muted-foreground">
              Generated from your notes. Check important details against the source.
            </p>
          </article>
        ) : (
          <article aria-labelledby="reading-heading" className="space-y-7">
            <div>
              <h2 id="reading-heading" className="text-2xl font-medium tracking-tight">
                Study guide
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Key ideas and terms to review as you study.
              </p>
            </div>
            <dl className="divide-y divide-border border-y border-border">
              {guide.data.keyConcepts.map(({ term, definition }, index) => (
                <div key={index} className="py-5">
                  <dt className="mb-2 font-medium wrap-anywhere text-primary">{term}</dt>
                  <dd className="wrap-anywhere">
                    <StudyText text={definition} />
                  </dd>
                </div>
              ))}
            </dl>
            {guide.data.keyTerms.length > 0 && (
              <section>
                <h3 className="mb-3 text-lg font-medium">Glossary</h3>
                <ul className="flex flex-wrap gap-2">
                  {guide.data.keyTerms.map((term, index) => (
                    <li
                      key={index}
                      className="max-w-full rounded-md border border-border bg-background px-2.5 py-1 text-sm wrap-anywhere"
                    >
                      {term}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="text-xs leading-5 text-muted-foreground">
              Generated from your notes. Check important details against the source.
            </p>
          </article>
        )}
      </div>
    </div>
  );
}
