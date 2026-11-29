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
    const active =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    const Icon = item.icon;
    return (
      <Tooltip key={item.href}>
        <TooltipTrigger asChild>
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={item.label}
            className={cn(
              "relative flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-sm px-1.5 text-xs leading-4 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:gap-1.5 sm:px-2 sm:text-[13px] lg:h-9 lg:min-h-0 lg:w-full lg:justify-start lg:gap-0 lg:px-0",
              active
                ? "bg-accent font-medium text-accent-foreground"
                : "font-normal text-foreground/75 hover:bg-muted hover:text-foreground active:bg-border",
            )}
          >
            <span className="flex shrink-0 items-center justify-center lg:w-[38px]">
              <Icon size={18} weight={active ? "fill" : "regular"} aria-hidden="true" />
            </span>
            <span
              className={cn(
                "truncate lg:pr-3",
                collapsed && "lg:hidden",
              )}
            >
              {item.label}
            </span>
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
          "relative z-10 flex shrink-0 flex-row items-center gap-1 border-b border-border bg-background px-2 py-1.5 transition-[width] duration-200 ease-out motion-reduce:transition-none max-lg:sticky max-lg:top-0 max-lg:z-30 sm:gap-2 lg:h-full lg:flex-col lg:items-stretch lg:gap-0 lg:border-r lg:border-b-0 lg:p-0 dark:bg-surface",
          collapsed ? "lg:w-16" : "lg:w-56",
        )}
      >
        <div className="relative flex h-11 shrink-0 items-center px-1 lg:h-[72px] lg:px-3">
          <Link
            href="/dashboard"
            aria-label="Sivva dashboard"
            className={cn(
              "flex min-w-0 items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring",
              collapsed && "lg:invisible",
            )}
          >
            <span className="flex w-[38px] shrink-0 items-center justify-center">
              <LogoMark className="size-7 text-primary" />
            </span>
            <span
              className={cn(
                "ml-1 text-base font-medium tracking-tight",
                collapsed && "lg:hidden",
              )}
            >
              Sivva
            </span>
          </Link>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className={cn(
                  "absolute top-5 hidden size-8 text-foreground/75 hover:bg-border/60 lg:inline-flex lg:size-8",
                  collapsed ? "left-[15px]" : "right-3",
                )}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!collapsed}
                aria-controls="workspace-navigation"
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
          aria-hidden="true"
          className="mx-3 mb-3 hidden border-t border-border/70 lg:block"
        />

        <div className="ml-auto min-w-0 lg:ml-0 lg:min-h-0 lg:flex-1 lg:px-3 lg:pb-3 lg:overflow-y-auto">
          {!collapsed && <p className="mb-2 hidden px-2 text-xs text-muted-foreground lg:block">Workspace</p>}
          <nav
            id="workspace-navigation"
            aria-label="Main navigation"
            className="flex items-center gap-1 lg:block lg:space-y-1"
          >
            {WORKSPACE_ITEMS.map(navigationItem)}
          </nav>

          {!collapsed && (isPending || session?.user) && (
            <section
              aria-labelledby="recent-documents-heading"
              className="mt-7 hidden lg:block"
            >
              <h2
                id="recent-documents-heading"
                className="mb-2 px-2 text-xs font-normal text-muted-foreground"
              >
                Recent documents
              </h2>
              {isPending || recentDocuments.isLoading ? (
                <div aria-busy="true" aria-label="Fetching recent documents" className="space-y-1">
                  {["w-28", "w-24", "w-32"].map((width) => (
                    <div key={width} className="flex h-8 items-center gap-2 px-2">
                      <Skeleton className="size-4 shrink-0 bg-border" />
                      <Skeleton className={cn("h-3 bg-border", width)} />
                    </div>
                  ))}
                </div>
              ) : recentDocuments.error ? (
                <div className="px-2">
                  <p role="status" className="text-xs leading-5 text-muted-foreground">
                    Recent documents couldn’t load.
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
                <ul className="space-y-1">
                  {recentDocuments.data.recentMaterials.slice(0, 4).map((material) => {
                    const href = `/library/${material.id}`;
                    return (
                      <li key={material.id}>
                        <Link
                          href={href}
                          title={material.title}
                          className="flex h-8 min-w-0 items-center rounded-sm text-xs text-foreground/75 outline-none transition-colors hover:bg-border/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span className="flex w-[38px] shrink-0 justify-center">
                            <FileText size={16} weight="regular" aria-hidden="true" />
                          </span>
                          <span className="truncate pr-2">{material.title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="px-2 text-xs leading-5 text-muted-foreground">
                  Your documents will appear here.
                </p>
              )}
            </section>
          )}
        </div>

        <div className="shrink-0 lg:px-3 lg:pb-3">
          <div className="lg:border-t lg:border-border lg:pt-3">
            {isPending ? (
              <div
                aria-busy="true"
                aria-label="Fetching your profile"
                className="flex h-11 items-center lg:h-[38px]"
              >
                <span className="flex w-11 shrink-0 justify-center lg:w-[38px]">
                  <Skeleton className="size-7 rounded-md" />
                </span>
                <Skeleton
                  className={cn(
                    "ml-2 hidden h-3 w-24 lg:block",
                    collapsed && "lg:hidden",
                  )}
                />
              </div>
            ) : session?.user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    aria-label={`${session.user.name || "Student"}, open profile menu`}
                    className="size-11 justify-center gap-0 px-0 text-left font-normal hover:bg-border/60 lg:h-[38px] lg:w-full lg:justify-start lg:px-0"
                  >
                    <span className="flex shrink-0 items-center justify-center lg:w-[38px]">
                      <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-md bg-muted text-xs font-medium text-foreground">
                        <User className="size-4" aria-hidden="true" />
                      </span>
                    </span>
                    <span
                      className={cn(
                        "ml-1 hidden min-w-0 flex-1 truncate text-[13px] lg:block",
                        collapsed && "lg:hidden",
                      )}
                    >
                      {session.user.name || "Student"}
                    </span>
                    <CaretUpDown
                      className={cn(
                        "mr-2 ml-2 hidden size-3.5 text-muted-foreground lg:block",
                        collapsed && "lg:hidden",
                      )}
                      aria-hidden="true"
                    />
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
                      {session.user.name || "Student"}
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
