"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  SquaresFour,
  FolderSimple,
  FileText,
  Gear,
  SignOut,
  User,
  CaretUpDown,
  SidebarSimple,
  Sun,
  Moon,
  Desktop,
} from "@phosphor-icons/react";
import { useSession, signOut } from "@/lib/auth/auth-client";
import { trpc } from "@/lib/trpc/client";
import { LogoMark } from "@/components/shared/logo";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import {
  useSidebarPreference,
  setSidebarCollapsed,
} from "./sidebar-preference";
import { cn } from "@/lib/utils";

const WORKSPACE_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: SquaresFour },
  { label: "Library", href: "/library", icon: FolderSimple },
];
const THEME_ITEMS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Desktop },
];
const subscribeToHydration = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    getClientSnapshot,
    getServerSnapshot,
  );
  const collapsed = useSidebarPreference();
  const recentDocuments = trpc.dashboard.getStats.useQuery(undefined, {
    enabled: Boolean(session?.user) && !collapsed,
  });
  const accountName = session?.user.name?.trim() || "Student";
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const result = await signOut();
      if (result.error) throw new Error("Sign out failed");
      router.push("/login");
      router.refresh();
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  function navigationItem(item: (typeof WORKSPACE_ITEMS)[number]) {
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
              "flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-md px-2 text-xs leading-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-9 lg:w-full lg:text-sm",
              collapsed ? "lg:px-0" : "lg:justify-start lg:gap-2.5 lg:px-2.5",
              currentPage || (active && collapsed)
                ? "bg-accent font-medium text-accent-foreground"
                : active ? "bg-muted font-medium text-foreground max-lg:bg-accent max-lg:text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-[18px] shrink-0" weight={active ? "fill" : "regular"} aria-hidden="true" />
            <span className={cn("truncate", collapsed && "lg:hidden")}>{item.label}</span>
          </Link>
        </TooltipTrigger>
        {collapsed && (
          <TooltipContent
            side="right"
            sideOffset={10}
            className="hidden lg:block"
          >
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
          "relative z-10 flex min-w-0 shrink-0 items-center gap-1 border-b border-border bg-background px-2 py-1.5 max-lg:sticky max-lg:top-0 max-lg:z-30 sm:gap-2 sm:px-4 lg:h-full lg:flex-col lg:items-stretch lg:gap-0 lg:border-r lg:border-b-0 lg:p-3 lg:transition-[width] lg:duration-200 lg:ease-out motion-reduce:transition-none dark:bg-surface",
          collapsed ? "lg:w-18" : "lg:w-56",
        )}
      >
        <div className={cn(
          "flex shrink-0 items-center gap-1 lg:mb-5 lg:min-h-11 lg:justify-between lg:rounded-md lg:border lg:border-border lg:bg-surface lg:px-1.5 dark:lg:bg-muted/50",
          collapsed && "lg:justify-center lg:border-transparent lg:bg-transparent lg:px-0 dark:lg:bg-transparent",
        )}>
          <Link
            href="/dashboard"
            aria-label="Sivva dashboard"
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-md pr-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-9",
              collapsed && "lg:hidden",
            )}
          >
            <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-primary text-primary-foreground">
              <LogoMark className="size-5" />
            </span>
            <span className="hidden text-sm font-medium tracking-tight min-[360px]:inline">Sivva</span>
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

        <div id="workspace-links" className="min-w-0 max-lg:ml-auto lg:-mx-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-1 lg:pb-2">
          {!collapsed && <p className="mb-1.5 hidden px-2.5 text-xs font-medium text-muted-foreground lg:block">Workspace</p>}
          <nav aria-label="Main navigation" className="flex items-center gap-1 lg:flex-col lg:items-stretch">
            {WORKSPACE_ITEMS.map(navigationItem)}
          </nav>

          {!collapsed && (isPending || session?.user) && (
            <section
              aria-labelledby="recent-documents-heading"
              className="mt-4 hidden border-t border-border pt-4 lg:block"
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
                            "flex min-h-8 min-w-0 items-center gap-2.5 rounded-sm px-2.5 text-xs outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                            currentPage ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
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

        <div className="shrink-0 lg:border-t lg:border-border lg:pt-2">
          <div>
            {isPending ? (
              <div
                aria-busy="true"
                aria-label="Fetching your profile"
                className="flex h-11 w-11 items-center justify-center gap-2 lg:w-full"
              >
                <Skeleton className="size-7 shrink-0 rounded-sm bg-border" />
                <Skeleton className={cn("hidden h-3 w-24 bg-border lg:block", collapsed && "lg:hidden")} />
              </div>
            ) : session?.user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    aria-label={`${accountName}, open profile menu`}
                    className={cn(
                      "size-11 gap-2 px-0 text-left font-normal focus-visible:ring-inset focus-visible:ring-offset-0 lg:w-full",
                      !collapsed && "lg:h-12 lg:justify-start lg:border lg:border-border lg:bg-surface lg:px-2 lg:hover:bg-muted dark:lg:bg-muted/50",
                    )}
                  >
                    <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-sm bg-accent text-accent-foreground">
                      <User className="size-4" aria-hidden="true" />
                    </span>
                    {!collapsed && (
                      <>
                        <span className="hidden min-w-0 flex-1 lg:block">
                          <span className="block truncate text-xs font-medium">{accountName}</span>
                          <span className="block text-xs text-muted-foreground">Account</span>
                        </span>
                        <CaretUpDown className="hidden size-3.5 shrink-0 text-muted-foreground lg:block" aria-hidden="true" />
                      </>
                    )}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="top"
                  align="start"
                  sideOffset={10}
                  collisionPadding={12}
                  className="w-56"
                >
                  <DropdownMenuLabel className="px-3 py-2">
                    <span className="block truncate text-[13px] font-medium">
                      {accountName}
                    </span>
                    <span className="mt-1 block truncate text-xs font-normal text-muted-foreground">
                      {session.user.email}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="min-h-11 px-3 text-[13px] lg:min-h-8">
                    <Link href="/settings" aria-current={pathname === "/settings" || pathname.startsWith("/settings/") ? "page" : undefined}>
                      <Gear className="size-4" aria-hidden="true" />Settings
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger
                      disabled={!mounted || !theme}
                      className="min-h-11 px-3 text-[13px] lg:min-h-8"
                    >
                      <Sun
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      Appearance
                    </DropdownMenuSubTrigger>
                    <DropdownMenuPortal>
                      <DropdownMenuSubContent
                        sideOffset={2}
                        className="w-28 min-w-0"
                      >
                        <DropdownMenuRadioGroup
                          value={mounted ? theme : undefined}
                          onValueChange={(value) => {
                            if (
                              THEME_ITEMS.some((item) => item.value === value)
                            )
                              setTheme(value);
                          }}
                        >
                          {THEME_ITEMS.map(({ value, label, icon: Icon }) => (
                            <DropdownMenuRadioItem
                              key={value}
                              value={value}
                              className="min-h-11 gap-1 pl-5 text-xs [&>span]:left-1 [&>span]:size-2 lg:min-h-0 lg:py-1"
                            >
                              <Icon
                                className="size-3.5 text-muted-foreground"
                                aria-hidden="true"
                              />
                              {label}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuSubContent>
                    </DropdownMenuPortal>
                  </DropdownMenuSub>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    disabled={signingOut}
                    className="min-h-11 px-3 text-[13px] lg:min-h-8"
                    onSelect={(event) => {
                      event.preventDefault();
                      void handleSignOut();
                    }}
                  >
                    <SignOut className="size-4" aria-hidden="true" />
                    Sign out
                  </DropdownMenuItem>
                  {signingOut && (
                    <div
                      role="status"
                      aria-label="Signing out"
                      className="px-3 py-2"
                    >
                      <Skeleton className="h-1 w-full" />
                    </div>
                  )}
                  {signOutError && (
                    <p
                      role="alert"
                      className="px-3 py-2 text-xs text-destructive"
                    >
                      Could not sign out. Try again.
                    </p>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                asChild
                variant="ghost"
                className="h-11 px-2 text-xs lg:w-full lg:text-[13px]"
              >
                <Link href="/login">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
