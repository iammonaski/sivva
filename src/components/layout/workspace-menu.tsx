"use client";

import { Suspense, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  CaretUpDown,
  Check,
  Desktop,
  FolderSimple,
  Gear,
  List,
  ListChecks,
  Moon,
  SignOut,
  SquaresFour,
  Sun,
  User,
} from "@phosphor-icons/react";
import { LogoMark } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  elementCenter,
  isThemeName,
  useThemeTransition,
  type RevealOrigin,
} from "@/hooks/use-theme-transition";
import { signOut, useSession } from "@/lib/auth/auth-client";
import { cn } from "@/lib/utils";

export const WORKSPACE_LINKS = [
  { label: "Dashboard", href: "/dashboard", icon: SquaresFour },
  { label: "Library", href: "/library", icon: FolderSimple },
  { label: "Practice", href: "/practice", icon: ListChecks },
];

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Desktop },
];
const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function MobileWorkspaceMenu() {
  return (
    <div className="shrink-0 lg:hidden">
      <Suspense
        fallback={<Skeleton aria-label="Loading workspace menu" className="size-11 rounded-md" />}
      >
        <WorkspaceMenu placement="mobile" />
      </Suspense>
    </div>
  );
}

export function WorkspaceMenu({
  placement,
  collapsed = false,
}: {
  placement: "sidebar" | "mobile";
  collapsed?: boolean;
}) {
  const mobile = placement === "mobile";
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { theme } = useTheme();
  const changeTheme = useThemeTransition();
  const revealOrigin = useRef<RevealOrigin | null>(null);
  const mounted = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const account = session?.user;
  const accountName = account?.name?.trim() || "Student";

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

  if (!mobile && isPending) {
    return (
      <div
        aria-busy="true"
        aria-label="Fetching your profile"
        className={cn(
          "flex items-center gap-2.5",
          collapsed ? "h-11 justify-center" : "h-14 px-2.5",
        )}
      >
        <Skeleton
          className={cn("shrink-0 rounded-sm bg-border", collapsed ? "size-7" : "size-9")}
        />
        {!collapsed && (
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-24 bg-border" />
            <Skeleton className="h-3 w-12 bg-border" />
          </div>
        )}
      </div>
    );
  }
  if (!mobile && !account) {
    return (
      <Button asChild variant="ghost" className="w-full px-2 text-xs">
        <Link href="/login">Sign in</Link>
      </Button>
    );
  }

  return (
    <DropdownMenu modal={!mobile}>
      <DropdownMenuTrigger asChild>
        {mobile ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Open workspace menu"
            className="size-11 touch-manipulation text-muted-foreground active:bg-muted data-[state=open]:bg-muted data-[state=open]:text-foreground"
          >
            <List className="size-5" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            aria-label={`${accountName}, open profile menu`}
            className={cn(
              "h-14! w-full bg-transparent px-0 text-left font-normal hover:bg-muted focus-visible:ring-offset-0 focus-visible:ring-inset",
              !collapsed && "h-14 justify-start gap-2.5 px-2.5",
            )}
          >
            <span
              className={cn(
                "grid shrink-0 place-items-center rounded-sm bg-accent text-accent-foreground",
                collapsed ? "size-7" : "size-9",
              )}
            >
              <User className={collapsed ? "size-4" : "size-5"} aria-hidden="true" />
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1">
                  <span
                    className="block truncate text-sm leading-5 font-medium"
                    title={accountName}
                  >
                    {accountName}
                  </span>
                  <span className="block text-xs leading-4 text-muted-foreground">Account</span>
                </span>
                <CaretUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </>
            )}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side={mobile ? "bottom" : "top"}
        align={mobile ? "end" : "start"}
        sideOffset={8}
        collisionPadding={12}
        className={mobile ? "w-64 max-w-[calc(100vw-1.5rem)] lg:hidden" : "w-64 max-lg:hidden"}
      >
        <DropdownMenuLabel className="flex items-center gap-2.5 px-2.5 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-accent text-accent-foreground">
            {mobile ? (
              <LogoMark className="size-5" />
            ) : (
              <User className="size-4" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            {isPending && !account ? (
              <div aria-busy="true" aria-label="Fetching your profile" className="space-y-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-32 max-w-full" />
              </div>
            ) : (
              <>
                <span
                  className="block truncate text-sm leading-5 font-medium"
                  title={account ? accountName : undefined}
                >
                  {account ? accountName : "Sivva"}
                </span>
                {account && (
                  <span
                    className="mt-0.5 block truncate text-xs leading-4 font-normal text-muted-foreground"
                    title={account.email}
                  >
                    {account.email}
                  </span>
                )}
              </>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {mobile && (
          <>
            <DropdownMenuGroup aria-label="Workspace">
              {WORKSPACE_LINKS.map(({ href, label, icon: Icon }) => {
                const current = pathname === href;
                const active = current || pathname.startsWith(`${href}/`);
                return (
                  <DropdownMenuItem
                    key={href}
                    asChild
                    className={cn("touch-manipulation", active && "bg-muted font-medium")}
                  >
                    <Link
                      href={href}
                      aria-current={current ? "page" : active ? "location" : undefined}
                    >
                      <Icon
                        className="size-4"
                        weight={active ? "fill" : "regular"}
                        aria-hidden="true"
                      />
                      {label}
                      {active && (
                        <Check
                          className="ml-auto size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        {account ? (
          <DropdownMenuItem asChild>
            <Link href="/settings" aria-current={pathname === "/settings" ? "page" : undefined}>
              <Gear className="size-4" aria-hidden="true" />
              Settings
            </Link>
          </DropdownMenuItem>
        ) : (
          !isPending && (
            <DropdownMenuItem asChild>
              <Link href="/login">
                <User className="size-4" aria-hidden="true" />
                Sign in
              </Link>
            </DropdownMenuItem>
          )
        )}
        <DropdownMenuSeparator />
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <span className="text-xs text-muted-foreground">Appearance</span>
          <DropdownMenuRadioGroup
            aria-label="Appearance"
            value={mounted ? theme : undefined}
            onValueChange={(value) => {
              if (!isThemeName(value)) return;
              changeTheme(value, revealOrigin.current ?? undefined);
              revealOrigin.current = null;
            }}
            className="flex shrink-0 items-center gap-0.5 rounded-md border border-border bg-muted/60 p-0.5"
          >
            {THEMES.map(({ value, label, icon: Icon }) => (
              <DropdownMenuRadioItem
                key={value}
                value={value}
                aria-label={label}
                textValue={label}
                title={label}
                disabled={!mounted || !theme}
                onSelect={(event) => event.preventDefault()}
                onPointerDown={(event) => {
                  revealOrigin.current = elementCenter(event.currentTarget);
                }}
                onFocus={(event) => {
                  revealOrigin.current = elementCenter(event.currentTarget);
                }}
                className={cn(
                  "min-h-0 touch-manipulation justify-center p-0 text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-[state=checked]:bg-surface data-[state=checked]:text-foreground md:min-h-0 md:py-0 [&>span]:hidden",
                  mobile ? "size-9" : "size-7",
                )}
              >
                <Icon className="size-3.5 text-current" aria-hidden="true" />
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </div>
        {account && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={signingOut}
              onSelect={(event) => {
                event.preventDefault();
                void handleSignOut();
              }}
            >
              <SignOut className="size-4" aria-hidden="true" />
              Sign out
            </DropdownMenuItem>
            {signingOut && (
              <div role="status" aria-label="Signing out" className="px-2 py-2">
                <Skeleton className="h-1 w-full" />
              </div>
            )}
            {signOutError && (
              <p role="alert" className="px-2 py-2 text-xs text-destructive">
                Could not sign out. Try again.
              </p>
            )}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
