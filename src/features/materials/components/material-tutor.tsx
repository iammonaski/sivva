"use client";

import { useEffect, useId, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { ChatCircleText } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { TutorChat } from "@/features/tutor/components/tutor-chat";
import { cn } from "@/lib/utils";
import type { SourceReference } from "../client/study-location";

function rubberband(overshoot: number, dimension: number, constant = 0.55) {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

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
  const magnetic = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const drag = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    const wrapper = magnetic.current;
    if (!wrapper || open) {
      if (wrapper) wrapper.style.transform = "";
      return;
    }
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!finePointer.matches || reducedMotion.matches) return;

    const radius = 110;
    const pull = 0.28;
    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let targetX = 0;
    let targetY = 0;
    let frame = 0;
    let lastTime = 0;

    const step = (now: number) => {
      const dt = lastTime ? Math.min(2, (now - lastTime) / 16.667) : 1;
      lastTime = now;
      const stiffness = 0.14 * dt;
      const damping = Math.pow(0.72, dt);

      vx = (vx + (targetX - x) * stiffness) * damping;
      vy = (vy + (targetY - y) * stiffness) * damping;
      x += vx * dt;
      y += vy * dt;

      const settled =
        Math.abs(targetX - x) < 0.05 &&
        Math.abs(targetY - y) < 0.05 &&
        Math.abs(vx) < 0.05 &&
        Math.abs(vy) < 0.05;

      if (settled) {
        x = targetX;
        y = targetY;
        vx = 0;
        vy = 0;
        wrapper.style.transform =
          x === 0 && y === 0 ? "" : `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
        frame = 0;
        lastTime = 0;
        return;
      }

      wrapper.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
      frame = requestAnimationFrame(step);
    };

    const kick = () => {
      if (!frame) {
        lastTime = 0;
        frame = requestAnimationFrame(step);
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = wrapper.getBoundingClientRect();
      const cx = rect.left + rect.width / 2 - x;
      const cy = rect.top + rect.height / 2 - y;
      const dx = event.clientX - cx;
      const dy = event.clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < radius) {
        const strength = 1 - dist / radius;
        targetX = dx * pull * strength;
        targetY = dy * pull * strength;
      } else {
        targetX = 0;
        targetY = 0;
      }
      kick();
    };

    const reset = () => {
      targetX = 0;
      targetY = 0;
      kick();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("blur", reset);
    document.addEventListener("mouseleave", reset);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("blur", reset);
      document.removeEventListener("mouseleave", reset);
      if (frame) cancelAnimationFrame(frame);
      wrapper.style.transform = "";
    };
  }, [open]);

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

  function releaseDrag(cancelled = false) {
    const state = drag.current;
    const element = panel.current;
    drag.current = null;
    if (!state || !element) return;
    element.style.transition = "";
    const deltaY = state.lastY - state.startY;
    const shouldDismiss = !cancelled && state.active && (deltaY > 120 || state.velocityY > 500);
    if (shouldDismiss) {
      hideTutor();
    }
    requestAnimationFrame(() => {
      if (panel.current) panel.current.style.transform = "";
    });
  }

  return (
    <>
      <div
        ref={magnetic}
        className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 will-change-transform sm:right-6 sm:bottom-6"
      >
        <Button
          ref={launcher}
          aria-hidden={open}
          tabIndex={open ? -1 : undefined}
          aria-controls={id}
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className={cn(
            "gap-2 rounded-full px-4 transition-[opacity,transform,visibility] duration-180 ease-[var(--ease-out)] motion-reduce:transform-none",
            open
              ? "pointer-events-none invisible translate-y-2 scale-95 opacity-0 duration-140"
              : "visible translate-y-0 scale-100 opacity-100",
          )}
        >
          <ChatCircleText weight="duotone" aria-hidden="true" />
          Ask Sivva
        </Button>
      </div>
      <aside
        ref={panel}
        id={id}
        tabIndex={-1}
        aria-labelledby={`${id}-title`}
        role={docked ? "complementary" : "dialog"}
        aria-modal={!docked && open ? true : undefined}
        aria-hidden={!open}
        inert={!open}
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
          "fixed inset-0 z-30 flex min-h-0 min-w-0 flex-col bg-surface outline-none motion-reduce:transition-[opacity,visibility] motion-reduce:duration-150 max-xl:transition-[transform,opacity,visibility] max-xl:duration-300 max-xl:ease-[var(--ease-drawer)] xl:static xl:z-auto xl:w-[21.5rem] xl:shrink-0 xl:border-l xl:border-border xl:transition-[margin,transform,opacity,visibility] xl:duration-300 xl:ease-[var(--ease-drawer)] 2xl:w-[22.5rem]",
          open
            ? "visible opacity-100 max-xl:translate-y-0 xl:mr-0 xl:translate-x-0"
            : "pointer-events-none invisible opacity-0 motion-reduce:translate-x-0 motion-reduce:translate-y-0 max-xl:translate-y-full xl:-mr-[21.5rem] xl:translate-x-full 2xl:-mr-[22.5rem]",
        )}
      >
        <div
          aria-hidden="true"
          className="flex shrink-0 touch-none justify-center pt-[max(0.5rem,env(safe-area-inset-top))] pb-1 xl:hidden"
          onPointerDown={(event) => {
            if (docked || !panel.current || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = {
              pointerId: event.pointerId,
              startY: event.clientY,
              lastY: event.clientY,
              lastTime: event.timeStamp,
              velocityY: 0,
              active: false,
            };
          }}
          onPointerMove={(event) => {
            const state = drag.current;
            const element = panel.current;
            if (!state || state.pointerId !== event.pointerId || !element) return;
            const deltaY = event.clientY - state.startY;
            if (!state.active && Math.abs(deltaY) < 8) return;
            if (!state.active) {
              state.active = true;
              element.style.transition = "none";
            }
            const dt = Math.max(1, event.timeStamp - state.lastTime);
            state.velocityY = ((event.clientY - state.lastY) / dt) * 1000;
            state.lastY = event.clientY;
            state.lastTime = event.timeStamp;
            const y = deltaY < 0 ? -rubberband(-deltaY, 200, 0.35) : deltaY;
            element.style.transform = `translateY(${y}px)`;
          }}
          onPointerUp={(event) => {
            if (drag.current?.pointerId === event.pointerId) releaseDrag(false);
          }}
          onPointerCancel={(event) => {
            if (drag.current?.pointerId === event.pointerId) releaseDrag(true);
          }}
        >
          <span className="h-1 w-9 rounded-full bg-border" />
        </div>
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
