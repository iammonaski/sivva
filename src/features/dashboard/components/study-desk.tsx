import Link from "next/link";
import type { inferRouterOutputs } from "@trpc/server";
import {
  ArrowRight,
  BookOpen,
  BookmarkSimple,
  ChatCircleText,
  CheckCircle,
  Clock,
  FileText,
  FolderSimple,
  ListBullets,
  Video,
  WarningCircle,
} from "@phosphor-icons/react";
import { ButtonChevron } from "@/components/shared/button-chevron";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MaterialStatus } from "@/features/materials/components/material-status";
import type { AppRouter } from "@/server/trpc/routers/_app";
import { LectureNotebook } from "./lecture-notebook";

export type Desk = inferRouterOutputs<AppRouter>["dashboard"]["getStats"];
type Lecture = NonNullable<Desk["featured"]>;
const destinations: Record<string, string> = {
  topics: "Topic outline",
  guide: "Study guide",
  ask: "Ask your notes",
  resources: "Resources",
};
const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const date = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const studyTools = [
  {
    tab: "topics",
    label: "Topic outline",
    description: "Find the main ideas in these notes.",
    icon: ListBullets,
  },
  {
    tab: "guide",
    label: "Study guide",
    description: "Review the key points and terms.",
    icon: BookOpen,
  },
  {
    tab: "ask",
    label: "Ask your notes",
    description: "Ask a question and check the cited source.",
    icon: ChatCircleText,
  },
  {
    tab: "resources",
    label: "Related resources",
    description: "Find videos and papers for a topic.",
    icon: Video,
  },
];

function lectureHref(id: string) {
  return `/library/${encodeURIComponent(id)}`;
}

