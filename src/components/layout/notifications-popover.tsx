"use client";

import { Bell, X } from "@phosphor-icons/react";
import { Popover } from "radix-ui";
import { Button } from "@/components/ui/button";

export function NotificationsPopover() {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Notifications"
          className="text-muted-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
        >
          <Bell className="size-5" aria-hidden="true" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Notifications"
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-80 max-w-[calc(100vw-1.5rem)] origin-(--radix-popover-content-transform-origin) rounded-lg border border-border bg-popover text-popover-foreground data-[state=closed]:animate-[popover-out_140ms_var(--ease-out)_both] data-[state=open]:animate-[popover-in_180ms_var(--ease-out)_both] motion-reduce:data-[state=closed]:animate-[fade-out_140ms_var(--ease-out)_both] motion-reduce:data-[state=open]:animate-[fade-in_180ms_var(--ease-out)_both]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border py-2 pr-2 pl-4">
            <h2 className="text-sm font-medium">Notifications</h2>
            <Popover.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Close notifications">
                <X aria-hidden="true" />
              </Button>
            </Popover.Close>
          </div>
          <div className="px-5 py-6 text-center">
            <span
              className="mx-auto mb-3 grid size-10 place-items-center rounded-md bg-accent text-accent-foreground"
              aria-hidden="true"
            >
              <Bell className="size-5" />
            </span>
            <p className="text-sm font-medium">No notifications yet</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              New notifications will appear here.
            </p>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
