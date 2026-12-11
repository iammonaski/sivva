import Link from "next/link";
import { Logo, LogoMark } from "@/components/shared/logo";
import { SiteHeaderAuth } from "@/components/layout/site-header-auth";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function SiteHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 px-4 pt-3 pb-2 sm:px-6 sm:pt-4">
      <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between gap-2 rounded-full border border-border/70 bg-surface/75 px-2 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:px-3">
        <Link
          href="/"
          aria-label="Sivva home"
          className="flex h-11 shrink-0 items-center rounded-full px-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
        >
          <LogoMark className="h-7 w-7 text-primary sm:hidden" />
          <Logo className="hidden sm:inline-flex" />
        </Link>

        <nav aria-label="Header navigation" className="flex items-center gap-1">
          <ThemeToggle className="rounded-full" />
          <SiteHeaderAuth />
        </nav>
      </div>
    </header>
  );
}
