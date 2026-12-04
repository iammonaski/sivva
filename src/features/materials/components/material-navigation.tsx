"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  FileText,
  ListBullets,
  ListChecks,
  SidebarSimple,
} from "@phosphor-icons/react";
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
import { cn } from "@/lib/utils";
import type { NotesSection } from "../client/study-location";

const sections = [
  { id: "overview", label: "Overview", icon: FileText },
  { id: "topics", label: "Topics", icon: ListBullets },
  { id: "guide", label: "Study guide", icon: BookOpen },
  { id: "resources", label: "Resources", icon: Compass },
  { id: "practice", label: "Practice", icon: ListChecks },
] as const;

type Props = {
  current: NotesSection;
  source: boolean;
  ready: boolean;
  selectedTopic: string | null;
  topics?: { id: string; title: string }[];
  loadingTopics?: boolean;
  onSelect: (section: NotesSection, topic?: string) => void;
};

function BackToLibrary() {
  return (
    <Button
      asChild
      variant="ghost"
      className="justify-start px-2.5 text-muted-foreground hover:text-foreground"
    >
      <Link href="/library" aria-label="Back to Library">
        <ArrowLeft aria-hidden="true" />
        Library
      </Link>
    </Button>
  );
}

export function MaterialNavigation({
  current,
  source,
  ready,
  selectedTopic,
  topics,
  loadingTopics,
  onSelect,
}: Props) {
  return (
    <aside
      aria-label="Document sidebar"
      className="hidden min-h-0 w-56 shrink-0 flex-col border-r border-border bg-background p-3 lg:flex dark:bg-surface"
    >
      <BackToLibrary />
      {ready && (
        <nav
          aria-label="Study notes"
          className="mt-4 min-h-0 flex-1 space-y-1 overflow-y-auto border-t border-border px-0.5 pt-4"
        >
          <p className="mb-2 px-2.5 text-xs font-medium text-muted-foreground">Study notes</p>
          {sections.map(({ id, label, icon: Icon }) => {
            const active = !source && current === id;
            return (
              <div key={id}>
                <Button
                  variant="ghost"
                  aria-current={active ? "page" : undefined}
                  onClick={() => onSelect(id)}
                  className={cn(
                    "w-full justify-start gap-2.5 px-2.5 font-normal",
                    active
                      ? "bg-accent font-medium text-accent-foreground hover:bg-accent"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon weight={active ? "fill" : "regular"} aria-hidden="true" />
                  {label}
                </Button>
                {id === "topics" &&
                  current === "topics" &&
                  (loadingTopics ? (
                    <div
                      className="space-y-2 py-2 pl-8"
                      aria-busy="true"
                      aria-label="Loading topic outline"
                    >
                      <Skeleton className="h-3 w-28" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  ) : (
                    !!topics?.length && (
                      <ol
                        className="my-1.5 ml-[17px] animate-[workspace-enter_200ms_var(--ease-out)_both] space-y-0.5 border-l border-border pr-0.5 pl-2 motion-reduce:animate-[fade-in_200ms_var(--ease-out)_both]"
                        aria-label="Topic outline"
                      >
                        {topics.map(({ id: topicId, title }, index) => {
                          const selected = !source && selectedTopic === topicId;
                          return (
                            <li key={topicId}>
                              <button
                                type="button"
                                aria-current={selected ? "location" : undefined}
                                onClick={() => onSelect("topics", topicId)}
                                className={cn(
                                  "flex min-h-8 w-full items-start gap-2 rounded-sm px-2 py-1.5 text-left text-xs leading-relaxed transition-colors duration-150 ease-[var(--ease-out)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                                  selected
                                    ? "bg-accent/60 font-medium text-accent-foreground"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                                )}
                              >
                                <span className="shrink-0 tabular-nums">{index + 1}.</span>
                                <span className="min-w-0 wrap-anywhere">{title}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ol>
                    )
                  ))}
              </div>
            );
          })}
        </nav>
      )}
    </aside>
  );
}

export function MaterialMobileNavigation({
  current,
  source,
  ready,
  selectedTopic,
  topics,
  onSelect,
}: Props) {
  const currentLabel = sections.find(({ id }) => id === current)?.label;
  return ready ? (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="text-muted-foreground lg:hidden"
          title="Study navigation"
          aria-label={`Study navigation${source ? "" : `: ${currentLabel}`}`}
        >
          <SidebarSimple aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 max-w-[calc(100vw-1.5rem)]">
        <DropdownMenuLabel>Study notes</DropdownMenuLabel>
        {sections.map(({ id, label, icon: Icon }) => (
          <DropdownMenuItem
            key={id}
            aria-current={!source && current === id ? "page" : undefined}
            className={cn(!source && current === id && "bg-muted font-medium")}
            onSelect={() => onSelect(id)}
          >
            <Icon aria-hidden="true" />
            {label}
          </DropdownMenuItem>
        ))}
        {current === "topics" && !!topics?.length && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Topic outline</DropdownMenuLabel>
            {topics.map(({ id, title }, index) => (
              <DropdownMenuItem
                key={id}
                aria-current={!source && selectedTopic === id ? "location" : undefined}
                className={cn(
                  "items-start wrap-anywhere",
                  !source && selectedTopic === id && "bg-muted font-medium",
                )}
                onSelect={() => onSelect("topics", id)}
              >
                <span className="shrink-0 tabular-nums">{index + 1}.</span>
                <span className="min-w-0">{title}</span>
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  ) : null;
}
