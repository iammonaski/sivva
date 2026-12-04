"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SearchInput } from "@/components/shared/search-input";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { UploadDocument } from "@/features/materials/components/upload-document";
import { DashboardNavbar } from "@/features/dashboard/components/dashboard-navbar";
import { LectureNotebook } from "@/features/dashboard/components/lecture-notebook";
import {
  FeaturedLecture,
  FirstLectureGuide,
  LectureList,
  LectureTools,
  LibrarySnapshot,
} from "@/features/dashboard/components/study-desk";

function isPreparing(item: { status: string } | null) {
  return !!item && ["pending", "processing", "extracted", "analyzing"].includes(item.status);
}
function ListSkeleton() {
  return (
    <div role="status" aria-label="Fetching lectures" className="space-y-3">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  );
}

export default function DashboardPage() {
  const desk = trpc.dashboard.getStats.useQuery(undefined, {
    refetchInterval: ({ state: { data } }) =>
      data && (isPreparing(data.featured) || data.recentMaterials.some(isPreparing)) ? 3000 : false,
  });
  const [search, setSearch] = useState("");
  const term = search.trim();
  const [query, setQuery] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setQuery(term), 180);
    return () => clearTimeout(id);
  }, [term]);
  const results = trpc.dashboard.search.useQuery(
    { query },
    {
      enabled: !!term && query === term,
      refetchInterval: ({ state: { data } }) => (data?.items.some(isPreparing) ? 3000 : false),
    },
  );
  const data = desk.data;
  const previousStatuses = useRef(new Map<string, string>());
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    if (!data) return;
    const visible = new Map(
      [
        ...data.recentMaterials,
        ...(data.featured ? [data.featured] : []),
        ...(query && query === term ? (results.data?.items ?? []) : []),
      ].map((item) => [item.id, item]),
    );
    const ready: string[] = [];
    const failed: string[] = [];
    for (const item of visible.values()) {
      const previous = previousStatuses.current.get(item.id);
      if (!previous || previous === item.status) continue;
      if (item.status === "ready") ready.push(item.title);
      if (item.status === "error") failed.push(item.title);
    }
    previousStatuses.current = new Map([...visible].map(([id, item]) => [id, item.status]));
    const messages = [
      failed.length === 1
        ? `Open ${failed[0]} for details. Its notes couldn’t be prepared.`
        : failed.length > 1 &&
          `${failed.length} lectures on this desk failed. Open a failed lecture for details.`,
      ready.length === 1
        ? `${ready[0]} is ready to study.`
        : ready.length > 1 && `${ready.length} lectures on this desk are now ready to study.`,
    ].filter(Boolean);
    if (messages.length) setAnnouncement(messages.join(" "));
  }, [data, results.data, query, term]);
  const searching = !!term;
  const waiting = searching && (query !== term || results.isLoading);
  const items = searching ? (results.data?.items ?? []) : (data?.recentMaterials ?? []);
  function clearSearch() {
    setSearch("");
    document.getElementById("desk-search")?.focus();
  }

  const featured = data?.featured;
  const splitColumns =
    "grid gap-3 sm:gap-4 @min-[48rem]/desk:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]";
  const libraryPanel = (
    <section
      aria-labelledby="desk-library"
      className="@container/notes min-w-0 rounded-xl border border-border bg-surface p-3 sm:p-4"
    >
      <div className="mb-2 flex min-h-8 flex-wrap items-center justify-between gap-x-2 px-1">
        <h2 id="desk-library" className="text-base font-medium">
          {searching ? "Search results" : "Recent notes"}
        </h2>
        <Button asChild variant="ghost" size="sm" className="-mr-2 text-primary">
          <Link href="/library">
            View library <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
      {searching && (
        <p
          role="status"
          className="mb-2 px-1 text-xs leading-5 text-muted-foreground empty:sr-only"
        >
          {waiting || results.isError || (results.isPaused && !results.data)
            ? ""
            : `${items.length}${results.data?.hasMore ? "+" : ""} ${items.length === 1 ? "match" : "matches"}`}
        </p>
      )}
      {waiting ? (
        <ListSkeleton />
      ) : searching && (results.isError || (results.isPaused && !results.data)) ? (
        <QueryErrorState
          variant="inline"
          title="Search couldn’t load"
          error={results.error}
          refetch={results.refetch}
          fetchStatus={results.fetchStatus}
          retryLabel="Retry search"
          fallback={
            <Button size="sm" variant="outline" onClick={clearSearch}>
              Clear search
            </Button>
          }
        />
      ) : !items.length ? (
        <div className="rounded-lg bg-muted/55 p-4">
          <h3 className="font-medium">No matching lectures</h3>
          <p className="mt-1 text-sm text-muted-foreground">Try another title or filename.</p>
          <Button variant="outline" className="mt-4" onClick={clearSearch}>
            Clear search
          </Button>
        </div>
      ) : (
        <>
          <LectureList items={items} />
          {searching && results.data?.hasMore && (
            <Button asChild variant="outline" className="mt-3">
              <Link href={`/library?q=${encodeURIComponent(term)}`}>View all matches</Link>
            </Button>
          )}
        </>
      )}
    </section>
  );

  return (
    <div data-dashboard className="grid gap-4 sm:gap-5">
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-study-updates
      >
        {announcement}
      </div>
      <DashboardNavbar>
        <div
          className={cn(
            "grid min-w-0 items-start gap-x-2 max-md:basis-full md:flex",
            featured && "grid-cols-[minmax(0,1fr)_auto]",
          )}
          onKeyDown={(event) => {
            if (event.key === "Escape" && searching) clearSearch();
          }}
        >
          <SearchInput
            id="desk-search"
            label="Search all lecture notes"
            placeholder="Search notes…"
            value={search}
            maxLength={255}
            onValueChange={setSearch}
            className="md:w-72"
          />
          {!!featured && <UploadDocument className="min-w-0" label="Add notes" compactOnMobile />}
        </div>
      </DashboardNavbar>
      <div className="@container/desk grid gap-4 sm:gap-5">
        {searching ? (
          libraryPanel
        ) : !data ? (
          desk.isError || desk.isPaused ? (
            <QueryErrorState
              title="Your dashboard couldn’t load"
              error={desk.error}
              refetch={desk.refetch}
              fetchStatus={desk.fetchStatus}
              fallback={
                <Button variant="outline" asChild>
                  <Link href="/library">Open library</Link>
                </Button>
              }
            />
          ) : (
            <div role="status" aria-label="Fetching study desk" className="grid gap-4">
              <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-surface @min-[45rem]/desk:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <div
                    key={index}
                    className={cn(
                      "p-3.5 sm:p-4.5",
                      index % 2 === 0 && "border-r border-border",
                      index >= 2 && "border-t border-border @min-[45rem]/desk:border-t-0",
                      index === 1 && "@min-[45rem]/desk:border-r @min-[45rem]/desk:border-border",
                    )}
                  >
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="mt-2 h-7 w-12" />
                    <Skeleton className="mt-2 h-3 w-24" />
                  </div>
                ))}
              </div>
              <div className={splitColumns}>
                <Skeleton className="h-64 rounded-xl" />
                <Skeleton className="h-64 rounded-xl" />
              </div>
              <Skeleton className="h-40 rounded-xl" />
            </div>
          )
        ) : (
          <>
            <LibrarySnapshot
              totalMaterials={data.totalMaterials}
              recentMaterials={data.recentMaterials}
            />
            <div className={splitColumns}>
              {featured ? (
                <>
                  <FeaturedLecture lecture={featured} />
                  {libraryPanel}
                </>
              ) : (
                <>
                  <UploadDocument label="Upload lecture notes" illustration={<LectureNotebook />} />
                  <FirstLectureGuide />
                </>
              )}
            </div>
            {featured?.status === "ready" && <LectureTools lecture={featured} />}
          </>
        )}
      </div>
    </div>
  );
}
