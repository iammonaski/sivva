"use client";

import type { ReactNode } from "react";
import { FolderSimple } from "@phosphor-icons/react";
import { WorkspaceHeader } from "@/components/layout/workspace-header";

export function LibraryNavbar({ children }: { children?: ReactNode }) {
  return (
    <>
      <WorkspaceHeader>
        <FolderSimple className="size-4" aria-hidden="true" /> Library
      </WorkspaceHeader>
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-64">
          <h1 className="line-clamp-2 text-2xl leading-8 font-medium tracking-tight wrap-anywhere sm:text-[32px] sm:leading-10">
            Course library
          </h1>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            All your notes, documents, and study workspaces in one place.
          </p>
        </div>
        {children}
      </div>
    </>
  );
}
