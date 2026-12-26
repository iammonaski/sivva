"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowSquareOut,
  BookOpen,
  CaretDoubleRight,
  Check,
  CheckCircle,
  Copy,
  FileText,
  Lightbulb,
  ListBullets,
  PlusCircle,
  ShieldCheck,
  X,
} from "@phosphor-icons/react";
import { Popover } from "radix-ui";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/trpc/routers/_app";
import { trpc } from "@/lib/trpc/client";
import { LatticeLoader } from "@/components/shared/lattice-loader";
import { LogoMark } from "@/components/shared/logo";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyText } from "@/components/shared/study-text";
import type { SourceReference } from "@/features/materials/client/study-location";
import {
  DEFAULT_IMAGE_QUESTION,
  tutorRequestSchema,
  type AttachmentMetadata,
  type TutorRequest,
} from "../schemas/tutor";
import { readTutorStream, TutorStreamError } from "../client/read-tutor-stream";
import { TutorComposer, type SentAttachment } from "./tutor-composer";
import { tutorStarterPrompts } from "../schemas/tutor-starters";
import { TutorHistory } from "./tutor-history";

type Conversation = inferRouterOutputs<AppRouter>["tutor"]["getConversation"];
type Citation = NonNullable<Conversation["messages"][number]["citations"]>[number];
type TurnRequest = TutorRequest & { turnId: string };
type PendingAttachment = { meta: AttachmentMetadata; previewUrl: string };

type FailedTurn = {
  input: TurnRequest;
  question: string;
  attachments: PendingAttachment[];
  message: string;
  uncertain: boolean;
};

function describeFailure(cause: unknown, stopped: boolean) {
  if (stopped) return { message: "Answer stopped.", uncertain: true };
  if (cause instanceof TutorStreamError) {
    return {
      message: cause.message,
      uncertain: cause.code === "PERSISTENCE_ERROR" || (!cause.code && (cause.status ?? 0) >= 500),
    };
  }
  return {
    message: "The connection was interrupted before the answer was confirmed.",
    uncertain: true,
  };
}

const newChatOptions = [
  { label: "Summarize these notes", prompt: tutorStarterPrompts.summarize, icon: ListBullets },
  { label: "Explain a difficult concept", prompt: tutorStarterPrompts.explain, icon: Lightbulb },
  { label: "Quiz me on key ideas", prompt: tutorStarterPrompts.quiz, icon: CheckCircle },
  { label: "List key terms & definitions", prompt: tutorStarterPrompts.terms, icon: BookOpen },
];
const iconControl = "text-muted-foreground hover:text-foreground";
const replyText =
  "[&>div]:text-sm [&>div]:leading-6 [&>div]:wrap-anywhere sm:[&>div]:text-[0.9375rem]";

function CopyMessage({ text, label }: { text: string; label: string }) {
  const [status, setStatus] = useState<"copied" | "error" | null>(null);
  useEffect(() => {
    if (!status) return;
    const timeout = window.setTimeout(() => setStatus(null), 2000);
    return () => window.clearTimeout(timeout);
  }, [status]);

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        title={label}
        aria-label={label}
        className="grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setStatus("copied");
          } catch {
            setStatus("error");
          }
        }}
      >
        {status === "copied" ? (
          <Check className="size-3.5" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
      </button>
      {status && (
        <span role="status" className="text-xs text-muted-foreground">
          {status === "copied" ? "Copied" : "Couldn’t copy"}
        </span>
      )}
    </div>
  );
}

