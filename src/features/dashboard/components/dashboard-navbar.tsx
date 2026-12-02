import type { ReactNode } from "react";
import { SquaresFour } from "@phosphor-icons/react";
import { WorkspaceHeader } from "@/components/layout/workspace-header";
import { useSession } from "@/lib/auth/auth-client";

export function DashboardNavbar({ children }: { children?: ReactNode }) {
  const { data: session } = useSession();
  const name = session?.user.name?.trim();

  return (
    <>
      <WorkspaceHeader>
        <SquaresFour className="size-4" aria-hidden="true" /> Dashboard
      </WorkspaceHeader>
      <div className="flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-64">
          <h1 className="line-clamp-2 text-2xl leading-8 font-medium tracking-tight wrap-anywhere sm:text-[32px] sm:leading-10">
            {name ? `Welcome back, ${name}` : "Welcome back"}
          </h1>
          <p className="mt-1 text-sm leading-5 text-muted-foreground">
            Find your notes and pick up where you left off.
          </p>
        </div>
        {children}
      </div>
    </>
  );
}
