import { Warning, WarningCircle, WifiSlash } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import type { ErrorTone } from "@/lib/error-copy";
import { cn } from "@/lib/utils";

const tones = {
  error: {
    icon: WarningCircle,
    frame: "border-destructive/25",
    mark: "bg-destructive/10 text-destructive",
  },
  warning: { icon: Warning, frame: "border-warning/30", mark: "bg-warning/10 text-warning" },
  offline: { icon: WifiSlash, frame: "border-border", mark: "bg-muted text-muted-foreground" },
};

type ErrorStateProps = {
  title: string;
  description: string;
  actions?: ReactNode;
  variant?: "page" | "section" | "inline";
  tone?: ErrorTone;
  reference?: string;
  announce?: boolean;
  className?: string;
};

export function ErrorState({
  title,
  description,
  actions,
  variant = "section",
  tone = "error",
  reference,
  announce = true,
  className,
}: ErrorStateProps) {
  const page = variant === "page";
  const inline = variant === "inline";
  const { icon: Icon, frame, mark } = tones[tone];
  const Title = page ? "h1" : "p";

  return (
    <div
      className={cn(
        page ? "grid min-h-[60dvh] place-items-center px-5 py-12" : "rounded-lg border bg-surface",
        !page && frame,
        inline ? "px-3 py-2.5" : !page && "p-4 sm:p-5",
        className,
      )}
    >
      <div className={page ? "w-full max-w-sm text-center" : "flex items-start gap-3"}>
        <span
          aria-hidden="true"
          className={cn(
            "grid shrink-0 place-items-center rounded-md",
            page ? "mx-auto mb-4 size-12" : inline ? "size-7 rounded-sm" : "size-9",
            mark,
          )}
        >
          <Icon className={page ? "size-6" : inline ? "size-4" : "size-5"} />
        </span>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <div role={announce ? "alert" : undefined}>
            <Title
              className={cn(
                "font-medium text-balance",
                page ? "text-2xl tracking-tight sm:text-[2rem]" : inline && "text-sm",
              )}
            >
              {title}
            </Title>
            <p
              className={cn(
                "text-sm leading-6 text-pretty text-muted-foreground",
                page ? "mt-2" : "mt-0.5",
              )}
            >
              {description}
            </p>
            {reference && (
              <p className="mt-2 text-xs wrap-anywhere text-muted-foreground">
                Error reference: {reference}
              </p>
            )}
          </div>
          {actions && (
            <div
              className={cn(
                "flex flex-wrap gap-2",
                page ? "mt-5 justify-center" : inline ? "mt-2" : "mt-3",
              )}
            >
              {actions}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
