import Image from "next/image";
import Link from "next/link";
import {
  ArrowClockwise,
  CaretLeft,
  CaretRight,
  Check,
  LockSimple,
  Plus,
  ShareNetwork,
  Sparkle,
} from "@phosphor-icons/react/dist/ssr";
import { SiteHeader } from "@/components/layout/site-header";
import { ButtonChevron } from "@/components/shared/button-chevron";
import { DarkCarbonSpotlightBackground } from "@/components/shared/dark-carbon-spotlight-background";
import { RotatingText } from "@/components/shared/rotating-text";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const HIGHLIGHTS = ["Grounded in your notes", "Page-level citations", "PDF & DOCX"];

export default function Home() {
  return (
    <div className="flex min-h-[100svh] flex-col">
      <SiteHeader />

      <main className="relative isolate flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(110%_65%_at_50%_-12%,var(--secondary)_0%,var(--accent)_32%,transparent_68%)] opacity-40 dark:opacity-0"
        />
        <DarkCarbonSpotlightBackground
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 hidden dark:block"
        />

        <div className="mx-auto w-full max-w-6xl px-5 pt-28 sm:px-8 sm:pt-32 lg:pt-36">
          <section className="mx-auto max-w-3xl text-center">
            <div className="motion-safe:animate-[fade-rise_0.5s_ease-out_both]">
              <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface/70 px-3.5 py-1.5 text-xs font-medium text-primary backdrop-blur-sm dark:bg-surface/50">
                <Sparkle weight="fill" aria-hidden="true" className="h-3.5 w-3.5" />
                Meet your new study companion
              </span>
            </div>

            <h1 className="mt-6 text-[2.25rem] leading-[1.1] font-semibold tracking-[-0.045em] text-balance text-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.06s_both] sm:text-6xl sm:leading-[1.04] lg:text-[4.25rem]">
              Understand more.
              <br />
              Study <RotatingText texts={["smarter", "with focus", "with clarity"]} />
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.12s_both] sm:text-base">
              Turn lecture PDFs and notes into clear study guides, organised topics, and answers
              grounded in your material.
            </p>

            <div className="mt-7 flex flex-col items-center justify-center gap-3 motion-safe:animate-[fade-rise_0.6s_ease-out_0.18s_both] sm:flex-row">
              <Link
                href="/register"
                className={buttonVariants({
                  size: "lg",
                  className: "h-11 w-full px-5 text-sm sm:w-auto",
                })}
              >
                Get started
                <ButtonChevron />
              </Link>
              <Link
                href="/login"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "h-11 w-full px-5 text-sm sm:w-auto",
                })}
              >
                Sign in
              </Link>
            </div>

            <ul className="mt-5 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.24s_both] sm:flex-row sm:gap-5">
              {HIGHLIGHTS.map((item, index) => (
                <li
                  key={item}
                  className={cn(
                    "flex items-center gap-1.5",
                    index > 0 && "sm:border-l sm:border-border sm:pl-5",
                  )}
                >
                  <Check weight="bold" aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <div className="relative left-1/2 mt-10 w-[calc(100vw-2rem)] max-w-5xl -translate-x-1/2 motion-safe:animate-[fade-rise_0.8s_ease-out_0.2s_both] sm:mt-14">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-5 -top-5 -z-10 hidden border-x border-dashed border-border/70 sm:block"
            />
            <div className="relative overflow-hidden rounded-2xl border border-border/80 bg-surface">
              <div className="flex h-11 items-center gap-3 border-b border-border/70 bg-muted/70 px-3 sm:px-4">
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                </div>
                <div className="hidden items-center gap-2 text-muted-foreground sm:flex">
                  <CaretLeft aria-hidden="true" className="h-3.5 w-3.5" />
                  <CaretRight aria-hidden="true" className="h-3.5 w-3.5 opacity-40" />
                  <ArrowClockwise aria-hidden="true" className="h-3 w-3" />
                </div>
                <div className="flex min-w-0 flex-1 justify-center">
                  <div className="flex h-7 w-full max-w-sm items-center justify-center gap-1.5 rounded-lg border border-border/70 bg-background/90 px-3 text-[11px] text-muted-foreground">
                    <LockSimple aria-hidden="true" className="h-3 w-3 shrink-0" />
                    <span className="truncate">sivva.app/dashboard</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2 text-muted-foreground">
                  <ShareNetwork aria-hidden="true" className="h-3.5 w-3.5" />
                  <Plus aria-hidden="true" className="h-4 w-4" />
                </div>
              </div>
              <Image
                src="/images/dashboard-preview-light.png"
                alt="Sivva dashboard in light mode, with notes, study progress, and study tools"
                width={1920}
                height={1080}
                sizes="(max-width: 1056px) calc(100vw - 2rem), 1024px"
                className="block h-auto w-full dark:hidden"
              />
              <Image
                src="/images/dashboard-preview-dark.png"
                alt="Sivva dashboard in dark mode, with notes, study progress, and study tools"
                width={1920}
                height={1080}
                sizes="(max-width: 1056px) calc(100vw - 2rem), 1024px"
                className="hidden h-auto w-full dark:block"
              />
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-transparent via-background/80 to-background"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
