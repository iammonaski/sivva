"use client";

import { CaretRight } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

/**
 * Right chevron for buttons.
 *
 * By default it reveals and expands the button horizontally on hover or focus.
 * With `alwaysVisible` it sits at rest and nudges forward on hover instead, which
 * suits primary calls to action that should read complete before any interaction.
 */
export function ButtonChevron({
  className,
  alwaysVisible = false,
}: {
  className?: string;
  alwaysVisible?: boolean;
}) {
  return (
    <span
      data-slot="button-chevron"
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center transition-[width,margin,opacity,transform] duration-200 ease-[var(--ease-out)] motion-reduce:transition-none",
        alwaysVisible
          ? "ml-2 w-4 translate-x-0 opacity-100 group-hover/button:translate-x-0.5 group-focus-visible/button:translate-x-0.5"
          : "w-0 -translate-x-1 overflow-hidden opacity-0 group-hover/button:ml-1.5 group-hover/button:w-4 group-hover/button:translate-x-0 group-hover/button:opacity-100 group-focus-visible/button:ml-1.5 group-focus-visible/button:w-4 group-focus-visible/button:translate-x-0 group-focus-visible/button:opacity-100 [@media(hover:none)]:ml-1.5 [@media(hover:none)]:w-4 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      <CaretRight className="size-4 shrink-0" weight="bold" />
    </span>
  );
}
