import { Suspense } from "react";
import {
  PracticeAttemptsSkeleton,
  PracticeAttemptsView,
} from "@/features/practice/components/practice-attempts";

export default function PracticeAttemptsPage() {
  return (
    <div data-practice-attempts className="flex h-full min-h-0 w-full min-w-0 flex-col">
      <Suspense
        fallback={
          <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8">
            <PracticeAttemptsSkeleton />
          </div>
        }
      >
        <PracticeAttemptsView />
      </Suspense>
    </div>
  );
}
