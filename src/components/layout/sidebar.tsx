"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, SidebarSimple } from "@phosphor-icons/react";
import { useSession } from "@/lib/auth/auth-client";
import { trpc } from "@/lib/trpc/client";
import { LogoMark } from "@/components/shared/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { WORKSPACE_LINKS, WorkspaceMenu } from "./workspace-menu";
import { useSidebarPreference, setSidebarCollapsed } from "./sidebar-preference";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const collapsed = useSidebarPreference();
  const recentDocuments = trpc.dashboard.getStats.useQuery(undefined, {
    enabled: Boolean(session?.user) && !collapsed,
  });

  function navigationItem(item: (typeof WORKSPACE_LINKS)[number]) {
    const currentPage = pathname === item.href;
    const active = currentPage || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    return (
      <Tooltip key={item.href}>
        <TooltipTrigger asChild>
          <Link
            href={item.href}
            aria-current={currentPage ? "page" : undefined}
            aria-label={item.label}
            className={cn(
              "flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs leading-4 whitespace-nowrap transition-[color,background-color,transform] duration-150 ease-[var(--ease-out)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.98] motion-reduce:active:scale-100 lg:min-h-9 lg:w-full lg:text-sm",
              collapsed ? "lg:px-0" : "lg:justify-start lg:gap-2.5 lg:px-2.5",
              currentPage || (active && collapsed)
                ? "bg-accent font-medium text-accent-foreground"
                : active
                  ? "bg-muted font-medium text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon
              className="size-[18px] shrink-0"
              weight={active ? "fill" : "regular"}
              aria-hidden="true"
            />
            <span className={cn("truncate", collapsed && "lg:hidden")}>{item.label}</span>
          </Link>
        </TooltipTrigger>
        {collapsed && (
          <TooltipContent side="right" sideOffset={10} className="hidden lg:block">
            {item.label}
          </TooltipContent>
        )}
      </Tooltip>
    );
  }

  return (
    <TooltipProvider delayDuration={300}>
      <aside
        aria-label="Workspace sidebar"
        data-collapsed={collapsed}
        className={cn(
          "relative z-10 hidden h-full min-w-0 shrink-0 flex-col overflow-hidden border-r border-border bg-background p-3 transition-[width] duration-220 ease-[var(--ease-out)] motion-reduce:transition-none lg:flex dark:bg-surface",
          collapsed ? "lg:w-18" : "lg:w-56",
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-center gap-1 transition-[background-color,border-color] duration-200 ease-[var(--ease-out)] lg:mb-5 lg:min-h-11 lg:justify-between lg:rounded-md lg:border lg:border-border lg:bg-surface lg:px-1.5 dark:lg:bg-muted/50",
            collapsed &&
              "lg:justify-center lg:border-transparent lg:bg-transparent lg:px-0 dark:lg:bg-transparent",
          )}
        >
          <Link
            href="/dashboard"
            aria-label="Sivva dashboard"
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-md pr-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:min-h-9",
              collapsed && "lg:hidden",
            )}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground">
              <LogoMark className="size-5" />
            </span>
            <span className="hidden text-sm font-medium tracking-tight min-[360px]:inline">
              Sivva
            </span>
          </Link>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="hidden shrink-0 text-muted-foreground lg:inline-flex"
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                aria-controls="workspace-links"
                onClick={() => setSidebarCollapsed(!collapsed)}
              >
                <SidebarSimple className="size-4" aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={10}>
              {collapsed ? "Expand sidebar" : "Collapse sidebar"}
            </TooltipContent>
          </Tooltip>
        </div>

        <div
          id="workspace-links"
          className="min-w-0 lg:-mx-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-1 lg:pb-2"
        >
          {!collapsed && (
            <p className="mb-1.5 hidden animate-[fade-in_180ms_var(--ease-out)_both] px-2.5 text-xs font-medium text-muted-foreground lg:block">
              Workspace
            </p>
          )}
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-1 lg:flex-col lg:items-stretch"
          >
            {WORKSPACE_LINKS.map(navigationItem)}
          </nav>

          {!collapsed && (isPending || session?.user) && (
            <section
              aria-labelledby="recent-documents-heading"
              className="mt-4 hidden animate-[fade-in_180ms_var(--ease-out)_both] border-t border-border pt-4 lg:block"
            >
              <h2
                id="recent-documents-heading"
                className="mb-1.5 px-2.5 text-xs font-medium text-muted-foreground"
              >
                Recent notes
              </h2>
              {isPending || recentDocuments.isLoading ? (
                <div aria-busy="true" aria-label="Fetching recent notes" className="space-y-0.5">
                  {["w-28", "w-24", "w-32"].map((width) => (
                    <div key={width} className="flex h-8 items-center gap-2.5 px-2.5">
                      <Skeleton className="size-4 shrink-0 bg-border" />
                      <Skeleton className={cn("h-3 bg-border", width)} />
                    </div>
                  ))}
                </div>
              ) : recentDocuments.error ? (
                <div className="px-2.5">
                  <p role="status" className="text-xs leading-5 text-muted-foreground">
                    Recent notes couldn’t load.
                  </p>
                  <Button
                    variant="link"
                    size="sm"
                    className="px-0 lg:px-0"
                    onClick={() => void recentDocuments.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              ) : recentDocuments.data?.recentMaterials.length ? (
                <ul className="space-y-0.5">
                  {recentDocuments.data.recentMaterials.slice(0, 4).map((material) => {
                    const href = `/library/${encodeURIComponent(material.id)}`;
                    const currentPage = pathname === href;
                    return (
                      <li key={material.id}>
                        <Link
                          href={href}
                          title={material.title}
                          aria-current={currentPage ? "page" : undefined}
                          className={cn(
                            "flex min-h-8 min-w-0 items-center gap-2.5 rounded-sm px-2.5 text-xs transition-[color,background-color,transform] duration-150 ease-[var(--ease-out)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:scale-[0.98] motion-reduce:active:scale-100",
                            currentPage
                              ? "bg-accent font-medium text-accent-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          <FileText className="size-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">{material.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-2.5 py-1 text-xs leading-5 text-muted-foreground">
                  Your uploads will appear here.
                </p>
              )}
            </section>
          )}
        </div>

        <div className="shrink-0 border-t border-border pt-2">
          <WorkspaceMenu placement="sidebar" collapsed={collapsed} />
        </div>
      </aside>
    </TooltipProvider>
  );
}
