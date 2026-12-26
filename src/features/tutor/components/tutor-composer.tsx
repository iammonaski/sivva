"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Paperclip, Plus, X } from "@phosphor-icons/react";
import { MAX_ATTACHMENTS_PER_TURN, MAX_QUESTION_CHARACTERS } from "../schemas/tutor";
import { uploadChatAttachment } from "../client/upload-attachment";
import type { AttachmentMetadata } from "../schemas/tutor";
import { tutorStarters } from "./tutor-starters";

export type ComposerAttachment =
  | { key: string; status: "uploading"; previewUrl: string; fileName: string }
  | { key: string; status: "ready"; previewUrl: string; metadata: AttachmentMetadata }
  | { key: string; status: "error"; previewUrl: string; fileName: string; message: string };

export type SentAttachment = { meta: AttachmentMetadata; previewUrl: string };

function appendPrompt(draft: string, prompt: string) {
  const separator = draft.trim() && !/\s$/.test(draft) ? "\n" : "";
  const next = `${draft}${separator}${prompt}`;
  return next.length <= MAX_QUESTION_CHARACTERS ? next : null;
}

export function TutorComposer({
  materialId,
  busy,
  sendDisabled,
  suggestion,
  focusKey,
  resetKey,
  onSend,
  onStop,
  grounding,
}: {
  materialId: string;
  busy: boolean;
  sendDisabled: boolean;
  suggestion: { text: string } | null;
  focusKey: number;
  resetKey: number;
  onSend: (question: string, attachments: SentAttachment[]) => boolean;
  onStop: () => void;
  grounding: ReactNode;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const controllers = useRef(new Map<string, AbortController>());
  const menuId = useId();
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const attachmentsRef = useRef<ComposerAttachment[]>([]);
  attachmentsRef.current = attachments;
  const [menu, setMenu] = useState<"starters" | "typing" | null>(null);
  const [active, setActive] = useState(0);
  const [insertError, setInsertError] = useState(false);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const lastSuggestion = useRef<typeof suggestion>(null);
  const lastResetKey = useRef(resetKey);
  const token = menu === "typing" ? /(^|\s)([@/])([\w-]*)$/.exec(draft) : null;
  const slash = token?.[2] === "/";
  const query = token?.[3].toLowerCase() ?? "";
  const options = token
    ? tutorStarters.filter(({ command, label }) =>
        slash ? command.startsWith(query) : label.toLowerCase().includes(query),
      )
    : tutorStarters;
  const menuOpen = menu === "starters" || token !== null;
  const uploading = attachments.some((attachment) => attachment.status === "uploading");
  const readyIds = attachments.flatMap((attachment) =>
    attachment.status === "ready" ? [attachment.metadata.id] : [],
  );
  const hasAttachments = attachments.length > 0;
  const readyAttachments: SentAttachment[] = attachments.flatMap((attachment) =>
    attachment.status === "ready"
      ? [{ meta: attachment.metadata, previewUrl: attachment.previewUrl }]
      : [],
  );
  const canSend =
    !busy && !sendDisabled && !uploading && (draft.trim().length > 0 || readyIds.length > 0);

  useEffect(() => {
    if (lastResetKey.current === resetKey) return;
    lastResetKey.current = resetKey;
    setDraft("");
    setMenu(null);
    setInsertError(false);
    setAttachmentError(null);
    for (const controller of controllers.current.values()) controller.abort();
    controllers.current.clear();
    setAttachments([]);
  }, [resetKey]);

  useEffect(
    () => () => {
      for (const controller of controllers.current.values()) controller.abort();
      controllers.current.clear();
    },
    [],
  );

  useEffect(() => {
    if (!suggestion || suggestion === lastSuggestion.current) return;
    lastSuggestion.current = suggestion;
    const next = appendPrompt(draft, suggestion.text);
    if (next !== null) setDraft(next);
    setInsertError(next === null);
    setMenu(null);
    input.current?.focus({ preventScroll: true });
  }, [suggestion, draft]);

  useEffect(() => {
    if (focusKey) input.current?.focus({ preventScroll: true });
  }, [focusKey]);

  async function addFiles(files: File[]) {
    setAttachmentError(null);
    const images = files.filter((file) => file.type.startsWith("image/"));
    if (images.length === 0) {
      setAttachmentError("Choose a PNG, JPG or WebP image.");
      return;
    }
    const slots = MAX_ATTACHMENTS_PER_TURN - attachmentsRef.current.length;
    if (slots <= 0) {
      setAttachmentError(`Attach up to ${MAX_ATTACHMENTS_PER_TURN} images per question.`);
      return;
    }
    const accepted = images.slice(0, slots);
    if (images.length > slots) {
      setAttachmentError(`Attach up to ${MAX_ATTACHMENTS_PER_TURN} images per question.`);
    }
    for (const file of accepted) {
      const key = crypto.randomUUID();
      const previewUrl = URL.createObjectURL(file);
      setAttachments((current) => [
        ...current,
        { key, status: "uploading", previewUrl, fileName: file.name },
      ]);
      const controller = new AbortController();
      controllers.current.set(key, controller);
      void uploadChatAttachment({ materialId, file, signal: controller.signal })
        .then((metadata) => {
          setAttachments((current) =>
            current.map((attachment) =>
              attachment.key === key ? { key, status: "ready", previewUrl, metadata } : attachment,
            ),
          );
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted) return;
          setAttachments((current) =>
            current.map((attachment) =>
              attachment.key === key
                ? {
                    key,
                    status: "error",
                    previewUrl,
                    fileName: file.name,
                    message:
                      cause instanceof Error ? cause.message : "The image could not be uploaded.",
                  }
                : attachment,
            ),
          );
        })
        .finally(() => {
          controllers.current.delete(key);
        });
    }
  }

  function removeAttachment(key: string) {
    const attachment = attachmentsRef.current.find((item) => item.key === key);
    if (!attachment) return;
    controllers.current.get(key)?.abort();
    controllers.current.delete(key);
    URL.revokeObjectURL(attachment.previewUrl);
    setAttachments((current) => current.filter((item) => item.key !== key));
  }

  function pick(option: (typeof tutorStarters)[number]) {
    const prefix = token ? draft.slice(0, token.index + token[1].length) : draft;
    const next = appendPrompt(prefix, option.prompt);
    if (next !== null) setDraft(next);
    setInsertError(next === null);
    setMenu(null);
    input.current?.focus({ preventScroll: true });
  }

  function send() {
    if (!canSend || !onSend(draft.trim(), readyAttachments)) return;
    setDraft("");
    setMenu(null);
    setAttachmentError(null);
    // Ready preview URLs are handed to the chat transcript; only revoke errors.
    for (const attachment of attachments) {
      if (attachment.status === "error") URL.revokeObjectURL(attachment.previewUrl);
    }
    setAttachments([]);
    input.current?.focus({ preventScroll: true });
  }

  return (
    <form
      className={`relative flex w-full max-w-[640px] flex-col gap-1.5 rounded-[14px] border bg-[color-mix(in_srgb,var(--muted)_55%,var(--surface))] p-2.5 sm:gap-2 sm:p-3 ${
        dragging ? "border-primary ring-2 ring-primary/30" : "border-border"
      }`}
      onDragOver={(event) => {
        event.preventDefault();
        if (event.dataTransfer.types.includes("Files")) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (busy || sendDisabled) return;
        const files = Array.from(event.dataTransfer.files);
        if (files.length) void addFiles(files);
      }}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      {attachments.length > 0 && (
        <ul aria-label="Attached images" className="flex flex-wrap gap-2">
          {attachments.map((attachment) => (
            <li
              key={attachment.key}
              className="group relative size-16 overflow-hidden rounded-lg border border-border bg-surface"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- blob preview URLs are not optimizable */}
              <img
                src={attachment.previewUrl}
                alt={
                  attachment.status === "ready" ? attachment.metadata.fileName : attachment.fileName
                }
                className={`size-full object-cover ${
                  attachment.status === "error" ? "opacity-40" : "opacity-100"
                }`}
              />
              {attachment.status === "uploading" && (
                <span
                  role="status"
                  aria-label="Uploading image"
                  className="absolute inset-0 grid place-items-center bg-surface/65 text-[10px] text-muted-foreground"
                >
                  <span className="size-4 animate-spin rounded-full border-2 border-border border-t-primary" />
                </span>
              )}
              {attachment.status === "error" && (
                <span
                  role="alert"
                  title={attachment.message}
                  className="absolute inset-x-0 bottom-0 bg-destructive/85 px-1 py-0.5 text-center text-[10px] leading-tight text-destructive-foreground"
                >
                  Failed
                </span>
              )}
              {attachment.status !== "uploading" && (
                <button
                  type="button"
                  aria-label={`Remove ${attachment.status === "ready" ? attachment.metadata.fileName : attachment.fileName}`}
                  className="absolute top-0.5 right-0.5 grid size-5 cursor-pointer place-items-center rounded-full bg-foreground/75 text-surface opacity-90 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  onClick={() => removeAttachment(attachment.key)}
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {menuOpen && (
        <ul
          id={menuId}
          role="listbox"
          aria-label="Prompt starters"
          className="absolute inset-x-0 bottom-[calc(100%+8px)] z-20 rounded-xl border border-border bg-surface p-1 shadow-md"
        >
          {options.map((option, index) => {
            const Icon = option.icon;
            return (
              <li
                id={`${menuId}-${index}`}
                key={option.command}
                role="option"
                aria-selected={index === active}
                className="flex h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left aria-selected:bg-muted"
                onMouseDown={(event) => event.preventDefault()}
                onPointerEnter={() => setActive(index)}
                onClick={() => pick(option)}
              >
                {!slash && (
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                )}
                <span className="shrink-0 text-[13px] font-medium">
                  {slash ? `/${option.command}` : option.label}
                </span>
                <span className="min-w-0 truncate text-xs text-muted-foreground">
                  {option.description}
                </span>
              </li>
            );
          })}
          {options.length === 0 && (
            <li
              role="presentation"
              className="flex h-9 items-center px-2 text-xs text-muted-foreground"
            >
              No matches for “{query}”
            </li>
          )}
        </ul>
      )}
      <textarea
        ref={input}
        data-slot="prompt-input"
        rows={1}
        placeholder="Ask Sivva…"
        aria-label="Prompt"
        aria-autocomplete="list"
        aria-controls={menuOpen ? menuId : undefined}
        aria-activedescendant={menuOpen && options[active] ? `${menuId}-${active}` : undefined}
        className="block field-sizing-content max-h-[110px] min-h-[22px] w-full resize-none overflow-y-auto border-0 bg-transparent p-0 text-sm leading-[22px] wrap-anywhere outline-none placeholder:text-foreground/45 [@media(pointer:coarse)]:text-base"
        value={draft}
        maxLength={MAX_QUESTION_CHARACTERS}
        onBlur={() => setMenu(null)}
        onPaste={(event) => {
          const files = Array.from(event.clipboardData.files);
          const itemFiles = Array.from(event.clipboardData.items)
            .filter((item) => item.kind === "file")
            .map((item) => item.getAsFile())
            .filter((file): file is File => file !== null);
          const pasted = files.length ? files : itemFiles;
          if (pasted.length) {
            event.preventDefault();
            void addFiles(pasted);
          }
        }}
        onChange={(event) => {
          setDraft(event.target.value);
          setInsertError(false);
          setMenu("typing");
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          const { key, shiftKey } = event;
          if (menuOpen && key === "Escape") {
            event.preventDefault();
            setMenu(null);
          } else if (menuOpen && options.length && (key === "ArrowDown" || key === "ArrowUp")) {
            event.preventDefault();
            setActive((active + (key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
          } else if (
            menuOpen &&
            options[active] &&
            !shiftKey &&
            (key === "Enter" || key === "Tab")
          ) {
            event.preventDefault();
            pick(options[active]);
          } else if (key === "Enter" && !shiftKey) {
            event.preventDefault();
            send();
          }
        }}
      />
      {insertError && (
        <p role="status" className="text-xs text-muted-foreground">
          Shorten your draft to make room for this prompt.
        </p>
      )}
      {attachmentError && (
        <p role="status" className="text-xs text-destructive">
          {attachmentError}
        </p>
      )}
      <input
        ref={fileInput}
        type="file"
        className="hidden"
        accept="image/png,image/jpeg,image/webp"
        multiple
        aria-label="Attach images"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) void addFiles(files);
        }}
      />
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Prompt starters"
          aria-expanded={menu === "starters"}
          aria-controls={menuOpen ? menuId : undefined}
          className="inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-muted aria-expanded:text-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setMenu(menu === "starters" ? null : "starters");
            setActive(0);
            input.current?.focus({ preventScroll: true });
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          title={`Attach images (up to ${MAX_ATTACHMENTS_PER_TURN})`}
          aria-label="Attach images"
          disabled={busy || attachments.length >= MAX_ATTACHMENTS_PER_TURN}
          className="inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-40"
          onClick={() => fileInput.current?.click()}
        >
          <Paperclip className="size-4" aria-hidden="true" />
        </button>
        {grounding}
        <span className="mr-1 ml-auto truncate text-xs text-muted-foreground">
          {busy
            ? "Answering…"
            : hasAttachments
              ? `${attachments.length}/${MAX_ATTACHMENTS_PER_TURN} images`
              : "Your notes"}
        </span>
        <button
          type={busy ? "button" : "submit"}
          aria-label={busy ? "Stop" : "Send"}
          disabled={!busy && !canSend}
          className="inline-grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg bg-foreground text-surface transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:bg-foreground/12 disabled:text-foreground/55"
          onClick={busy ? onStop : undefined}
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d={busy ? "M6 6H18V18H6Z" : "M12 4.5L18.5 11H14.25V19.5H9.75V11H5.5Z"} />
          </svg>
        </button>
      </div>
    </form>
  );
}
