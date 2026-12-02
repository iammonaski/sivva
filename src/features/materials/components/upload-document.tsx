"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LockSimple, UploadSimple } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc/client";
import { cn } from "@/lib/utils";
import { MAX_FILE_BYTES, uploadErrorSchema, uploadResponseSchema } from "../schemas/material";

export function UploadDocument({
  className,
  label = "Upload document",
  variant = "default",
  toolbar = false,
  compactOnMobile = false,
  illustration,
}: {
  className?: string;
  label?: string;
  variant?: "default" | "outline";
  toolbar?: boolean;
  compactOnMobile?: boolean;
  illustration?: ReactNode;
}) {
  const hint = useId();
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const router = useRouter();
  const utils = trpc.useUtils();
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    if (busy.current) return;
    setError(null);
    if (file.size > MAX_FILE_BYTES || file.size === 0 || !/\.(pdf|docx)$/i.test(file.name)) {
      setError("Choose a non-empty PDF or DOCX, 4 MB or smaller.");
      if (input.current) input.current.value = "";
      return;
    }
    busy.current = true;
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/materials/upload", { method: "POST", body });
      const data: unknown = await response.json();
      if (!response.ok) {
        const parsed = uploadErrorSchema.safeParse(data);
        throw new Error(
          parsed.success ? parsed.data.error : "The upload failed. Please try again.",
        );
      }
      const result = uploadResponseSchema.parse(data);
      void utils.material.list.invalidate();
      void utils.dashboard.invalidate();
      router.push(`/library/${result.materialId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The upload failed. Please try again.");
    } finally {
      busy.current = false;
      setUploading(false);
      if (input.current) input.current.value = "";
    }
  }

  const chooseFile = () => input.current?.click();
  const actionText = uploading ? "Uploading notes…" : label;
  const feedback = (
    <>
      <span role="status" className="sr-only">
        {uploading ? "Uploading your lecture notes." : ""}
      </span>
      {uploading && (
        <Skeleton
          className={cn("mt-3 h-1.5 w-32 bg-primary/20", compactOnMobile && "max-md:col-span-full")}
        />
      )}
      {error && (
        <p
          role="alert"
          className={cn(
            "mt-2 max-w-sm text-sm font-medium break-words text-foreground",
            compactOnMobile && "max-md:col-span-full",
          )}
        >
          {error}
        </p>
      )}
    </>
  );
  return (
    <div className={cn(toolbar && "text-right", compactOnMobile && "max-md:contents", className)}>
      <input
        ref={input}
        type="file"
        className="hidden"
        aria-label="Choose a document"
        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        disabled={uploading}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      {illustration ? (
        <>
          <button
            type="button"
            disabled={uploading}
            onClick={chooseFile}
            aria-label={actionText}
            aria-describedby={hint}
            onDragOver={(event) => {
              event.preventDefault();
              if (!uploading) setDragging(true);
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                setDragging(false);
            }}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (uploading) return;
              if (event.dataTransfer.files.length !== 1) {
                setError("Drop one PDF or DOCX at a time.");
                return;
              }
              void upload(event.dataTransfer.files[0]);
            }}
            className={cn(
              "flex min-h-64 w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-border bg-accent/60 p-5 text-left text-foreground outline-none hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-wait sm:p-6",
              dragging && "ring-2 ring-primary ring-inset",
            )}
          >
            <span className="min-w-0">
              <span className="block text-xl leading-7 font-medium tracking-tight sm:text-2xl sm:leading-8">
                Start with your lecture notes
              </span>
              <span className="mt-2 block max-w-sm text-sm leading-5 text-muted-foreground">
                Turn a lecture into a study guide, then ask questions about your notes.
              </span>
              <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground md:min-h-9">
                <UploadSimple aria-hidden="true" className="size-4 shrink-0" />
                {actionText}
              </span>
              <span id={hint} className="mt-3 block text-xs leading-5 text-muted-foreground">
                <span className="hidden sm:inline">Or drop a file here. </span>PDF or DOCX, up to 4
                MB.
              </span>
            </span>
            <span aria-hidden="true" className="hidden w-[36%] max-w-48 shrink-0 sm:block">
              {illustration}
            </span>
          </button>
          <p className="mt-3 flex items-start gap-2 px-1 text-xs leading-5 text-muted-foreground">
            <LockSimple className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Only you can access your uploaded notes.
          </p>
        </>
      ) : (
        <>
          {toolbar ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={uploading}
              aria-describedby={hint}
              onClick={chooseFile}
              className="group min-h-11 px-1 hover:bg-transparent"
            >
              <span className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-accent px-2.5 text-accent-foreground group-hover:bg-primary/15 group-active:bg-primary/20">
                <UploadSimple aria-hidden="true" />
                {actionText}
              </span>
            </Button>
          ) : (
            <Button
              type="button"
              variant={variant}
              disabled={uploading}
              aria-describedby={hint}
              onClick={chooseFile}
              className={compactOnMobile ? "max-md:w-11 max-md:px-0" : undefined}
            >
              <UploadSimple aria-hidden="true" />
              {compactOnMobile ? <span className="max-md:sr-only">{actionText}</span> : actionText}
            </Button>
          )}
          <span
            id={hint}
            className={toolbar ? "block text-xs leading-4 text-muted-foreground" : "sr-only"}
          >
            PDF / DOCX · 4 MB max
          </span>
        </>
      )}
      {feedback}
    </div>
  );
}
