import Image from "next/image";
import Link from "next/link";
import {
  ArrowClockwise,
  CaretLeft,
  CaretRight,
  Check,
  ChatCircleDots,
  FilePdf,
  FileText,
  FolderOpen,
  ListBullets,
  LockSimple,
  Plus,
  BookOpenText,
  Quotes,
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

const FEATURE_CARD =
  "relative overflow-hidden rounded-2xl border border-border/80 bg-surface/90 p-5 sm:p-6";
const FEATURE_ICON = "flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary";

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
              Study <RotatingText texts={["smarter", "faster", "with clarity"]} />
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
                  className: "h-11 w-max rounded-full! px-5 text-sm sm:w-auto",
                })}
              >
                Get started
                <ButtonChevron />
              </Link>
              {/*<Link
                href="/login"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "h-11 w-full px-5 text-sm sm:w-auto",
                })}
              >
                Sign in
              </Link>*/}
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

          <div className="relative left-1/2 z-10 mt-10 w-[calc(100vw-2rem)] max-w-5xl -translate-x-1/2 motion-safe:animate-[fade-rise_0.8s_ease-out_0.2s_both] sm:mt-14">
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
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-b from-transparent via-background/70 to-transparent"
            />
          </div>
        </div>

        <section className="relative z-0 bg-gradient-to-b from-transparent via-background/70 to-muted pt-16 pb-24 sm:pt-20 sm:pb-28">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">
                A calmer way to study
              </p>
              <h2 className="mt-3 text-2xl leading-tight font-medium tracking-[-0.03em] text-balance text-foreground sm:text-3xl">
                From lecture notes to real understanding.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                Keep your material at the centre. Sivva helps you make sense of it, one clear step
                at a time.
              </p>
            </div>

            <div className="mt-8 grid gap-3 sm:mt-10 sm:grid-cols-2 sm:gap-4 lg:[grid-auto-rows:minmax(14rem,auto)] lg:grid-cols-12">
              <article
                className={`${FEATURE_CARD} flex flex-col sm:col-span-2 lg:col-span-7 lg:row-span-2`}
              >
                <div className="flex items-center justify-between">
                  <span className={FEATURE_ICON}>
                    <BookOpenText aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">01</span>
                </div>
                <h3 className="mt-5 text-lg font-medium text-foreground">
                  Get a clear guide to the whole lecture
                </h3>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
                  See the main ideas, key concepts, and useful explanations together, ready for your
                  next study session.
                </p>

                <div className="mt-auto pt-7">
                  <div className="rounded-xl border border-border/70 bg-background/80 p-4 sm:p-5">
                    <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.12em] text-primary uppercase">
                      <Sparkle weight="fill" aria-hidden="true" className="h-3.5 w-3.5" />
                      Lecture overview
                    </div>
                    <p className="mt-3 text-sm font-medium text-foreground sm:text-base">
                      The cell: life’s smallest building block
                    </p>
                    <p className="mt-2 max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
                      Cells are the basic units of life. Explore how their structures work together
                      to produce energy and support essential processes.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-full border border-border/80 bg-surface px-2.5 py-1 text-[11px] text-muted-foreground">
                        Cell structure
                      </span>
                      <span className="rounded-full border border-border/80 bg-surface px-2.5 py-1 text-[11px] text-muted-foreground">
                        Cellular energy
                      </span>
                      <span className="rounded-full border border-border/80 bg-surface px-2.5 py-1 text-[11px] text-muted-foreground">
                        Cell division
                      </span>
                    </div>
                  </div>
                </div>
              </article>

              <article className={`${FEATURE_CARD} sm:col-span-1 lg:col-span-5`}>
                <div className="flex items-center justify-between">
                  <span className={FEATURE_ICON}>
                    <ListBullets aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">02</span>
                </div>
                <h3 className="mt-5 text-base font-medium text-foreground">
                  Follow the topic trail
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Move through a lecture one connected idea at a time.
                </p>
                <div className="mt-4 space-y-2 rounded-xl bg-muted/70 p-3">
                  <div className="flex items-center gap-2 text-xs text-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Cell structure
                    <span className="ml-auto text-muted-foreground">p. 04</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="ml-1 h-4 border-l border-border" /> Cellular energy
                    <span className="ml-auto">p. 12</span>
                  </div>
                </div>
              </article>

              <article className={`${FEATURE_CARD} sm:col-span-1 lg:col-span-5`}>
                <div className="flex items-center justify-between">
                  <span className={FEATURE_ICON}>
                    <ChatCircleDots aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">03</span>
                </div>
                <h3 className="mt-5 text-base font-medium text-foreground">Ask your notes</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Ask a follow-up and get an answer grounded in the document.
                </p>
                <div className="mt-4 space-y-2 text-[11px] leading-relaxed">
                  <p className="ml-auto w-fit max-w-[90%] rounded-xl rounded-br-sm bg-accent px-3 py-2 text-accent-foreground">
                    What does ATP do?
                  </p>
                  <p className="w-fit max-w-[95%] rounded-xl rounded-bl-sm bg-muted/70 px-3 py-2 text-muted-foreground">
                    It carries energy cells use for essential processes.
                  </p>
                </div>
              </article>

              <article className={`${FEATURE_CARD} sm:col-span-1 lg:col-span-6`}>
                <div className="flex items-center justify-between">
                  <span className={FEATURE_ICON}>
                    <Quotes aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">04</span>
                </div>
                <h3 className="mt-5 text-base font-medium text-foreground">
                  Trace answers to their source
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Page references make it easy to check the original material.
                </p>
                <div className="mt-4 flex items-center gap-3 rounded-xl border border-border/70 bg-background/80 p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                    <FileText aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">Cellular energy</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Cell Biology — Lecture 04
                    </p>
                  </div>
                  <span className="ml-auto shrink-0 rounded-md border border-border bg-surface px-2 py-1 text-[10px] text-muted-foreground">
                    Page 12
                  </span>
                </div>
              </article>

              <article className={`${FEATURE_CARD} sm:col-span-1 lg:col-span-6`}>
                <div className="flex items-center justify-between">
                  <span className={FEATURE_ICON}>
                    <FolderOpen aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">05</span>
                </div>
                <h3 className="mt-5 text-base font-medium text-foreground">
                  Keep course material together
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Bring your lecture files into one calm, searchable study space.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background/80 px-2.5 py-2 text-[11px] text-muted-foreground">
                    <FilePdf aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                    Lecture notes.pdf
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-background/80 px-2.5 py-2 text-[11px] text-muted-foreground">
                    <FileText aria-hidden="true" className="h-3.5 w-3.5 text-primary" />
                    Reading list.docx
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
