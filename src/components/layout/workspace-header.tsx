"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { NotificationsPopover } from "./notifications-popover";
import { ThemeToggle } from "./theme-toggle";
import { MobileWorkspaceMenu } from "./workspace-menu";

export function WorkspaceHeader({
  children,
  actions,
}: {
  children: ReactNode;
  actions?: ReactNode;
}) {
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    const main = header?.closest("main");
    if (!header || !main) return;

    const desktop = window.matchMedia("(min-width: 64rem)");
    const updateDivider = () => {
      const offset = desktop.matches ? main.scrollTop : window.scrollY;
      header.toggleAttribute("data-scrolled", offset > 4);
    };

    updateDivider();
    main.addEventListener("scroll", updateDivider, { passive: true });
    window.addEventListener("scroll", updateDivider, { passive: true });
    desktop.addEventListener("change", updateDivider);
    return () => {
      main.removeEventListener("scroll", updateDivider);
      window.removeEventListener("scroll", updateDivider);
      desktop.removeEventListener("change", updateDivider);
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="workspace-header workspace-header-sticky flex items-center justify-between gap-4"
    >
      <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-muted-foreground">
        {children}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <NotificationsPopover />
        <ThemeToggle className="hidden lg:inline-flex" />
        <MobileWorkspaceMenu />
      </div>
    </header>
  );
}
