"use client";

import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

interface RotatingTextProps {
  texts: string[];
  interval?: number;
}

export function RotatingText({ texts, interval = 3200 }: RotatingTextProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const trackTexts = [...texts, texts[0] ?? ""];
  const activeText = texts[activeIndex] ?? texts[0] ?? "";

  useEffect(() => {
    if (reduceMotion || texts.length < 2) return;

    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index >= texts.length - 1 ? texts.length : index + 1));
    }, interval);

    return () => window.clearInterval(timer);
  }, [interval, reduceMotion, texts.length]);

  return (
    <>
      <span className="sr-only">study smarter</span>
      <motion.span
        aria-hidden="true"
        layout={reduceMotion ? false : "size"}
        transition={{ type: "spring", bounce: 0, duration: 0.4 }}
        className="relative inline-grid h-[1.1em] max-w-full overflow-hidden rounded-full bg-[#0f5132] px-4 align-middle font-serif font-normal tracking-normal text-white italic sm:px-5"
      >
        <span className="invisible col-start-1 row-start-1 whitespace-nowrap">{activeText}</span>
        <span className="absolute inset-0 overflow-hidden">
          <motion.span
            animate={{ y: `${-(activeIndex * (100 / trackTexts.length))}%` }}
            transition={{ type: "spring", bounce: 0, duration: 0.4 }}
            onAnimationComplete={() => {
              if (activeIndex === texts.length) setActiveIndex(0);
            }}
            className="flex flex-col items-center"
          >
            {trackTexts.map((text, index) => (
              <span
                key={`${text}-${index}`}
                className="flex h-[1.1em] w-full flex-none items-center justify-center whitespace-nowrap"
              >
                {text}
              </span>
            ))}
          </motion.span>
        </span>
      </motion.span>
    </>
  );
}
