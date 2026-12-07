"use client";

import { Suspense } from "react";
import { PracticeHub, PracticeHubSkeleton } from "@/features/practice/components/practice-hub";

export default function PracticePage() {
  return (
    <div data-practice className="flex h-full min-h-0 w-full min-w-0 flex-col">
      <Suspense fallback={<PracticeHubSkeleton />}>
        <PracticeHub />
      </Suspense>
    </div>
  );
}
