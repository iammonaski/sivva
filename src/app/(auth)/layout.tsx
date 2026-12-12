import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BookOpenText, Sparkle, Target } from "@phosphor-icons/react/dist/ssr";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Logo } from "@/components/shared/logo";

export const metadata: Metadata = {
  title: "Authentication — Sivva",
  description: "Sign in or create an account for Sivva AI Study Companion",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(480px,0.88fr)]">
      <aside className="relative hidden min-h-svh overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div
          aria-hidden="true"
          className="absolute -top-36 -right-36 size-[30rem] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-16 size-[20rem] rounded-full border border-white/10"
        />
        <Link
          href="/"
          aria-label="Sivva home"
          className="relative w-fit rounded-md focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
        >
          <Logo className="[&_span:last-child]:text-white [&_svg]:text-white" />
        </Link>

        <div className="relative max-w-xl py-12">
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90">
            <Sparkle size={15} weight="fill" aria-hidden="true" />
            Your personal study partner
          </div>
          <h2 className="max-w-lg text-4xl leading-[1.15] font-medium tracking-tight xl:text-5xl">
            Make space for <span className="text-[#c8e6a0]">understanding.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-white/75">
            Bring your course materials together, find the ideas that matter, and study with more
            confidence.
          </p>

          <div className="mt-12 grid max-w-lg grid-cols-3 gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
              <BookOpenText size={20} className="mb-5 text-[#c8e6a0]" aria-hidden="true" />
              <p className="text-sm font-medium">Your materials</p>
              <p className="mt-1 text-xs text-white/65">All in one place</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
              <Sparkle size={20} className="mb-5 text-[#c8e6a0]" aria-hidden="true" />
              <p className="text-sm font-medium">Clear insights</p>
              <p className="mt-1 text-xs text-white/65">Made for learning</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4">
              <Target size={20} className="mb-5 text-[#c8e6a0]" aria-hidden="true" />
              <p className="text-sm font-medium">Focused study</p>
              <p className="mt-1 text-xs text-white/65">At your own pace</p>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-white/55">Learn smarter. Study better.</p>
      </aside>

      <section className="flex min-h-svh flex-col px-5 py-4 sm:px-8 lg:px-12">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:invisible"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to home
          </Link>
          <div className="lg:ml-auto">
            <ThemeToggle />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[440px]">
            <div className="mb-8 flex items-center justify-center lg:hidden">
              <Link href="/" aria-label="Sivva home">
                <Logo />
              </Link>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-[0_18px_60px_-40px_rgba(15,81,50,0.32)] sm:p-9">
              {children}
            </div>
            <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">
              Sivva · Learn smarter. Study better.
            </p>
          </div>
        </main>
      </section>
    </div>
  );
}
