"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

interface RotatingTextProps {
  texts: string[];
  interval?: number;
}

export function RotatingText({ texts, interval = 3200 }: RotatingTextProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const activeText = texts[activeIndex] ?? texts[0] ?? "";

  useEffect(() => {
    if (reduceMotion || texts.length < 2) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % texts.length);
    }, interval);

    return () => window.clearInterval(timer);
  }, [interval, reduceMotion, texts.length]);

  return (
    <>
      <span className="sr-only">study smarter</span>
      <span
        aria-hidden="true"
        className="inline-grid max-w-full overflow-hidden rounded-2xl bg-[#0f5132] px-4 py-[0.08em] align-middle text-white sm:px-5"
      >
        <span className="invisible col-start-1 row-start-1 whitespace-nowrap">with clarity</span>
        <AnimatePresence mode="sync" initial={false}>
          <motion.span
            key={activeText}
            initial={{ y: reduceMotion ? 0 : "35%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: reduceMotion ? 0 : "-35%", opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
            className="col-start-1 row-start-1 inline-block whitespace-nowrap"
          >
            {activeText}
          </motion.span>
        </AnimatePresence>
      </span>
    </>
  );
}
