"use client";

import { CaretRight } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

/**
 * Animated right chevron that reveals and expands a button horizontally on hover or focus.
 */
export function ButtonChevron({ className }: { className?: string }) {
  return (
    <span
      data-slot="button-chevron"
      aria-hidden="true"
      className={cn(
        "inline-flex w-0 shrink-0 -translate-x-1 items-center overflow-hidden opacity-0 transition-[width,margin,opacity,transform] duration-200 ease-[var(--ease-out)] group-hover/button:ml-1.5 group-hover/button:w-4 group-hover/button:translate-x-0 group-hover/button:opacity-100 group-focus-visible/button:ml-1.5 group-focus-visible/button:w-4 group-focus-visible/button:translate-x-0 group-focus-visible/button:opacity-100 motion-reduce:transition-none [@media(hover:none)]:ml-1.5 [@media(hover:none)]:w-4 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      <CaretRight className="size-4 shrink-0" weight="bold" />
    </span>
  );
}
