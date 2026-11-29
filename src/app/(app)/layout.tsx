import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface lg:h-dvh lg:flex-row lg:overflow-hidden dark:bg-background">
      <a href="#main-content" className="sr-only z-50 rounded-md bg-primary p-3 text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <React.Suspense fallback={<Skeleton className="h-[57px] w-full shrink-0 rounded-none border-b border-border bg-background lg:h-full lg:w-56 lg:border-r lg:border-b-0 dark:bg-surface" />}>
        <Sidebar />
      </React.Suspense>
      <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 outline-none lg:overflow-y-auto">
        <div className="mx-auto max-w-6xl px-4 pt-4 pb-8 sm:px-6 sm:pt-6 sm:pb-10 lg:px-10 lg:py-8 has-[>[data-dashboard]]:max-w-none">
          {children}
        </div>
      </main>
    </div>
  );
}
