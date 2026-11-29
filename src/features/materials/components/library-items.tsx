"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChatCircleText,
  Clock,
  DotsThreeVertical,
  DownloadSimple,
  FileText,
  FolderSimple,
  ListBullets,
  MagnifyingGlass,
  SquaresFour,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { SearchInput } from "@/components/shared/search-input";
import { MaterialStatus } from "@/features/materials/components/material-status";
import { UploadDocument } from "@/features/materials/components/upload-document";
import { LectureNotebook } from "@/features/dashboard/components/lecture-notebook";
import { cn } from "@/lib/utils";

export type StatusFilter = "all" | "ready" | "processing" | "error";

export interface MaterialItem {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  status: string;
  errorMessage?: string | null;
  createdAt: Date | string;
  updatedAt?: Date | string;
}

export type SortOption = "newest" | "oldest" | "title" | "size";

const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const fullDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FormatDate({ value }: { value: Date | string }) {
  const d = new Date(value);
  return (
    <time dateTime={d.toISOString()} title={fullDate.format(d)}>
      {shortDate.format(d)}
    </time>
  );
}

interface LibraryToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  sort: SortOption;
  onSortChange: (sort: SortOption) => void;
  view: "grid" | "list";
  onViewChange: (view: "grid" | "list") => void;
  totalCount: number;
  filteredCount: number;
  statusCounts: {
    all: number;
    ready: number;
    processing: number;
    error: number;
  };
  uploadSlot?: React.ReactNode;
}

