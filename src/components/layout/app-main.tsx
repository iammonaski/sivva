"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function AppMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPractice = pathname === "/practice";
  const isWidePage = pathname === "/dashboard" || pathname === "/library";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={cn(
        "min-w-0 flex-1 overflow-x-clip outline-none lg:overflow-y-auto",
        isPractice && "lg:overflow-y-hidden",
      )}
    >
      <div
        className={cn(
          "mx-auto max-w-6xl px-4 pb-8 sm:px-6 sm:pb-10 lg:px-10 lg:py-8",
          isWidePage && "max-w-none lg:pt-0",
          isPractice && "h-full max-w-none px-0 pb-0 sm:px-0 sm:pb-0 lg:px-0 lg:py-0",
        )}
      >
        {children}
      </div>
    </main>
  );
}
