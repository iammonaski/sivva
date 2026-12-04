"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { useSearchParams } from "next/navigation";
import { trpc } from "@/lib/trpc/client";
import { Button } from "@/components/ui/button";
import { UploadDocument } from "@/features/materials/components/upload-document";
import { LibraryNavbar } from "@/features/materials/components/library-navbar";
import {
  LibraryToolbar,
  MaterialGridCard,
  MaterialListRow,
  LibraryEmptyHero,
  LibraryNoMatches,
  LibrarySkeleton,
  type SortOption,
  type MaterialItem,
  type StatusFilter,
} from "@/features/materials/components/library-items";

function isPreparing(status: string) {
  return ["pending", "processing", "extracted", "analyzing"].includes(status);
}

export default function LibraryPage() {
  return (
    <div data-library className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5">
      <LibraryNavbar />

      <Suspense fallback={<LibrarySkeleton />}>
        <LibraryContent />
      </Suspense>
    </div>
  );
}

function LibraryContent() {
  const searchParams = useSearchParams();
  const utils = trpc.useUtils();

  const [view, setView] = useState<"grid" | "list">("grid");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortOption>("newest");

  const search = searchParams.get("q") ?? "";
  function setSearch(value: string) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  const query = trpc.material.list.useQuery(undefined, {
    refetchInterval: (result) =>
      result.state.data?.some((material) => isPreparing(material.status)) ? 2500 : false,
  });

  const deleteMutation = trpc.material.delete.useMutation({
    onSuccess: () => {
      void utils.material.list.invalidate();
      void utils.dashboard.getStats.invalidate();
    },
  });

  const allMaterials = useMemo<MaterialItem[]>(() => {
    return (query.data ?? []).map((m) => ({
      ...m,
      createdAt: m.createdAt,
    }));
  }, [query.data]);

  const statusCounts = useMemo(() => {
    let ready = 0;
    let processing = 0;
    let error = 0;
    for (const item of allMaterials) {
      if (item.status === "ready") ready++;
      else if (item.status === "error") error++;
      else if (isPreparing(item.status)) processing++;
    }
    return {
      all: allMaterials.length,
      ready,
      processing,
      error,
    };
  }, [allMaterials]);

  const filteredMaterials = useMemo(() => {
    let list = [...allMaterials];

    // Status filter
    if (statusFilter === "ready") {
      list = list.filter((m) => m.status === "ready");
    } else if (statusFilter === "processing") {
      list = list.filter((m) => isPreparing(m.status));
    } else if (statusFilter === "error") {
      list = list.filter((m) => m.status === "error");
    }

    // Text search filter
    if (search.trim()) {
      const term = search.trim().toLowerCase();
      list = list.filter(
        (m) => m.title.toLowerCase().includes(term) || m.fileName.toLowerCase().includes(term),
      );
    }

    // Sort
    list.sort((a, b) => {
      if (sort === "newest") {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sort === "oldest") {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sort === "title") {
        return a.title.localeCompare(b.title);
      }
      if (sort === "size") {
        return b.fileSize - a.fileSize;
      }
      return 0;
    });

    return list;
  }, [allMaterials, statusFilter, search, sort]);

  function resetFilters() {
    setSearch("");
    setStatusFilter("all");
  }

  if (query.isLoading) {
    return <LibrarySkeleton view={view} />;
  }

  if (query.isError || (query.isPaused && !query.data)) {
    return (
      <QueryErrorState
        title="Your library couldn’t load"
        error={query.error}
        refetch={query.refetch}
        fetchStatus={query.fetchStatus}
        retryLabel="Retry library"
        fallback={
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        }
      />
    );
  }

  const hasAnyMaterials = allMaterials.length > 0;
  const hasMatches = filteredMaterials.length > 0;

  return (
    <div className="@container/desk grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5">
      {hasAnyMaterials && (
        <LibraryToolbar
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          sort={sort}
          onSortChange={setSort}
          view={view}
          onViewChange={setView}
          statusCounts={statusCounts}
        />
      )}

      {!hasAnyMaterials ? (
        <LibraryEmptyHero />
      ) : !hasMatches ? (
        <LibraryNoMatches search={search} statusFilter={statusFilter} onReset={resetFilters} />
      ) : view === "grid" ? (
        <ul className="grid min-w-0 grid-cols-1 gap-4 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3">
          {filteredMaterials.map((material) => (
            <li key={material.id} className="min-w-0">
              <MaterialGridCard
                material={material}
                onDelete={(id) => deleteMutation.mutate({ id })}
                isDeleting={deleteMutation.isPending}
              />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="min-w-0 space-y-2.5">
          {filteredMaterials.map((material) => (
            <li key={material.id} className="min-w-0">
              <MaterialListRow
                material={material}
                onDelete={(id) => deleteMutation.mutate({ id })}
                isDeleting={deleteMutation.isPending}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
