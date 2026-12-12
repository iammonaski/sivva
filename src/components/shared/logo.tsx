import Image from "next/image";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/sivva-mark-green.png"
      alt=""
      aria-hidden="true"
      width={400}
      height={400}
      className={cn("h-6 w-6 object-contain", className)}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className="h-7 w-7 text-primary" />
      <span className="text-lg font-semibold tracking-tight text-foreground">Sivva</span>
    </span>
  );
}
