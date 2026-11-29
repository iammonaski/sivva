"use client";

import type { ReactNode } from "react";
import { FolderSimple } from "@phosphor-icons/react";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { MobileWorkspaceMenu } from "@/components/layout/workspace-menu";

export function LibraryNavbar({ children }: { children?: ReactNode }) {
  return (
    <>
      <header className="workspace-header flex items-center justify-between gap-4 border-b border-border pb-2">
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <FolderSimple className="size-4" aria-hidden="true" /> Library
        </span>
        <ThemeToggle className="hidden lg:inline-flex" />
        <MobileWorkspaceMenu />
      </header>
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-64">
          <h1 className="line-clamp-2 wrap-anywhere text-2xl font-medium leading-8 tracking-tight sm:text-[32px] sm:leading-10">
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
