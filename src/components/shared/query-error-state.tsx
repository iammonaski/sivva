"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { describeError } from "@/lib/error-copy";
import { ErrorState } from "./error-state";

export function QueryErrorState({
  error,
  refetch,
  fetchStatus,
  retryLabel = "Try again",
  fallback,
  ...view
}: Pick<ComponentProps<typeof ErrorState>, "title" | "variant" | "className"> & {
  error: unknown;
  refetch: (options?: { cancelRefetch?: boolean }) => Promise<unknown>;
  fetchStatus: "fetching" | "paused" | "idle";
  retryLabel?: string;
  fallback?: ReactNode;
}) {
  const paused = fetchStatus === "paused";
  const copy = describeError(error, paused);
  const size = view.variant === "inline" ? "sm" : "default";
  const action =
    copy.recovery === "sign-in" ? (
      <Button asChild size={size}>
        <Link href="/login">Sign in</Link>
      </Button>
    ) : copy.recovery === "retry" ? (
      <Button
        type="button"
        size={size}
        disabled={fetchStatus !== "idle"}
        onClick={() => void refetch({ cancelRefetch: false })}
      >
        {paused ? "Waiting for connection…" : fetchStatus === "fetching" ? "Retrying…" : retryLabel}
      </Button>
    ) : null;

  return (
    <ErrorState
      {...view}
      description={copy.description}
      tone={copy.tone}
      actions={
        (action || fallback) && (
          <>
            {action}
            {fallback}
          </>
        )
      }
    />
  );
}
