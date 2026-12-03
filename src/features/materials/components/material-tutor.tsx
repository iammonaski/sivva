"use client";

import { useId, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { ChatCircleText } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { TutorChat } from "@/features/tutor/components/tutor-chat";
import { cn } from "@/lib/utils";
import type { SourceReference } from "../client/study-location";

const dockedTutorQuery = "(min-width: 80rem)";
function subscribe(onChange: () => void) {
  const media = window.matchMedia(dockedTutorQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function useDockedTutor() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(dockedTutorQuery).matches,
    () => false,
  );
}

export function MaterialTutor({
  materialId,
  linkedChatId,
  onChatChange,
  docked,
  open,
  suggestion,
  setOpen,
  onSource,
}: {
  materialId: string;
  linkedChatId: string | null;
  onChatChange: (id: string | null, replace?: boolean) => void;
  docked: boolean;
  open: boolean;
  suggestion: { text: string } | null;
  setOpen: (open: boolean) => void;
  onSource: (reference: SourceReference) => void;
}) {
  const id = useId();
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!open || !element || element.contains(document.activeElement)) return;
    const input = element.querySelector<HTMLTextAreaElement>('[data-slot="prompt-input"]:enabled');
    (input ?? element).focus({ preventScroll: true });
  }, [open]);

  function hideTutor() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  }

  return (
    <>
      <Button
        ref={launcher}
        hidden={open}
        aria-controls={id}
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 gap-2 rounded-full px-4 sm:right-6 sm:bottom-6",
          open && "hidden",
        )}
      >
        <ChatCircleText weight="duotone" aria-hidden="true" />
        Ask Sivva
      </Button>
      <aside
        ref={panel}
        id={id}
        tabIndex={-1}
        aria-labelledby={`${id}-title`}
        role={docked ? "complementary" : "dialog"}
        aria-modal={!docked && open ? true : undefined}
        hidden={!open}
        onKeyDown={(event) => {
          if (event.defaultPrevented || !panel.current?.contains(event.target as Node)) return;
          if (event.key === "Escape") {
            event.preventDefault();
            hideTutor();
          }
          if (event.key !== "Tab" || docked) return;
          const stops = Array.from(
            panel.current.querySelectorAll<HTMLElement>(
              "a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), summary, [tabindex='0']",
            ),
          ).filter((node) => node.tabIndex >= 0 && node.getClientRects().length > 0);
          const first = stops[0];
          const last = stops.at(-1);
          if (
            event.shiftKey &&
            (document.activeElement === first || document.activeElement === panel.current)
          ) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
        className={cn(
          "fixed inset-0 z-30 min-h-0 min-w-0 flex-col bg-surface outline-none xl:static xl:z-auto xl:w-[21.5rem] xl:shrink-0 xl:border-l xl:border-border 2xl:w-[22.5rem]",
          open ? "flex" : "hidden",
        )}
      >
        <TutorChat
          materialId={materialId}
          linkedChatId={linkedChatId}
          onChatChange={onChatChange}
          open={open}
          suggestion={suggestion}
          onSource={onSource}
          titleId={`${id}-title`}
          docked={docked}
          onClose={hideTutor}
        />
      </aside>
    </>
  );
}
