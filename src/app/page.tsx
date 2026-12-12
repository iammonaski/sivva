import Image from "next/image";
import Link from "next/link";
import {
  ArrowClockwise,
  BookOpenText,
  Cards,
  CaretLeft,
  CaretRight,
  ChatCircleDots,
  Check,
  FileText,
  GithubLogo,
  Info,
  ListChecks,
  LockSimple,
  Plus,
  ShareNetwork,
  Sparkle,
  Star,
} from "@phosphor-icons/react/dist/ssr";
import { SiteHeader } from "@/components/layout/site-header";
import { ButtonChevron } from "@/components/shared/button-chevron";
import { DarkCarbonSpotlightBackground } from "@/components/shared/dark-carbon-spotlight-background";
import { RotatingText } from "@/components/shared/rotating-text";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const HIGHLIGHTS = ["Grounded in your notes", "Page-level citations", "Quizzes & flashcards"];

// Cached so the copyright year is captured at build/revalidation time instead of
// reading the clock during prerender (Cache Components rejects that).
async function CopyrightYear() {
  "use cache";

  return String(new Date().getFullYear());
}

export default function Home() {
  return (
    <div className="flex min-h-[100svh] flex-col bg-[linear-gradient(to_bottom,var(--page-top)_0,var(--page-top)_20rem,var(--page-surface)_44rem,var(--page-surface)_100%)]">
      <SiteHeader />

      <main className="relative isolate flex-1 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(110%_65%_at_50%_-12%,var(--secondary)_0%,var(--accent)_32%,transparent_68%)] opacity-40 dark:opacity-0"
        />
        <DarkCarbonSpotlightBackground
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 hidden h-[72rem] dark:block"
          style={{
            maskImage: "linear-gradient(to bottom, black 70%, transparent)",
            WebkitMaskImage: "linear-gradient(to bottom, black 70%, transparent)",
          }}
        />

        <div className="mx-auto w-full max-w-6xl px-5 pt-28 sm:px-8 sm:pt-32 lg:pt-36">
          <section className="mx-auto max-w-3xl text-center">
            <div className="motion-safe:animate-[fade-rise_0.5s_ease-out_both]">
              <span className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface/70 px-3.5 py-1.5 text-xs font-medium text-primary backdrop-blur-sm dark:bg-surface/50">
                <Sparkle weight="fill" aria-hidden="true" className="h-3.5 w-3.5" />
                Your AI study companion
              </span>
            </div>

            <h1 className="mt-6 text-[2.25rem] leading-[1.1] font-semibold tracking-[-0.045em] text-balance text-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.06s_both] sm:text-6xl sm:leading-[1.04] lg:text-[4.25rem]">
              Understand more.
              <br />
              Study <RotatingText texts={["smarter", "faster", "with clarity"]} />
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-pretty text-muted-foreground motion-safe:animate-[fade-rise_0.6s_ease-out_0.12s_both] sm:text-base">
              Upload a lecture PDF or DOCX. Sivva’s AI builds a study guide, answers your questions
              with page citations, and turns the same notes into quizzes and flashcards.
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
              <Link
                href="https://github.com/iammonaski/sivva"
                target="_blank"
                rel="noreferrer"
                aria-label="Star Sivva on GitHub (opens in a new tab)"
                className={buttonVariants({
                  variant: "outline",
                  size: "lg",
                  className: "h-11 w-max rounded-full! px-5 text-sm sm:w-auto",
                })}
              >
                <GithubLogo weight="fill" aria-hidden="true" className="size-4" />
                Star on GitHub
                <Star weight="fill" aria-hidden="true" className="size-3.5 text-primary" />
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

        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">
                Your AI study flow
              </p>
              <h2 className="mt-3 text-2xl leading-tight font-medium tracking-[-0.03em] text-balance text-foreground sm:text-3xl">
                One lecture. A full study session.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                Sivva reads your notes, organises the ideas, and helps you practise them — with
                every answer tied back to the page it came from.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-12">
              <article className="flex flex-col rounded-xl border border-border/70 bg-surface p-6 sm:col-span-2 sm:p-8 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <BookOpenText aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">01</span>
                </div>
                <h3 className="mt-5 max-w-md text-lg font-medium tracking-[-0.02em] text-foreground">
                  An AI study guide for every lecture
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  An overview, a topic outline, key concepts, and a glossary — all generated from
                  your material.
                </p>
              </article>

              <article className="flex flex-col rounded-xl border border-border/70 bg-surface p-6 sm:p-7 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <ChatCircleDots aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">02</span>
                </div>
                <h3 className="mt-5 text-lg font-medium tracking-[-0.02em] text-foreground">
                  A tutor that cites your pages
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Ask anything about the lecture. Answers come from your notes, with the page and
                  section attached.
                </p>
              </article>

              <article className="flex flex-col rounded-xl border border-border/70 bg-surface p-6 sm:p-7 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <ListChecks aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">03</span>
                </div>
                <h3 className="mt-5 text-lg font-medium tracking-[-0.02em] text-foreground">
                  Quizzes generated from your notes
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Up to 40 questions with explanations, each checked against a quote from your
                  source.
                </p>
              </article>

              <article className="flex flex-col rounded-xl border border-border/70 bg-surface p-6 sm:col-span-2 sm:p-8 lg:col-span-7">
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <Cards aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <span className="text-xs text-muted-foreground/70 tabular-nums">04</span>
                </div>
                <h3 className="mt-5 max-w-md text-lg font-medium tracking-[-0.02em] text-foreground">
                  Flashcards you can edit and revisit
                </h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Turn key concepts into a deck, add your own cards, and review the ones that need
                  another pass.
                </p>
              </article>
            </div>
            <p className="mt-6 text-center text-sm leading-relaxed text-muted-foreground">
              You can also explore related videos and open-access papers for each topic.
            </p>
          </div>
        </section>

        <section className="pb-16 sm:pb-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-14">
              <div>
                <p className="text-xs font-medium tracking-[0.14em] text-primary uppercase">
                  Grounded AI
                </p>
                <h2 className="mt-3 text-2xl leading-tight font-medium tracking-[-0.03em] text-balance text-foreground sm:text-3xl">
                  AI that shows its work.
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                  No open-web guesses. Sivva works from the lecture you uploaded and is clear about
                  what your notes do and don’t cover.
                </p>

                <div className="mt-8 space-y-3">
                  <div className="flex gap-3.5 rounded-lg border border-border/70 bg-surface/50 p-4">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                      <LockSimple aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">Only your material</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        Answers come from passages retrieved from your document, not outside
                        knowledge.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3.5 rounded-lg border border-primary/25 bg-surface p-4">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                      <FileText aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">Cited to the source</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        Inline markers resolve to the page and section behind each answer.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3.5 rounded-lg border border-border/70 bg-surface/50 p-4">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
                      <Info aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground">Honest when unsure</p>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                        When your notes don’t support a question, Sivva says so instead of guessing.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-border/70 bg-surface p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium tracking-[0.12em] text-primary uppercase">
                    Source-grounded
                  </p>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-2 py-1 text-[10px] text-muted-foreground">
                    <span className="h-1.5 w-1.5 rounded-full bg-success" />
                    Notes only
                  </span>
                </div>

                <div className="mt-5 space-y-2.5 text-xs">
                  <p className="ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm bg-accent px-3 py-2 text-accent-foreground">
                    What does ATP do?
                  </p>
                  <p className="w-fit max-w-[92%] rounded-lg rounded-bl-sm border border-border/60 bg-background/70 px-3 py-2 leading-relaxed text-muted-foreground">
                    It carries the energy cells use for essential processes.{" "}
                    <span className="font-medium text-primary">[S1]</span>
                  </p>
                </div>

                <div className="mt-4 rounded-lg border border-border/70 bg-background/70 p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.1em] text-primary uppercase">
                    <FileText aria-hidden="true" className="h-3 w-3" />
                    Source S1
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                    “ATP carries energy for essential cellular processes.”
                  </p>
                  <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span>Cell Biology — Lecture 04</span>
                    <span className="ml-auto shrink-0 rounded-sm border border-border bg-surface px-1.5 py-0.5">
                      Page 12
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex items-start gap-2.5 border-t border-border/70 pt-4">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm bg-muted text-muted-foreground">
                    <Info aria-hidden="true" className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-foreground">
                      Not covered in your notes
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      “Your material doesn’t provide enough information to answer that.”
                    </p>
                  </div>
                  <span className="ml-auto shrink-0 rounded-full border border-border/70 px-2 py-0.5 text-[10px] text-muted-foreground">
                    Unsupported
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="overflow-hidden rounded-xl bg-panel p-6 text-panel-foreground sm:p-10 lg:p-14">
              <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-8">
                <div>
                  <h2 className="max-w-lg text-[2rem] leading-[1.06] font-medium tracking-[-0.04em] text-balance sm:text-4xl lg:text-[2.75rem]">
                    Make your next study session count.
                  </h2>
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-panel-foreground/80 sm:text-base dark:text-panel-foreground">
                    Upload one lecture. Get a study guide, answers with citations, and practice
                    built from the same notes.
                  </p>
                  <Link
                    href="/register"
                    className={cn(
                      buttonVariants({ variant: "ghost", size: "lg" }),
                      "mt-6 h-11 w-max bg-panel-button px-5 text-sm text-panel-button-foreground hover:bg-panel-button/85 hover:text-panel-button-foreground sm:mt-8",
                    )}
                  >
                    Get started
                    <ButtonChevron />
                  </Link>
                </div>

                <div className="overflow-hidden rounded-lg border border-border/70 bg-surface dark:border-panel-foreground/15">
                  <div className="flex h-9 items-center justify-between gap-3 border-b border-border/70 bg-muted/60 px-3">
                    <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                      <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
                    </div>
                    <span className="truncate text-[10px] text-muted-foreground">
                      Sivva for desktop
                    </span>
                  </div>
                  <Image
                    src="/images/dashboard-preview-light.png"
                    alt="Sivva dashboard with notes, study progress, and study tools"
                    width={1920}
                    height={1080}
                    sizes="(max-width: 640px) calc(100vw - 5.5rem), (max-width: 1024px) calc(100vw - 9rem), 600px"
                    className="block h-auto w-full dark:hidden"
                  />
                  <Image
                    src="/images/dashboard-preview-dark.png"
                    alt="Sivva dashboard in dark mode, with notes, study progress, and study tools"
                    width={1920}
                    height={1080}
                    sizes="(max-width: 640px) calc(100vw - 5.5rem), (max-width: 1024px) calc(100vw - 9rem), 600px"
                    className="hidden h-auto w-full dark:block"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70">
        <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="flex flex-col gap-12 lg:flex-row lg:items-start lg:justify-between lg:gap-20">
            <div className="max-w-sm">
              <Link
                href="/"
                aria-label="Sivva home"
                className="inline-flex items-center gap-2 text-foreground"
              >
                <Image src="/sivva-mark-green.png" alt="" width={24} height={24} />
                <span className="text-lg font-semibold tracking-tight">Sivva</span>
              </Link>
              <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                An AI study companion for turning lecture notes into study guides, cited answers,
                and practice.
              </p>
              <Link
                href="https://github.com/iammonaski/sivva"
                target="_blank"
                rel="noreferrer"
                aria-label="Star Sivva on GitHub (opens in a new tab)"
                className={cn(
                  buttonVariants({ variant: "outline", size: "default" }),
                  "mt-6 rounded-full! px-4",
                )}
              >
                <GithubLogo weight="fill" aria-hidden="true" className="size-4" />
                Star on GitHub
                <Star weight="fill" aria-hidden="true" className="size-3.5 text-primary" />
              </Link>
            </div>

            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 gap-x-10 gap-y-10 sm:grid-cols-3 sm:gap-x-16"
            >
              <div>
                <p className="text-xs font-medium tracking-[0.12em] text-foreground uppercase">
                  Study
                </p>
                <ul className="mt-4 space-y-3 text-sm">
                  <li>
                    <Link
                      href="/dashboard"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Dashboard
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/library"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Library
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/practice"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Practice
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-xs font-medium tracking-[0.12em] text-foreground uppercase">
                  Account
                </p>
                <ul className="mt-4 space-y-3 text-sm">
                  <li>
                    <Link
                      href="/login"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Sign in
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/register"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Create account
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/settings"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Settings
                    </Link>
                  </li>
                </ul>
              </div>

              <div>
                <p className="text-xs font-medium tracking-[0.12em] text-foreground uppercase">
                  Project
                </p>
                <ul className="mt-4 space-y-3 text-sm">
                  <li>
                    <a
                      href="https://github.com/iammonaski/sivva"
                      target="_blank"
                      rel="noreferrer"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Source code
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://github.com/iammonaski/sivva/issues"
                      target="_blank"
                      rel="noreferrer"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Report an issue
                    </a>
                  </li>
                </ul>
              </div>
            </nav>
          </div>

          <div className="mt-12 flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              © <CopyrightYear /> Sivva
            </p>
            <p>Learn smarter. Study better.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