export function LibraryToolbar({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  sort,
  onSortChange,
  view,
  onViewChange,
  totalCount,
  filteredCount,
  statusCounts,
  uploadSlot,
}: LibraryToolbarProps) {
  const filterTabs: Array<{ id: StatusFilter; label: string; count: number }> = [
    { id: "all", label: "All notes", count: statusCounts.all },
    { id: "ready", label: "Ready", count: statusCounts.ready },
    { id: "processing", label: "In progress", count: statusCounts.processing },
    { id: "error", label: "Needs attention", count: statusCounts.error },
  ];

  const sortLabels: Record<SortOption, string> = {
    newest: "Newest first",
    oldest: "Oldest first",
    title: "Title (A–Z)",
    size: "Size (largest)",
  };

  const uploadElement = uploadSlot ?? (
    <UploadDocument label="Upload notes" compactOnMobile />
  );

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* On mobile: Search and Upload on the same line */}
        <div className="flex items-center gap-2 min-w-0 flex-1 sm:max-w-md">
          <SearchInput
            id="library-search"
            label="Search materials"
            placeholder="Search by title or filename…"
            value={search}
            onValueChange={onSearchChange}
            className="w-full"
          />
          <div className="sm:hidden shrink-0">
            {uploadElement}
          </div>
        </div>

        {/* Sort, View Toggle, and on desktop Upload notes */}
        <div className="flex min-w-0 items-center justify-end gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                className="h-8 max-md:min-h-8! gap-1.5 px-2.5 text-xs font-normal md:h-11 lg:h-9"
              >
                <span className="text-muted-foreground">Sort:</span>
                <span className="font-medium text-foreground">{sortLabels[sort]}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {(Object.keys(sortLabels) as SortOption[]).map((option) => (
                <DropdownMenuItem
                  key={option}
                  onClick={() => onSortChange(option)}
                  className={cn(sort === option && "bg-accent font-medium text-accent-foreground")}
                >
                  {sortLabels[option]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <div
            className="flex h-8 min-h-0 items-center rounded-md border border-border bg-surface p-0.5 box-border md:h-11 lg:h-9"
            role="group"
            aria-label="Layout view"
          >
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={view === "grid"}
              onClick={() => onViewChange("grid")}
              className={cn(
                "flex h-full aspect-square min-h-0 min-w-0 p-1 items-center justify-center rounded-sm text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
                view === "grid"
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <SquaresFour className="size-3.5 md:size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={view === "list"}
              onClick={() => onViewChange("list")}
              className={cn(
                "flex h-full aspect-square min-h-0 min-w-0 p-1 items-center justify-center rounded-sm text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary",
                view === "list"
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <ListBullets className="size-3.5 md:size-4" aria-hidden="true" />
            </button>
          </div>

          <div className="hidden sm:block shrink-0">
            {uploadSlot ?? <UploadDocument label="Upload notes" />}
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                aria-pressed={active}
                className={cn(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.2 text-[10px] tabular-nums",
                    active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-border text-muted-foreground",
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <p role="status" className="text-xs text-muted-foreground shrink-0">
          {search || statusFilter !== "all"
            ? `Showing ${filteredCount} of ${totalCount} ${totalCount === 1 ? "note" : "notes"}`
            : `${totalCount} ${totalCount === 1 ? "note" : "notes"} in library`}
        </p>
      </div>
    </div>
  );
}

interface MaterialCardProps {
  material: MaterialItem;
  onDelete?: (id: string) => void;
  isDeleting?: boolean;
}

export function MaterialGridCard({ material, onDelete, isDeleting }: MaterialCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ready = material.status === "ready";
  const failed = material.status === "error";
  const actionLabel = ready ? "Open workspace" : failed ? "Review issue" : "View progress";

  return (
    <article
      className="group relative flex min-w-0 flex-col justify-between rounded-xl border border-border bg-surface p-4 transition-all duration-200 hover:border-primary/40 hover:bg-muted/20 sm:p-5"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
              <FileText className="size-3.5 text-primary" aria-hidden="true" />
              {material.fileType.toUpperCase()}
            </span>
            <MaterialStatus status={material.status} />
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground hover:text-foreground"
                aria-label={`Actions for ${material.title}`}
              >
                <DotsThreeVertical className="size-4" weight="bold" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <a
                  href={`/api/materials/${encodeURIComponent(material.id)}/file`}
                  download
                  className="flex w-full items-center gap-2 cursor-pointer"
                >
                  <DownloadSimple className="size-4 text-primary" aria-hidden="true" />
                  <span>Download file</span>
                </a>
              </DropdownMenuItem>
              {onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setConfirmDelete(true)}
                    className="flex items-center gap-2 text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer"
                  >
                    <Trash className="size-4" aria-hidden="true" />
                    <span>Delete lecture</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <h3 className="mt-3.5 text-base font-medium leading-snug tracking-tight sm:text-lg">
          <Link
            href={`/library/${encodeURIComponent(material.id)}`}
            className="line-clamp-2 wrap-anywhere text-foreground outline-none transition-colors group-hover:text-primary focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {material.title}
          </Link>
        </h3>

        <p className="mt-1 line-clamp-1 wrap-anywhere text-xs text-muted-foreground" title={material.fileName}>
          {material.fileName}
        </p>

        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span>{formatBytes(material.fileSize)}</span>
          <span aria-hidden="true">·</span>
          <span>Added <FormatDate value={material.createdAt} /></span>
        </div>

        {failed ? (
          <p className="mt-2 text-xs text-destructive flex items-center gap-1.5">
            <WarningCircle className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{material.errorMessage ?? "Processing couldn't complete."}</span>
          </p>
        ) : !ready ? (
          <p className="mt-2 text-xs text-warning flex items-center gap-1.5">
            <Clock className="size-3.5 shrink-0 animate-spin" aria-hidden="true" />
            <span>Analyzing content & topics…</span>
          </p>
        ) : null}
      </div>

      <div className="mt-5 border-t border-border pt-3.5">
        {confirmDelete ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-destructive font-medium">Delete lecture?</span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                onClick={() => setConfirmDelete(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => {
                  onDelete?.(material.id);
                  setConfirmDelete(false);
                }}
                disabled={isDeleting}
              >
                Delete
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Button
              asChild
              variant={ready ? "default" : "outline"}
              size="sm"
              className="h-8 gap-1.5 px-3 text-xs font-medium"
            >
              <Link href={`/library/${encodeURIComponent(material.id)}`}>
                <span>{actionLabel}</span>
                <ArrowRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="icon"
              className="size-8 shrink-0 text-muted-foreground hover:text-primary"
            >
              <a
                href={`/api/materials/${encodeURIComponent(material.id)}/file`}
                aria-label={`Download original file: ${material.title}`}
                download
              >
                <DownloadSimple className="size-4" aria-hidden="true" />
              </a>
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

export function MaterialListRow({ material, onDelete, isDeleting }: MaterialCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ready = material.status === "ready";
  const failed = material.status === "error";
  const actionLabel = ready ? "Study" : failed ? "Review" : "Progress";

  return (
    <div
      className="group flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 transition-all hover:border-primary/40 hover:bg-muted/20 sm:px-4 sm:py-3"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
          <FileText className="size-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium sm:text-base">
              <Link
                href={`/library/${encodeURIComponent(material.id)}`}
                className="text-foreground outline-none transition-colors group-hover:text-primary focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {material.title}
              </Link>
            </h3>
            <span className="hidden sm:inline-flex rounded bg-muted px-1.5 py-0.2 text-[10px] font-medium text-muted-foreground">
              {material.fileType.toUpperCase()}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="truncate max-w-44">{material.fileName}</span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(material.fileSize)}</span>
            <span aria-hidden="true">·</span>
            <span><FormatDate value={material.createdAt} /></span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 max-sm:w-full max-sm:justify-between">
        <MaterialStatus status={material.status} />

        {confirmDelete ? (
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => setConfirmDelete(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={() => {
                onDelete?.(material.id);
                setConfirmDelete(false);
              }}
              disabled={isDeleting}
            >
              Delete
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <Button
              asChild
              variant="outline"
              size="icon"
              className="size-8 text-muted-foreground hover:text-primary"
            >
              <a
                href={`/api/materials/${encodeURIComponent(material.id)}/file`}
                aria-label={`Download original: ${material.title}`}
                download
              >
                <DownloadSimple className="size-4" aria-hidden="true" />
              </a>
            </Button>

            <Button
              asChild
              variant={ready ? "default" : "outline"}
              size="sm"
              className="h-8 gap-1 px-3 text-xs"
            >
              <Link href={`/library/${encodeURIComponent(material.id)}`}>
                <span>{actionLabel}</span>
                <ArrowRight className="size-3 shrink-0" aria-hidden="true" />
              </Link>
            </Button>

            {onDelete && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-foreground"
                    aria-label={`More options for ${material.title}`}
                  >
                    <DotsThreeVertical className="size-4" weight="bold" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem
                    onClick={() => setConfirmDelete(true)}
                    className="text-destructive focus:bg-destructive/10 focus:text-destructive cursor-pointer"
                  >
                    <Trash className="size-4 mr-2" aria-hidden="true" />
                    <span>Delete</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function LibraryEmptyHero({ uploadSlot }: { uploadSlot?: React.ReactNode } = {}) {
  return (
    <div className="grid gap-4 sm:gap-5 @min-[48rem]/desk:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="flex min-h-64 flex-col justify-between rounded-xl border border-border bg-accent/40 p-5 sm:p-6">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
            <FolderSimple className="size-4" aria-hidden="true" /> Start your study library
          </span>
          <h2 className="mt-2 text-xl font-medium leading-7 tracking-tight sm:text-2xl sm:leading-8">
            Upload your lecture notes
          </h2>
          <p className="mt-2 max-w-md text-sm leading-5 text-muted-foreground">
            Drop in PDF slides, lecture notes, or DOCX handouts. Sivva extracts concepts, creates structured study guides, and lets you ask grounded questions.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {uploadSlot ?? <UploadDocument label="Upload notes" />}
          <span className="text-xs text-muted-foreground">PDF or DOCX · up to 4 MB</span>
        </div>
      </div>

      <div className="hidden rounded-xl border border-border bg-surface p-4 sm:flex sm:items-center sm:justify-center @min-[48rem]/desk:flex">
        <div className="w-full max-w-xs">
          <LectureNotebook />
        </div>
      </div>
    </div>
  );
}

export function LibraryNoMatches({
  search,
  statusFilter,
  onReset,
}: {
  search: string;
  statusFilter: StatusFilter;
  onReset: () => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-8 text-center sm:p-12">
      <div className="mx-auto grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <MagnifyingGlass className="size-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-medium text-foreground">No matching lecture notes</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
        {search
          ? `We couldn’t find anything matching "${search}"${statusFilter !== "all" ? ` in ${statusFilter}` : ""}.`
          : "No notes match the selected status filter."}
      </p>
      <Button variant="outline" size="sm" className="mt-5" onClick={onReset}>
        Reset filters & search
      </Button>
    </div>
  );
}

export function LibrarySkeleton({ view = "grid" }: { view?: "grid" | "list" }) {
  return (
    <div className="min-w-0 space-y-4" role="status" aria-label="Loading library notes">
      <div className="min-w-0 space-y-3">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 min-w-0 flex-1 sm:max-w-md">
            <Skeleton className="h-11 md:h-9 w-full rounded-md" />
            <Skeleton className="size-11 sm:hidden rounded-md shrink-0" />
          </div>
          <div className="flex min-w-0 items-center justify-end gap-2">
            <Skeleton className="h-8 w-24 rounded-md" />
            <Skeleton className="h-8 w-14 rounded-md" />
            <Skeleton className="hidden sm:block h-9 w-32 rounded-md" />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full min-w-0 max-w-full items-center gap-2 overflow-x-auto overscroll-x-contain py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto">
            <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
            <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
            <Skeleton className="h-6 w-24 shrink-0 rounded-full" />
            <Skeleton className="h-6 w-28 shrink-0 rounded-full" />
          </div>
          <Skeleton className="h-4 w-32 shrink-0" />
        </div>
      </div>

      {view === "grid" ? (
        <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex min-h-56 flex-col justify-between rounded-xl border border-border bg-surface p-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Skeleton className="h-5 w-16 rounded-md" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                </div>
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
              <div className="flex items-center justify-between border-t border-border pt-4">
                <Skeleton className="h-8 w-28 rounded-md" />
                <Skeleton className="size-8 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <Skeleton className="size-10 shrink-0 rounded-lg" />
                <div className="min-w-0 space-y-2">
                  <Skeleton className="h-4 w-32 sm:w-48" />
                  <Skeleton className="h-3 w-24 sm:w-28" />
                </div>
              </div>
              <Skeleton className="h-8 w-20 shrink-0 rounded-md sm:w-24" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
