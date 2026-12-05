"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowSquareOut, BookOpen, CaretDown, FolderSimple } from "@phosphor-icons/react";
import { skipToken } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  updateStudyLocation,
  type SourceReference,
} from "@/features/materials/client/study-location";
import { materialPracticeInput } from "@/features/practice/schemas/flashcards";
import { trpc } from "@/lib/trpc/client";
import { DocumentPractice } from "./document-practice";
import { FlashcardDeck } from "./flashcard-deck";
import { PracticeNotePicker } from "./practice-note-picker";
import { PracticeTabs } from "./practice-tabs";
import { PracticeSkeleton } from "./quiz-parts";
import { TopicPractice } from "./topic-practice";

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
      <div role="alert" className="space-y-3 rounded-lg border border-border p-5">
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
    );
  }

  if (!active) {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="space-y-1.5">
          <h2 className="text-lg font-medium">No notes ready for practice</h2>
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
    <div className="min-w-0 space-y-5">
      <section aria-labelledby="practice-note-heading" className="space-y-2">
        <h2 id="practice-note-heading" className="text-sm font-medium text-muted-foreground">
          Study note
        </h2>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="w-full min-w-0 sm:max-w-sm sm:flex-1">
            <PracticeNotePicker
              note={active}
              onSelect={(note) => {
                if (note.id === materialId) return;
                utils.practice.note.setData({ materialId: note.id }, note);
                const url = new URL(window.location.href);
                url.searchParams.set("material", note.id);
                url.searchParams.delete("topic");
                window.history.replaceState(null, "", url);
              }}
            />
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href={noteHref}>
              <BookOpen aria-hidden="true" />
              Open study notes
              <ArrowSquareOut aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>

      <PracticeTabs
        key={materialId}
        defaultValue={initialTopic ? "topic" : "document"}
        panels={[
          {
            mode: "document",
            content: <DocumentPractice materialId={materialId} onSource={openSource} />,
          },
          {
            mode: "topic",
            content: (
              <TopicQuizPicker
                materialId={materialId}
                initialTopic={initialTopic}
                onSource={openSource}
              />
            ),
          },
          { mode: "flashcards", content: <FlashcardDeck materialId={materialId} /> },
        ]}
        panelClassName="rounded-xl border border-border bg-card p-4 sm:p-6"
      />
    </div>
  );
}

function TopicQuizPicker({
  materialId,
  initialTopic,
  onSource,
}: {
  materialId: string;
  initialTopic: string | null;
  onSource: (reference: SourceReference) => void;
}) {
  const pickerId = useId();
  const [topicId, setTopicId] = useState(initialTopic);
  const topics = trpc.analysis.getTopics.useQuery({ id: materialId });
  const active = topics.data?.find(({ id }) => id === topicId) ?? topics.data?.[0];

  if (topics.isPending) return <PracticeSkeleton label="Loading topics" />;
  if (topics.error) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-sm text-destructive">Topics couldn’t load.</p>
        <Button type="button" variant="outline" onClick={() => void topics.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!active)
    return (
      <p className="text-sm text-muted-foreground">
        This note has no topics. Try a document quiz instead.
      </p>
    );

  return (
    <div className="space-y-4">
      <div className="max-w-sm space-y-2">
        <label htmlFor={pickerId} className="block text-sm font-medium text-muted-foreground">
          Study topic
        </label>
        <div className="relative">
          <select
            id={pickerId}
            value={active.id}
            onChange={(event) => setTopicId(event.target.value)}
            className="h-11 w-full appearance-none truncate rounded-md border border-border bg-surface pr-9 pl-3 text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring md:h-9 md:text-sm"
          >
            {topics.data?.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
          <CaretDown
            className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
      </div>
      <TopicPractice
        key={active.id}
        materialId={materialId}
        topicId={active.id}
        onSource={onSource}
        defaultOpen
      />
    </div>
  );
}

export function PracticeHubSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading practice" className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-11 w-full sm:max-w-sm md:h-9" />
      </div>
      <Skeleton className="h-11 w-full sm:max-w-xs" />
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );
}
