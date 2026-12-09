import * as React from "react";
import { AppMain } from "@/components/layout/app-main";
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
      <AppMain>{children}</AppMain>
    </div>
  );
}
