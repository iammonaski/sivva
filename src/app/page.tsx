import Link from "next/link";
import { Check } from "@phosphor-icons/react/dist/ssr";
import { SiteHeader } from "@/components/layout/site-header";
import { ButtonChevron } from "@/components/shared/button-chevron";
import { DarkCarbonSpotlightBackground } from "@/components/shared/dark-carbon-spotlight-background";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const HIGHLIGHTS = ["Grounded in your own notes", "Page-level citations", "PDF & DOCX support"];

export default function Home() {
  return (
    <div className="flex min-h-[100svh] flex-col">
      <SiteHeader />

      <main className="relative isolate flex flex-1 items-center overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(110%_65%_at_50%_-12%,var(--secondary)_0%,var(--accent)_32%,transparent_68%)] opacity-40 dark:opacity-0"
        />
        <DarkCarbonSpotlightBackground
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 hidden dark:block"
        />

        <div className="mx-auto w-full max-w-3xl px-6 pt-20 pb-24 text-center sm:pt-28 sm:pb-32">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3.5 py-1.5 text-xs font-medium tracking-wide text-primary shadow-sm motion-safe:animate-[fade-rise_0.5s_ease-out_both]">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-secondary" />
            AI Study Companion
          </span>

          <h1 className="mt-8 text-[2.75rem] leading-[1.05] font-semibold tracking-[-0.03em] text-balance text-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.06s_both] sm:text-6xl lg:text-7xl">
            Learn smarter.
            <br />
            <span className="text-primary">Study better.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.12s_both] sm:text-lg">
            Upload a lecture PDF or set of notes and get a clear study guide, organised topics, and
            a tutor that answers from your own material.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 motion-safe:animate-[fade-rise_0.6s_ease-out_0.18s_both] sm:flex-row">
            <Link
              href="/register"
              className={buttonVariants({
                size: "lg",
                className: "h-11 w-full px-6 text-[15px] sm:w-auto",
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
                className: "h-11 w-full px-6 text-[15px] sm:w-auto",
              })}
            >
              Sign in
            </Link>
          </div>

          <ul className="mt-14 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.24s_both] sm:flex-row sm:gap-6">
            {HIGHLIGHTS.map((item, index) => (
              <li
                key={item}
                className={cn(
                  "flex items-center gap-2",
                  index > 0 && "sm:border-l sm:border-border sm:pl-6",
                )}
              >
                <Check weight="bold" aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
