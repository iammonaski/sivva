"use client";

import { useState, type ReactNode } from "react";
import { Cards, ListChecks, ListNumbers } from "@phosphor-icons/react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

const modes = {
  document: { label: "Document quiz", icon: ListChecks },
  topic: { label: "Topic quiz", icon: ListNumbers },
  flashcards: { label: "Flashcards", icon: Cards },
};

type Mode = keyof typeof modes;

export function PracticeTabs({
  panels,
  defaultValue = "document",
  panelClassName,
}: {
  panels: { mode: Mode; content: ReactNode }[];
  defaultValue?: Mode;
  panelClassName?: string;
}) {
  // Mount on first visit, then keep the panel so switching tabs doesn't discard work.
  const [visited, setVisited] = useState(() => new Set<string>([defaultValue]));

  return (
    <Tabs
      defaultValue={defaultValue}
      activationMode="manual"
      onValueChange={(mode) =>
        setVisited((previous) => (previous.has(mode) ? previous : new Set([...previous, mode])))
      }
      className="min-w-0 gap-4"
    >
      <TabsList
        aria-label="Practice mode"
        variant="line"
        className="w-full justify-start border-b border-border p-0 group-data-[orientation=horizontal]/tabs:h-11"
      >
        {panels.map(({ mode }) => {
          const { label, icon: Icon } = modes[mode];
          return (
            <TabsTrigger
              key={mode}
              value={mode}
              className="flex-none px-2 text-xs group-data-[orientation=horizontal]/tabs:after:bottom-0 sm:px-3 sm:text-sm [&_svg]:hidden sm:[&_svg]:inline"
            >
              <Icon aria-hidden="true" />
              {label}
            </TabsTrigger>
          );
        })}
      </TabsList>
      {panels.map(({ mode, content }) => (
        <TabsContent
          key={mode}
          value={mode}
          forceMount={visited.has(mode) ? true : undefined}
          className={cn(
            "min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring data-[state=inactive]:hidden",
            panelClassName,
          )}
        >
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
