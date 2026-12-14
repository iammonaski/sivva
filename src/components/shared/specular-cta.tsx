"use client";

import { useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";
import { ButtonChevron } from "@/components/shared/button-chevron";
import SpecularButton from "@/components/ui/specular-button";

// Keep the first client render identical to SSR, even with a saved theme.
const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

// The body and label are CSS variables, so they follow the theme without a
// hydration flash. The shader reads its edge colors through canvas, which cannot
// parse `var()`, so `baseColor` is hex and mirrored from globals.css.
const TONES: Record<"hero" | "panel", { tint: string; text: string; baseColor: string }> = {
  hero: { tint: "var(--cta)", text: "var(--cta-foreground)", baseColor: "#0a3a24" },
  panel: {
    tint: "var(--panel-button)",
    text: "var(--panel-button-foreground)",
    baseColor: "#062116",
  },
};

/**
 * Primary call to action carrying the specular edge light.
 *
 * The light is turned up rather than recoloured: against Sivva's greens a white
 * highlight already has the most headroom — it was simply too small and too dim
 * at rest to be noticed.
 */
export function SpecularCta({
  href,
  tone = "hero",
  children,
}: {
  href: string;
  tone?: "hero" | "panel";
  children: ReactNode;
}) {
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { tint, text, baseColor } = TONES[tone];
  // A slightly cooler line in dark mode reads as light rather than outline.
  const dark = mounted && resolvedTheme === "dark";

  return (
    <SpecularButton
      href={href}
      size="lg"
      radius={22}
      tint={tint}
      tintOpacity={1}
      textColor={text}
      lineColor={dark ? "#f4fffa" : "#ffffff"}
      baseColor={baseColor}
      intensity={1.3}
      idleIntensity={0.6}
      shineSize={22}
      shineFade={40}
      thickness={1.8}
      // A glow reads far stronger against the dark page, so dark mode gets a
      // wider falloff and less of it — a soft bloom instead of a hard rim.
      glow={dark ? 0.7 : 1.5}
      spread={dark ? 14 : 5}
      className="group/button h-11 w-max gap-0 px-5 py-0 text-sm font-medium tracking-[-0.01em] sm:w-auto"
    >
      {children}
      <ButtonChevron alwaysVisible />
    </SpecularButton>
  );
}
