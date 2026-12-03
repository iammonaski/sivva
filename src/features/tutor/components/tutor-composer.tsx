"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BookOpen, CheckCircle, Lightbulb, ListBullets, Plus } from "@phosphor-icons/react";
import { MAX_QUESTION_CHARACTERS } from "../schemas/tutor";

const starters = [
  {
    command: "summarize",
    label: "Summarize notes",
    description: "Main ideas and takeaways",
    prompt: "Summarize the main ideas and key takeaways in these notes.",
    icon: ListBullets,
  },
  {
    command: "explain",
    label: "Explain concept",
    description: "Explain the hardest concept",
    prompt: "Explain the hardest concept in these notes in simple terms.",
    icon: Lightbulb,
  },
  {
    command: "quiz",
    label: "Practice question",
    description: "Practice question from notes",
    prompt: "Ask me a practice question based on these notes to test my understanding.",
    icon: CheckCircle,
  },
  {
    command: "terms",
    label: "Key definitions",
    description: "Important terms & definitions",
    prompt: "List the most important terms and definitions from these notes.",
    icon: BookOpen,
  },
];

export function TutorComposer({
  busy,
  sendDisabled,
  suggestion,
  focusKey,
  resetKey,
  onSend,
  onStop,
  grounding,
}: {
  busy: boolean;
  sendDisabled: boolean;
  suggestion: { text: string } | null;
  focusKey: number;
  resetKey: number;
  onSend: (question: string) => boolean;
  onStop: () => void;
  grounding: ReactNode;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const menuId = useId();
  const [draft, setDraft] = useState("");
  const [menu, setMenu] = useState<"starters" | "typing" | null>(null);
  const [active, setActive] = useState(0);
  const token = menu === "typing" ? /(^|\s)([@/])([\w-]*)$/.exec(draft) : null;
  const slash = token?.[2] === "/";
  const query = token?.[3].toLowerCase() ?? "";
  const options = token
    ? starters.filter(({ command, label }) =>
        slash ? command.startsWith(query) : label.toLowerCase().includes(query),
      )
    : starters;
  const menuOpen = menu === "starters" || token !== null;
  const canSend = !busy && !sendDisabled && draft.trim().length > 0;

  useEffect(() => {
    setDraft("");
    setMenu(null);
  }, [resetKey]);

  useEffect(() => {
    if (!suggestion) return;
    setDraft((current) =>
      current.trim() ? current : suggestion.text.slice(0, MAX_QUESTION_CHARACTERS),
    );
    input.current?.focus({ preventScroll: true });
  }, [suggestion]);

  useEffect(() => {
    if (focusKey) input.current?.focus({ preventScroll: true });
  }, [focusKey]);

  function pick(option: (typeof starters)[number]) {
    const prefix = token ? draft.slice(0, token.index + token[1].length) : draft.trimEnd();
    const separator = prefix && !token ? " " : "";
    setDraft(`${prefix}${separator}${option.prompt}`.slice(0, MAX_QUESTION_CHARACTERS));
    setMenu(null);
    input.current?.focus({ preventScroll: true });
  }

  function send() {
    if (!canSend || !onSend(draft.trim())) return;
    setDraft("");
    setMenu(null);
    input.current?.focus({ preventScroll: true });
  }

  return (
    <form
      className="relative flex w-full max-w-[640px] flex-col gap-1.5 rounded-[14px] border border-border bg-[color-mix(in_srgb,var(--muted)_55%,var(--surface))] p-2.5 sm:gap-2 sm:p-3"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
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
        onChange={(event) => {
          setDraft(event.target.value);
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
        {grounding}
        <span className="mr-1 ml-auto truncate text-xs text-muted-foreground">
          {busy ? "Answering…" : "Your notes"}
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
