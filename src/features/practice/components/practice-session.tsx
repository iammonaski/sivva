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

/** A modal session keeps background navigation out of the way. */
export function PracticeSession({
  title,
  description,
  children,
  onExit,
  busy = false,
  confirmOnExit = true,
  initialFocusRef,
  returnFocusRef,
}: {
  title: string;
  description: string;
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
    <Button variant="outline" aria-label="Exit session" disabled={busy}>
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
            className="fixed inset-x-0 top-0 z-50 h-dvh overflow-y-auto overscroll-contain bg-background outline-none"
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
            <header className="border-b border-border bg-surface">
              <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
                <div className="min-w-0 space-y-1">
                  <Dialog.Title
                    ref={titleRef}
                    tabIndex={-1}
                    className="text-lg font-medium tracking-tight sm:text-xl"
                  >
                    {title}
                  </Dialog.Title>
                  <Dialog.Description className="text-sm leading-5 text-muted-foreground">
                    {description}
                  </Dialog.Description>
                </div>
                {confirmOnExit ? (
                  <AlertDialogTrigger asChild>{closeButton}</AlertDialogTrigger>
                ) : (
                  <Dialog.Close asChild>{closeButton}</Dialog.Close>
                )}
              </div>
            </header>
            <div className="mx-auto max-w-3xl px-4 pt-5 pb-10 sm:px-8 sm:pt-8">{children}</div>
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
