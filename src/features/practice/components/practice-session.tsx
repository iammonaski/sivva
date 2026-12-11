"use client";

import { useRef, useState, type ReactNode, type RefObject } from "react";
import { Dialog } from "radix-ui";
import { X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTrigger,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

/** Full-viewport focus session modal with sticky top bar and optional pinned bottom controls. */
export function PracticeSession({
  title,
  description,
  headerMeta,
  topProgress,
  footer,
  children,
  onExit,
  busy = false,
  confirmOnExit = true,
  initialFocusRef,
  returnFocusRef,
}: {
  title: string;
  description: string;
  headerMeta?: ReactNode;
  topProgress?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  onExit: () => void;
  busy?: boolean;
  confirmOnExit?: boolean;
  initialFocusRef?: RefObject<HTMLElement | null>;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  const [confirmExit, setConfirmExit] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  function requestExit() {
    if (busy) return;
    if (confirmOnExit) setConfirmExit(true);
    else onExit();
  }

  const closeButton = (
    <Button variant="ghost" size="sm" aria-label="Exit session" disabled={busy} className="gap-1.5">
      <X aria-hidden="true" />
      <span>Exit</span>
    </Button>
  );

  return (
    <Dialog.Root open onOpenChange={(open) => !open && requestExit()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-background" />
        <AlertDialog open={confirmExit} onOpenChange={setConfirmExit}>
          <Dialog.Content
            className="fixed inset-0 z-50 flex h-dvh flex-col bg-background outline-none"
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              const active = document.activeElement;
              previousFocus.current = active instanceof HTMLElement ? active : null;
              (initialFocusRef?.current ?? titleRef.current)?.focus();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              // Don't steal focus from a review dialog or source that just opened.
              if (document.activeElement !== document.body) return;
              const previous = previousFocus.current;
              (previous?.isConnected && previous !== document.body
                ? previous
                : returnFocusRef?.current
              )?.focus();
            }}
          >
            <header className="shrink-0 border-b border-border bg-surface dark:bg-background">
              <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
                <div className="flex min-w-0 items-center gap-2.5">
                  {confirmOnExit ? (
                    <AlertDialogTrigger asChild>{closeButton}</AlertDialogTrigger>
                  ) : (
                    <Dialog.Close asChild>{closeButton}</Dialog.Close>
                  )}
                  <div className="h-4 w-px shrink-0 bg-border" aria-hidden="true" />
                  <Dialog.Title
                    ref={titleRef}
                    tabIndex={-1}
                    className="truncate text-sm font-medium tracking-tight outline-none sm:text-base"
                  >
                    {title}
                  </Dialog.Title>
                  <Dialog.Description className="sr-only">{description}</Dialog.Description>
                </div>
                {headerMeta && <div className="flex shrink-0 items-center gap-2">{headerMeta}</div>}
              </div>
              {topProgress}
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              <div className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-8">{children}</div>
            </div>

            {footer && (
              <footer className="shrink-0 border-t border-border bg-surface px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3 dark:bg-background">
                <div className="mx-auto w-full max-w-2xl">{footer}</div>
              </footer>
            )}

            <AlertDialogContent>
              <AlertDialogTitle>Leave this session?</AlertDialogTitle>
              <AlertDialogDescription>
                Your unsaved progress will be lost. Completed attempts stay saved.
              </AlertDialogDescription>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep practicing</AlertDialogCancel>
                <AlertDialogAction onClick={onExit}>Leave session</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </Dialog.Content>
        </AlertDialog>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
