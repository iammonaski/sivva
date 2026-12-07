"use client";

import { useEffect, useState } from "react";
import { CaretDown, Check, FileText, MagnifyingGlass } from "@phosphor-icons/react";
import type { inferRouterOutputs } from "@trpc/server";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc/client";
import type { AppRouter } from "@/server/trpc/routers/_app";

type Note = inferRouterOutputs<AppRouter>["practice"]["listNotes"]["items"][number];

export function PracticeNotePicker({
  note,
  onSelect,
}: {
  note: Note;
  onSelect: (note: Note) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`Choose a note: ${note.title}`}
          className="w-full min-w-0 justify-start data-[state=open]:bg-muted"
        >
          <FileText className="text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">{note.title}</span>
          <CaretDown className="text-muted-foreground" aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          aria-label="Choose a note"
          className="z-50 flex max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1.5rem)] min-w-(--radix-popover-trigger-width) flex-col gap-2.5 rounded-xl border border-border bg-popover p-2.5 text-popover-foreground shadow-sm sm:w-96"
        >
          <NoteSearch
            selectedId={note.id}
            onSelect={(selected) => {
              onSelect(selected);
              setOpen(false);
            }}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function NoteSearch({
  selectedId,
  onSelect,
}: {
  selectedId: string;
  onSelect: (note: Note) => void;
}) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const term = search.trim();
  useEffect(() => {
    const timeout = setTimeout(() => setQuery(term), 180);
    return () => clearTimeout(timeout);
  }, [term]);

  const notes = trpc.practice.listNotes.useInfiniteQuery(
    { query },
    { getNextPageParam: (page) => page.nextCursor },
  );
  const items = notes.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <div className="relative shrink-0">
        <MagnifyingGlass
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          autoComplete="off"
          aria-label="Search notes"
          placeholder="Search notes…"
          maxLength={200}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="pl-9"
        />
      </div>
      <div className="max-h-72 min-h-0 overflow-y-auto overscroll-contain">
        {term !== query || notes.isPending ? (
          <div role="status" aria-label="Finding notes" className="space-y-3 px-3 py-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ) : (
          <>
            {items.length > 0 ? (
              <ul aria-label={query ? "Matching notes" : "Recent notes"} className="space-y-1.5">
                {items.map((item) => (
                  <li key={item.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      aria-current={item.id === selectedId ? "true" : undefined}
                      className="h-auto w-full justify-start gap-2.5 rounded-md px-3 py-2.5 text-left aria-[current=true]:bg-muted aria-[current=true]:text-foreground"
                      onClick={() => onSelect(item)}
                    >
                      <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{item.title}</span>
                        {item.fileName !== item.title && (
                          <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">
                            {item.fileName}
                          </span>
                        )}
                      </span>
                      {item.id === selectedId && (
                        <Check className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : !notes.isError ? (
              <p role="status" className="px-3 py-4 text-sm text-muted-foreground">
                No matching notes. Try a different title or filename.
              </p>
            ) : null}

            {notes.isError ? (
              <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-1">
                <p role="alert" className="text-sm text-destructive">
                  Notes couldn’t load.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void (notes.isFetchNextPageError ? notes.fetchNextPage() : notes.refetch())
                  }
                >
                  Try again
                </Button>
              </div>
            ) : null}
            {notes.isFetchingNextPage && (
              <div role="status" aria-label="Finding more notes" className="px-3 py-3">
                <Skeleton className="h-4 w-3/4" />
              </div>
            )}
            {(notes.hasNextPage || (notes.data?.pages.length ?? 0) > 1) && !notes.isError && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-disabled={notes.isFetchingNextPage || !notes.hasNextPage}
                className="w-full text-primary aria-disabled:opacity-60"
                onClick={() => {
                  if (notes.hasNextPage && !notes.isFetching) void notes.fetchNextPage();
                }}
              >
                {notes.hasNextPage ? "Load more notes" : "All notes shown"}
              </Button>
            )}
          </>
        )}
      </div>
    </>
  );
}
