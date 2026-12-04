"use client";

import Link from "next/link";
import { useTransition } from "react";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";

export default function RouteError({ error, retry }: { error: unknown; retry: () => void }) {
  const [retrying, startTransition] = useTransition();
  const reference =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <main className="flex flex-1 flex-col justify-center">
      <ErrorState
        variant="page"
        title="This page couldn’t load"
        description="Try loading it again. If it still doesn’t open, return to the homepage."
        reference={reference}
        actions={
          <>
            <Button type="button" disabled={retrying} onClick={() => startTransition(retry)}>
              {retrying ? "Retrying…" : "Try again"}
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Go to homepage</Link>
            </Button>
          </>
        }
      />
    </main>
  );
}
