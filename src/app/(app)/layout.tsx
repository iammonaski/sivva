import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface lg:h-dvh lg:flex-row lg:overflow-hidden dark:bg-background">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary p-3 text-primary-foreground focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Skip to content
      </a>
      <React.Suspense
        fallback={
          <Skeleton className="hidden h-full w-56 shrink-0 rounded-none border-r border-border bg-background lg:block dark:bg-surface" />
        }
      >
        <Sidebar />
      </React.Suspense>
      <main
        id="main-content"
        tabIndex={-1}
        className="min-w-0 flex-1 overflow-x-clip outline-none lg:overflow-y-auto"
      >
        <div className="mx-auto max-w-6xl px-4 pb-8 has-[>[data-dashboard]]:max-w-none has-[>[data-library]]:max-w-none has-[>[data-practice]]:h-full has-[>[data-practice]]:max-w-none has-[>[data-practice]]:px-0 has-[>[data-practice]]:pb-0 sm:px-6 sm:pb-10 lg:px-10 lg:py-8 lg:has-[.workspace-header-sticky]:pt-0 lg:has-[>[data-practice]]:py-0">
          {children}
        </div>
      </main>
    </div>
  );
}