function QuestionBubble({
  materialId,
  text,
  createdAt,
  attachments = [],
}: {
  materialId: string;
  text: string;
  createdAt?: string;
  attachments?: { meta: AttachmentMetadata; previewUrl?: string }[];
}) {
  return (
    <article aria-label="Your question" className="flex flex-col items-end">
      {attachments.length > 0 && (
        <div className="mb-1.5 flex max-w-[84%] flex-wrap justify-end gap-1.5">
          {attachments.map(({ meta, previewUrl }) => (
            /* eslint-disable-next-line @next/next/no-img-element -- private authenticated image route */
            <img
              key={meta.id}
              src={
                previewUrl ??
                `/api/materials/${encodeURIComponent(materialId)}/tutor/attachments/${encodeURIComponent(meta.id)}`
              }
              alt={meta.fileName}
              width={96}
              height={96}
              className="size-20 rounded-lg border border-border object-cover"
            />
          ))}
        </div>
      )}
      <p className="max-w-[84%] rounded-xl bg-muted px-3.5 py-2.5 text-sm leading-6 wrap-anywhere whitespace-pre-wrap sm:px-4 sm:py-3 sm:text-[0.9375rem]">
        {text}
      </p>
      {createdAt && (
        <div className="mt-1 flex max-w-full flex-wrap items-center justify-end gap-x-1.5 text-xs text-muted-foreground">
          <time dateTime={createdAt}>
            {new Date(createdAt).toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </time>
          <CopyMessage text={text} label="Copy question" />
        </div>
      )}
    </article>
  );
}

export function TutorChat({
  materialId,
  linkedChatId: conversationId,
  onChatChange,
  open,
  suggestion,
  onSource,
  titleId,
  docked,
  onClose,
}: {
  materialId: string;
  linkedChatId: string | null;
  onChatChange: (id: string | null, replace?: boolean) => void;
  open: boolean;
  suggestion: { text: string } | null;
  onSource: (reference: SourceReference) => void;
  titleId: string;
  docked: boolean;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const [pendingTurn, setPending] = useState<{
    input: TurnRequest;
    question: string;
    attachments: PendingAttachment[];
    text: string;
  } | null>(null);
  const pending =
    pendingTurn?.input.conversationId === (conversationId ?? undefined) ? pendingTurn : null;
  const [failedTurn, setFailed] = useState<FailedTurn | null>(null);
  const [snapshot, setSnapshot] = useState<Conversation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const [activeCitation, setActiveCitation] = useState<Citation | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [resetKey, setResetKey] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const messageList = useRef<HTMLDivElement>(null);
  const followMessages = useRef(true);
  const previousChat = useRef(conversationId);
  const keepDraftFor = useRef<string | null>(null);
  const list = trpc.tutor.listConversations.useQuery({ materialId }, { enabled: open });
  const history = trpc.tutor.getConversation.useQuery(
    { materialId, conversationId: conversationId ?? "" },
    { enabled: conversationId !== null },
  );
  const saved =
    snapshot?.id === conversationId &&
    (!history.data || snapshot.messages.length > history.data.messages.length)
      ? snapshot
      : history.data;
  const messages = conversationId ? (saved?.messages ?? []) : [];
  const failed =
    failedTurn &&
    failedTurn.input.conversationId === (conversationId ?? undefined) &&
    !messages.some((message) => message.id === failedTurn.input.turnId)
      ? failedTurn
      : null;
  const historyPending = conversationId !== null && history.isLoading && !saved;
  const full = messages.length >= 100;
  const sendDisabled = !!pendingTurn || !!failed || (conversationId !== null && !saved) || full;
  const chatTitle = saved ? saved.title?.trim() || "Untitled chat" : "New chat";

  useEffect(
    () => () => {
      controller.current?.abort();
    },
    [],
  );
  useEffect(() => {
    if (previousChat.current === conversationId) return;
    previousChat.current = conversationId;
    followMessages.current = true;
    setError(null);
    setActiveCitation(null);
    if (keepDraftFor.current !== conversationId || conversationId === null) {
      setResetKey((key) => key + 1);
    }
    keepDraftFor.current = null;
  }, [conversationId]);
  useEffect(() => {
    const container = messageList.current;
    if (open && container && followMessages.current) container.scrollTop = container.scrollHeight;
  }, [open, pending, failed, messages.length, historyPending, conversationId]);

  async function reloadHistory() {
    if (!conversationId || reloading) return;
    setReloading(true);
    try {
      await history.refetch();
    } finally {
      setReloading(false);
    }
  }

  function selectConversation(id: string | null) {
    if (controller.current) return;
    followMessages.current = true;
    onChatChange(id);
    setError(null);
    setActiveCitation(null);
    if (id === null) {
      setFailed((current) => (current?.input.conversationId ? current : null));
      if (conversationId === null) setResetKey((key) => key + 1);
    }
  }

  function submitQuestion(rawQuestion: string, sent: SentAttachment[] = []) {
    if (controller.current || sendDisabled) return false;
    const attachments: PendingAttachment[] = sent.map(({ meta, previewUrl }) => ({
      meta,
      previewUrl,
    }));
    const question = rawQuestion.trim() || (attachments.length ? DEFAULT_IMAGE_QUESTION : "");
    const input = tutorRequestSchema.safeParse({
      question,
      ...(conversationId ? { conversationId } : {}),
      ...(attachments.length ? { attachmentIds: attachments.map(({ meta }) => meta.id) } : {}),
    });
    if (!input.success) {
      setError("Enter a question of 1–2,000 characters.");
      return false;
    }
    void streamQuestion({ ...input.data, turnId: crypto.randomUUID() }, { question, attachments });
    return true;
  }

  async function streamQuestion(
    input: TurnRequest,
    display: { question: string; attachments: PendingAttachment[] },
  ) {
    if (controller.current) return;
    const requestController = new AbortController();
    controller.current = requestController;
    followMessages.current = true;
    setError(null);
    setFailed(null);
    setActiveCitation(null);
    setPending({ input, question: display.question, attachments: display.attachments, text: "" });
    try {
      const response = await fetch(
        `/api/materials/${encodeURIComponent(materialId)}/tutor/stream`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
          signal: requestController.signal,
        },
      );
      const result = await readTutorStream({
        response,
        signal: requestController.signal,
        onDelta: (text) =>
          setPending((current) => (current ? { ...current, text: current.text + text } : null)),
      });
      const query = { materialId, conversationId: result.conversationId };
      const cached = utils.tutor.getConversation.getData(query);
      const current = cached && cached.messages.length >= messages.length ? cached : saved;
      const previous = current?.messages ?? [];
      const updated = previous.some((message) => message.id === input.turnId)
        ? previous
        : [
            ...previous,
            {
              id: input.turnId,
              role: "user" as const,
              content: input.question,
              ...(display.attachments.length
                ? { attachments: display.attachments.map(({ meta }) => meta) }
                : {}),
              createdAt: result.message.createdAt,
            },
            result.message,
          ];
      // Hold the acknowledged exchange even if the history refresh fails.
      setSnapshot({
        id: result.conversationId,
        title: current?.title ?? display.question.slice(0, 80),
        updatedAt: new Date(result.message.createdAt),
        messages: updated,
      });
      for (const attachment of display.attachments) {
        URL.revokeObjectURL(attachment.previewUrl);
      }
      if (!input.conversationId && !new URL(window.location.href).searchParams.has("chat")) {
        keepDraftFor.current = result.conversationId;
        onChatChange(result.conversationId, true);
      }
      void utils.tutor.listConversations.invalidate({ materialId });
      void utils.tutor.getConversation.invalidate(query);
    } catch (cause) {
      setFailed({
        input,
        question: display.question,
        attachments: display.attachments,
        ...describeFailure(cause, requestController.signal.aborted),
      });
    } finally {
      setPending(null);
      controller.current = null;
    }
  }

  return (
    <section aria-label="Document tutor" className="flex h-full min-h-0 flex-1 flex-col">
      <header className="flex min-h-14 shrink-0 items-center justify-between gap-1.5 border-b border-border/65 px-2.5 pt-[env(safe-area-inset-top)] sm:px-3 xl:pt-0">
        <TutorHistory
          materialId={materialId}
          activeId={conversationId}
          title={chatTitle}
          titleId={titleId}
          chats={list.data}
          loading={list.isLoading}
          failed={!!list.error}
          disabled={!!pendingTurn}
          onRetry={() => void list.refetch()}
          onSelect={(id) => {
            if (id !== conversationId) selectConversation(id);
          }}
        />
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={iconControl}
            title="New chat"
            aria-label="New chat"
            disabled={!!pendingTurn}
            onClick={() => {
              selectConversation(null);
              setFocusKey((k) => k + 1);
            }}
          >
            <PlusCircle className="size-[18px]" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className={iconControl}
            title={docked ? "Collapse tutor" : "Close tutor"}
            aria-label={docked ? "Collapse tutor" : "Close tutor"}
            onClick={onClose}
          >
            {docked ? (
              <CaretDoubleRight className="size-[18px]" aria-hidden="true" />
            ) : (
              <X className="size-[18px]" aria-hidden="true" />
            )}
          </Button>
        </div>
      </header>

      <div
        ref={messageList}
        className="flex min-h-0 flex-1 [scrollbar-gutter:stable] flex-col overflow-y-auto overscroll-contain"
        aria-label="Conversation messages"
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          if (clientHeight) followMessages.current = scrollHeight - scrollTop - clientHeight < 96;
        }}
      >
        <div className="mx-auto flex w-full max-w-prose shrink-0 grow flex-col space-y-6 px-4 pt-6 pb-4 sm:px-5">
          {historyPending ? (
            <div aria-busy="true" aria-label="Fetching conversation" className="space-y-4">
              <Skeleton className="ml-auto h-14 w-3/4 rounded-xl" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          ) : conversationId && !saved && (history.error || history.isPaused) ? (
            <QueryErrorState
              variant="inline"
              title="This conversation couldn’t load"
              error={history.error}
              refetch={history.refetch}
              fetchStatus={history.fetchStatus}
              retryLabel="Reload history"
              fallback={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => selectConversation(null)}
                >
                  Start a new chat
                </Button>
              }
            />
          ) : messages.length === 0 && !pending && !failed ? (
            <div className="mt-auto space-y-4 pt-6 pb-1">
              <div className="space-y-3">
                <span className="grid size-11 place-items-center rounded-full bg-accent text-primary">
                  <LogoMark className="size-6" />
                </span>
                <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                  How can I help you today?
                </h3>
              </div>
              <ul className="space-y-0.5" aria-label="Suggested ways to start">
                {newChatOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <li key={option.label}>
                      <button
                        type="button"
                        disabled={sendDisabled}
                        onClick={() => void submitQuestion(option.prompt)}
                        className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:bg-muted focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 md:min-h-9"
                      >
                        <Icon className="size-4 shrink-0" aria-hidden="true" />
                        <span>{option.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            messages.map((message) => {
              if (message.role === "user")
                return (
                  <QuestionBubble
                    key={message.id}
                    materialId={materialId}
                    text={message.content}
                    createdAt={message.createdAt}
                    attachments={message.attachments?.map((meta) => ({ meta }))}
                  />
                );
              const citationsById = new Map(message.citations?.map((c) => [c.sourceId, c]));
              const isSelected = (citation: Citation) =>
                activeCitation?.sourceId === citation.sourceId &&
                activeCitation?.text === citation.text;
              const toggleCitation = (citation: Citation) =>
                setActiveCitation((current) =>
                  current?.sourceId === citation.sourceId && current?.text === citation.text
                    ? null
                    : citation,
                );
              return (
                <article key={message.id} aria-label="Sivva’s answer" className="space-y-1.5">
                  <div className={replyText}>
                    <StudyText
                      text={message.content}
                      renderCitation={(sourceId) => {
                        const citation = citationsById.get(sourceId);
                        if (!citation) {
                          return (
                            <span className="mx-0.5 inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 align-baseline text-xs font-medium text-muted-foreground">
                              {sourceId.replace(/^S/i, "")}
                            </span>
                          );
                        }
                        const pillLabel = citation.pageNumber
                          ? `p. ${citation.pageNumber}`
                          : (citation.sectionHeading ?? sourceId.replace(/^S/i, ""));
                        const selected = isSelected(citation);
                        return (
                          <button
                            type="button"
                            aria-expanded={selected}
                            aria-label={`Preview source ${citation.pageNumber ? `page ${citation.pageNumber}` : sourceId}`}
                            onClick={() => toggleCitation(citation)}
                            className={`mx-0.5 inline-flex cursor-pointer items-center rounded-md px-1.5 py-0.5 align-baseline text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                              selected
                                ? "bg-accent text-accent-foreground"
                                : "bg-muted text-muted-foreground hover:bg-border/70 hover:text-foreground"
                            }`}
                          >
                            {pillLabel}
                          </button>
                        );
                      }}
                    />
                  </div>
                  {message.grounding === "unsupported" && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      Not supported by this document
                    </p>
                  )}
                  {message.grounding === "image-grounded" && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      Answered from your image
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <CopyMessage text={message.content} label="Copy answer" />
                    {!!message.citations?.length && (
                      <div
                        aria-label="Answer sources"
                        className="flex flex-wrap items-center gap-1"
                      >
                        {message.citations.map((citation) => {
                          const selected = isSelected(citation);
                          return (
                            <button
                              key={citation.sourceId}
                              type="button"
                              aria-expanded={selected}
                              onClick={() => toggleCitation(citation)}
                              className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                                selected
                                  ? "border-primary/40 bg-accent text-accent-foreground"
                                  : "border-border bg-surface text-muted-foreground hover:bg-muted hover:text-foreground"
                              }`}
                            >
                              <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {citation.pageNumber
                                  ? `Page ${citation.pageNumber}`
                                  : (citation.sectionHeading ?? "Source")}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
          {failed && (
            <>
              <QuestionBubble
                materialId={materialId}
                text={failed.question}
                attachments={failed.attachments.map(({ meta, previewUrl }) => ({
                  meta,
                  previewUrl,
                }))}
              />
              <div className="space-y-2 rounded-lg border border-border p-3 text-sm">
                <p role="status">{failed.message}</p>
                {failed.uncertain && (
                  <p className="text-muted-foreground">
                    Retry will recover the answer if it was already saved.
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void streamQuestion(failed.input, {
                        question: failed.question,
                        attachments: failed.attachments,
                      })
                    }
                  >
                    Retry answer
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setFailed(null)}>
                    Dismiss
                  </Button>
                </div>
              </div>
            </>
          )}
          {pending && (
            <>
              <QuestionBubble
                materialId={materialId}
                text={pending.question}
                attachments={pending.attachments.map(({ meta, previewUrl }) => ({
                  meta,
                  previewUrl,
                }))}
              />
              <article aria-label="Draft answer" className="space-y-3">
                <LatticeLoader
                  status="working"
                  label={pending.text ? "Writing answer" : "Reading your notes"}
                  cellSize={4}
                  gap={1.5}
                  fontSize={12}
                  className="text-muted-foreground"
                />
                {pending.text ? (
                  <div className={replyText}>
                    <StudyText
                      text={pending.text}
                      renderCitation={(sourceId) => (
                        <span className="mx-0.5 inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 align-baseline text-xs font-medium text-muted-foreground">
                          {sourceId.replace(/^S/i, "")}
                        </span>
                      )}
                    />
                  </div>
                ) : (
                  <div aria-hidden="true" className="space-y-3">
                    <Skeleton className="h-4 w-5/6" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-3/4" />
                  </div>
                )}
              </article>
            </>
          )}
        </div>
      </div>

      {activeCitation && (
        <div
          role="region"
          aria-label="Source preview"
          className="mx-3 mb-1.5 shrink-0 animate-[workspace-enter_200ms_var(--ease-out)_both] rounded-xl border border-border bg-muted/40 px-3 py-2.5 motion-reduce:animate-[fade-in_200ms_var(--ease-out)_both] sm:mx-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-baseline gap-1.5">
              <p className="shrink-0 text-xs font-semibold text-foreground">
                {activeCitation.pageNumber
                  ? `Page ${activeCitation.pageNumber}`
                  : (activeCitation.sectionHeading ?? "Source excerpt")}
              </p>
              {activeCitation.sectionHeading && activeCitation.pageNumber && (
                <p className="truncate text-xs text-muted-foreground">
                  · {activeCitation.sectionHeading}
                </p>
              )}
            </div>
            <button
              type="button"
              aria-label="Close source preview"
              onClick={() => setActiveCitation(null)}
              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
            {activeCitation.text.replace(/\s+/g, " ").trim()}
          </p>
          <button
            type="button"
            className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => {
              const target = activeCitation;
              setActiveCitation(null);
              onSource({ page: target.pageNumber, heading: target.sectionHeading });
              if (!docked) onClose();
            }}
          >
            <span>
              View {activeCitation.pageNumber ? `page ${activeCitation.pageNumber}` : "source"}
            </span>
            <ArrowSquareOut className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="shrink-0 space-y-2 px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error && (
          <div
            role="alert"
            className="space-y-2 rounded-md border border-destructive/30 p-3 text-sm text-destructive"
          >
            <p>{error}</p>
          </div>
        )}
        {conversationId && history.error && saved && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <p role="status">Showing your last loaded messages.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={reloading}
              onClick={() => void reloadHistory()}
            >
              {reloading ? "Refreshing history…" : "Reload history"}
            </Button>
          </div>
        )}
        {full && (
          <p role="status" className="text-sm text-muted-foreground">
            This conversation is full. Start a new chat to keep studying.
          </p>
        )}
        <TutorComposer
          materialId={materialId}
          busy={!!pending}
          sendDisabled={sendDisabled}
          suggestion={suggestion}
          focusKey={focusKey}
          resetKey={resetKey}
          onSend={(question, attachments) => submitQuestion(question, attachments)}
          onStop={() => controller.current?.abort()}
          grounding={
            <Popover.Root>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  title="About document grounding"
                  aria-label="About document grounding"
                  className="inline-grid h-7 w-7 flex-none cursor-pointer touch-manipulation place-items-center rounded-lg border-0 bg-transparent p-0 text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  side="top"
                  align="start"
                  sideOffset={8}
                  collisionPadding={12}
                  className="z-50 w-64 max-w-[calc(100vw-1.5rem)] origin-(--radix-popover-content-transform-origin) rounded-md border border-border bg-popover p-3 text-popover-foreground shadow-sm data-[state=closed]:animate-[popover-out_140ms_var(--ease-out)_both] data-[state=open]:animate-[popover-in_180ms_var(--ease-out)_both] motion-reduce:data-[state=closed]:animate-[fade-out_140ms_var(--ease-out)_both] motion-reduce:data-[state=open]:animate-[fade-in_180ms_var(--ease-out)_both]"
                  aria-label="Document grounding"
                >
                  <p className="text-sm font-medium">Uses your notes</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Sivva answers from this document. AI can make mistakes, so check the source
                    excerpts for important details.
                  </p>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          }
        />
      </div>
    </section>
  );
}
