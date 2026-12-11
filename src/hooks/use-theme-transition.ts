"use client";

import { useTheme } from "next-themes";
import { useCallback } from "react";

export type ThemeName = "light" | "dark" | "system";
export type RevealOrigin = { x: number; y: number };

// A new reveal takes over from a still-running one, so the old one must not
// clear the shared CSS variables on the way out.
let activeReveal: ViewTransition | null = null;

export function isThemeName(value: string): value is ThemeName {
  return value === "light" || value === "dark" || value === "system";
}

/** Radius that covers the viewport when a circle starts at `origin`. */
export function revealRadius(
  origin: RevealOrigin,
  viewport: { width: number; height: number },
): number {
  return Math.hypot(
    Math.max(origin.x, viewport.width - origin.x),
    Math.max(origin.y, viewport.height - origin.y),
  );
}

export function elementCenter(element: Element): RevealOrigin {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

function resolvesTo(theme: ThemeName, systemIsDark: boolean) {
  return theme === "system" ? (systemIsDark ? "dark" : "light") : theme;
}

// next-themes applies the class inside an effect, so wait for it before the
// browser captures the "after" snapshot.
function waitForThemeClass(theme: string) {
  return new Promise<void>((resolve) => {
    const root = document.documentElement;
    if (root.classList.contains(theme)) {
      resolve();
      return;
    }
    const observer = new MutationObserver(() => {
      if (!root.classList.contains(theme)) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    window.setTimeout(() => {
      observer.disconnect();
      resolve();
    }, 250);
  });
}

function clearReveal() {
  const root = document.documentElement;
  root.removeAttribute("data-theme-reveal");
  root.style.removeProperty("--theme-reveal-x");
  root.style.removeProperty("--theme-reveal-y");
  root.style.removeProperty("--theme-reveal-radius");
}

/**
 * Switches themes with a circular reveal from `origin`, like the Telegram app.
 * Falls back to an instant switch when the browser or motion preferences can't
 * animate, and when the resolved theme would stay the same.
 */
export function useThemeTransition() {
  const { resolvedTheme, setTheme } = useTheme();

  return useCallback(
    (theme: ThemeName, origin?: RevealOrigin) => {
      const systemIsDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const shouldAnimate =
        origin !== undefined &&
        typeof document.startViewTransition === "function" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        resolvesTo(theme, systemIsDark) !== resolvedTheme;

      if (!origin || !shouldAnimate) {
        setTheme(theme);
        return;
      }

      activeReveal?.skipTransition();

      const root = document.documentElement;
      root.style.setProperty("--theme-reveal-x", `${origin.x}px`);
      root.style.setProperty("--theme-reveal-y", `${origin.y}px`);
      root.style.setProperty(
        "--theme-reveal-radius",
        `${revealRadius(origin, { width: window.innerWidth, height: window.innerHeight })}px`,
      );
      root.setAttribute("data-theme-reveal", "");

      let transition: ViewTransition;
      try {
        transition = document.startViewTransition(async () => {
          setTheme(theme);
          await waitForThemeClass(resolvesTo(theme, systemIsDark));
        });
      } catch {
        clearReveal();
        setTheme(theme);
        return;
      }
      activeReveal = transition;

      void transition.finished
        .catch(() => {})
        .finally(() => {
          if (activeReveal !== transition) return;
          activeReveal = null;
          clearReveal();
        });
    },
    [resolvedTheme, setTheme],
  );
}
