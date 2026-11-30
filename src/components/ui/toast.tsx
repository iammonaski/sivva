"use client";

import { Toaster as SonnerToaster, toast as sonnerToast } from "sonner";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info";

type ToastOptions = {
  description?: string;
  tone?: ToastTone;
  duration?: number;
};

type ToastContent = {
  message: string;
  description?: string;
  tone: ToastTone;
};

const tones: Record<
  ToastTone,
  { surface: string; title: string; description: string }
> = {
  success: {
    surface: "border-success/25 bg-accent",
    title: "text-accent-foreground",
    description: "text-accent-foreground/75",
  },
  error: {
    surface:
      "border-destructive/25 bg-[color-mix(in_srgb,var(--destructive)_8%,var(--surface))]",
    title: "text-foreground",
    description: "text-muted-foreground",
  },
  info: {
    surface: "border-border bg-surface",
    title: "text-foreground",
    description: "text-muted-foreground",
  },
};

function ToastCard({ message, description, tone }: ToastContent) {
  const palette = tones[tone];

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-1 rounded-xl border p-4 shadow-[0_12px_32px_-16px_rgba(17,24,39,0.35)] dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.8)]",
        palette.surface,
      )}
    >
      <p className={cn("text-sm leading-5 font-medium", palette.title)}>
        {message}
      </p>
      {description ? (
        <p className={cn("text-sm leading-5", palette.description)}>
          {description}
        </p>
      ) : null}
    </div>
  );
}

function show(message: string, options: ToastOptions = {}) {
  const { description, tone = "info", duration } = options;

  return sonnerToast.custom(
    () => (
      <ToastCard message={message} description={description} tone={tone} />
    ),
    { duration },
  );
}

export const toast = {
  show,
  success: (message: string, options?: Omit<ToastOptions, "tone">) =>
    show(message, { ...options, tone: "success" }),
  error: (message: string, options?: Omit<ToastOptions, "tone">) =>
    show(message, { ...options, tone: "error" }),
  info: (message: string, options?: Omit<ToastOptions, "tone">) =>
    show(message, { ...options, tone: "info" }),
};

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      offset={24}
      mobileOffset={16}
      closeButton={false}
      containerAriaLabel="Notifications"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast: "w-full font-sans min-[600px]:w-[22rem]",
        },
      }}
    />
  );
}
