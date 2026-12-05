"use client";

import { Suspense } from "react";
import { ListChecks } from "@phosphor-icons/react";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
import { PracticeHub, PracticeHubSkeleton } from "@/features/practice/components/practice-hub";

export default function PracticePage() {
  return (
    <div data-practice className="grid w-full min-w-0 grid-cols-1 gap-4 sm:gap-5">
      <WorkspaceHeader>
        <ListChecks className="size-4" aria-hidden="true" /> Practice
      </WorkspaceHeader>
      <div>
        <h1 className="text-2xl leading-8 font-medium tracking-tight sm:text-[32px] sm:leading-10">
          Practice &amp; revision
        </h1>
        <p className="mt-1 text-sm leading-5 text-muted-foreground">
          Choose a note to take a quiz or review flashcards.
        </p>
      </div>
      <Suspense fallback={<PracticeHubSkeleton />}>
        <PracticeHub />
      </Suspense>
    </div>
  );
}