export function LibrarySnapshot({
  totalMaterials,
  recentMaterials,
}: Pick<Desk, "totalMaterials" | "recentMaterials">) {
  const ready = recentMaterials.filter(({ status }) => status === "ready").length;
  const failed = recentMaterials.filter(({ status }) => status === "error").length;
  const scope =
    recentMaterials.length === 1
      ? "Latest upload"
      : recentMaterials.length > 1
        ? `Last ${recentMaterials.length} uploads`
        : "No recent uploads";
  const totals = [
    { label: "Library notes", value: totalMaterials, scope: "All uploads", icon: FolderSimple },
    { label: "Ready to study", value: ready, scope, icon: CheckCircle },
    { label: "In progress", value: recentMaterials.length - ready - failed, scope, icon: Clock },
    { label: "Needs attention", value: failed, scope, icon: WarningCircle },
  ];

  return (
    <section aria-label="Library at a glance">
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-surface @min-[45rem]/desk:grid-cols-4">
        {totals.map(({ label, value, scope, icon: Icon }, index) => (
          <div
            key={label}
            className={cn(
              "group relative flex min-w-0 flex-col gap-1.5 overflow-hidden p-3.5 sm:p-4.5",
              index % 2 === 0 && "border-r border-border",
              index >= 2 && "border-t border-border @min-[45rem]/desk:border-t-0",
              index === 1 && "@min-[45rem]/desk:border-r @min-[45rem]/desk:border-border",
            )}
          >
            <Icon
              aria-hidden="true"
              weight="fill"
              className="pointer-events-none absolute -right-3 -bottom-4 size-20 rotate-12 text-muted-foreground/15 transition-transform duration-300 ease-out group-hover:rotate-0 sm:-right-4 sm:-bottom-5 sm:size-24 dark:text-muted-foreground/10 forced-colors:hidden"
            />
            <dt className="relative text-xs leading-5 font-medium text-muted-foreground sm:text-sm">
              {label}
            </dt>
            <dd className="relative text-2xl leading-7 font-medium tracking-tight tabular-nums sm:text-[28px] sm:leading-8">
              {value.toLocaleString()}
            </dd>
            <dd className="relative text-xs leading-4 text-muted-foreground">{scope}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function FeaturedLecture({ lecture }: { lecture: Lecture }) {
  const ready = lecture.status === "ready";
  const failed = lecture.status === "error";
  const opened = ready && lecture.lastOpenedAt !== null;
  const href = lectureHref(lecture.id);
  const destination = lecture.resumeTopic ?? destinations[lecture.lastStudyTab ?? ""] ?? "Overview";
  const resume = new URLSearchParams();
  if (ready && opened && lecture.lastStudyTab && lecture.lastStudyTab !== "overview") {
    resume.set("tab", lecture.lastStudyTab);
    if (lecture.lastStudyTab === "topics" && lecture.lastTopicId)
      resume.set("topic", lecture.lastTopicId);
  }
  const action = ready
    ? opened
      ? "Continue studying"
      : "Start studying"
    : failed
      ? "Review issue"
      : "Check progress";

  return (
    <section
      aria-labelledby="desk-lecture"
      className="@container/lecture flex min-w-0 flex-col rounded-xl border border-border bg-surface p-3 sm:p-4"
    >
      <div className="mb-3 flex min-h-8 items-center justify-between gap-2 px-1">
        <h2 id="desk-lecture" className="text-base font-medium">
          {opened ? "Pick up where you left off" : "Up next"}
        </h2>
        {ready && opened ? (
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
            <BookmarkSimple className="size-3.5" aria-hidden="true" />{" "}
            <span className="hidden @min-[18rem]/lecture:inline">Last studied</span>
          </span>
        ) : (
          <MaterialStatus status={lecture.status} />
        )}
      </div>
      <div className="relative isolate flex min-h-46 flex-1 items-center overflow-hidden rounded-lg bg-muted/60 px-4 py-5 sm:px-5">
        {ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden w-[36%] place-items-center border-l border-border/70 bg-accent/70 @min-[23rem]/lecture:grid"
          >
            <div className="w-full max-w-48">
              <LectureNotebook />
            </div>
          </div>
        )}
        <div className={ready ? "min-w-0 @min-[23rem]/lecture:max-w-[63%]" : "min-w-0"}>
          <p className="flex items-center gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
            <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />{" "}
            {lecture.fileType.toUpperCase()} lecture notes
          </p>
          <h3
            title={lecture.title}
            className="mt-2 line-clamp-2 text-xl leading-7 font-medium tracking-tight wrap-anywhere sm:text-2xl sm:leading-8"
          >
            {lecture.title}
          </h3>
          <p className="mt-1 line-clamp-2 max-w-xs text-sm leading-5 wrap-anywhere text-muted-foreground">
            {ready ? (
              opened ? (
                <>
                  Resume at{" "}
                  <span title={destination} className="font-medium text-foreground">
                    {destination}
                  </span>
                  .
                </>
              ) : (
                "Open these notes to start studying."
              )
            ) : failed ? (
              "These notes couldn’t be prepared. Open the document for details."
            ) : (
              "Your notes are being prepared. Open the document to check progress."
            )}
          </p>
          <Button asChild variant={ready ? "default" : "outline"} className="mt-4">
            <Link href={resume.size ? `${href}?${resume}` : href}>
              {action}
              <ButtonChevron />
            </Link>
          </Button>
        </div>
      </div>
      {ready && lecture.outline.length > 0 && (
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-1">
          <span className="text-xs text-muted-foreground">In these notes:</span>
          {lecture.outline.map((topic) => (
            <Button
              key={topic.id}
              asChild
              variant="outline"
              size="sm"
              className="max-w-full min-w-0 shrink justify-start md:h-7 [@media(pointer:coarse)]:min-h-11"
            >
              <Link
                href={`${href}?tab=topics&topic=${encodeURIComponent(topic.id)}`}
                title={topic.title}
              >
                <span className="truncate">{topic.title}</span>
              </Link>
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

export function LectureTools({ lecture }: { lecture: Lecture }) {
  const href = lectureHref(lecture.id);

  return (
    <section
      aria-labelledby="desk-tools"
      className="rounded-xl border border-border bg-surface p-3 sm:p-4"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1">
        <h2 id="desk-tools" className="text-base font-medium">
          Study tools
        </h2>
        <p title={lecture.title} className="min-w-0 truncate text-xs text-muted-foreground">
          For {lecture.title}
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 sm:gap-3 @min-[45rem]/desk:grid-cols-4">
        {studyTools.map(({ tab, label, description, icon: Icon }) => (
          <li key={tab} className="min-w-0">
            <Link
              href={`${href}?tab=${tab}`}
              className="group flex h-full min-h-11 flex-col gap-3 rounded-lg border border-border bg-background p-3 outline-none hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring sm:p-4"
            >
              <span
                aria-hidden="true"
                className="relative isolate grid h-14 w-16 place-items-center rounded-md border border-border bg-surface text-primary group-hover:bg-accent before:absolute before:inset-x-2 before:-top-1 before:-z-10 before:h-2 before:rounded-t-sm before:bg-border"
              >
                <Icon className="size-6" />
              </span>
              <span className="flex flex-1 flex-col gap-1">
                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                  {label}
                  <ArrowRight className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                </span>
                <span className="text-xs leading-5 text-muted-foreground">{description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function UploadDate({ value }: { value: Date }) {
  const added = new Date(value);
  return (
    <time
      dateTime={added.toISOString()}
      aria-label={`Added ${date.format(added)}`}
      title={date.format(added)}
    >
      {shortDate.format(added)}
    </time>
  );
}

export function LectureList({ items }: { items: Desk["recentMaterials"] }) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-y-1 text-left">
      <thead className="text-xs text-muted-foreground">
        <tr>
          <th scope="col" className="px-2 py-1 font-normal">
            Lecture
          </th>
          <th
            scope="col"
            className="hidden w-18 px-2 py-1 font-normal @min-[21rem]/notes:table-cell"
          >
            Added
          </th>
          <th scope="col" className="w-26 px-2 py-1 font-normal">
            Status
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((lecture) => (
          <tr key={lecture.id} className="bg-muted/60 text-sm hover:bg-muted">
            <td className="rounded-l-sm">
              <Link
                href={lectureHref(lecture.id)}
                className="group flex min-h-11 min-w-0 items-center gap-2 rounded-sm px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <FileText
                  aria-hidden="true"
                  className="hidden size-4 shrink-0 text-primary min-[360px]:block"
                />
                <span className="min-w-0">
                  <span
                    title={lecture.title}
                    className="block truncate font-medium underline-offset-4 group-hover:underline group-focus-visible:underline"
                  >
                    {lecture.title}
                  </span>
                  <span className="flex flex-wrap gap-x-1.5 text-xs text-muted-foreground">
                    {lecture.fileType.toUpperCase()}{" "}
                    <span className="@min-[21rem]/notes:hidden">
                      <UploadDate value={lecture.createdAt} />
                    </span>
                  </span>
                </span>
              </Link>
            </td>
            <td className="hidden px-2 text-xs whitespace-nowrap text-muted-foreground @min-[21rem]/notes:table-cell">
              <UploadDate value={lecture.createdAt} />
            </td>
            <td className="rounded-r-sm px-2">
              <MaterialStatus status={lecture.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function FirstLectureGuide() {
  return (
    <section
      aria-labelledby="desk-guide"
      className="rounded-xl border border-border bg-surface p-4 sm:p-5"
    >
      <h2 id="desk-guide" className="text-base font-medium">
        After you upload
      </h2>
      <ol className="mt-2 divide-y divide-border">
        {[
          {
            icon: BookOpen,
            title: "Read the overview",
            description: "Get the main ideas from the lecture.",
          },
          {
            icon: ListBullets,
            title: "Explore a topic",
            description: "Follow an idea into the outline and related resources.",
          },
          {
            icon: ChatCircleText,
            title: "Ask your notes",
            description: "Ask a follow-up and check the cited page or section.",
          },
        ].map(({ icon: Icon, title, description }) => (
          <li key={title} className="flex items-start gap-3 py-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-sm bg-accent text-accent-foreground">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-medium">{title}</h3>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
