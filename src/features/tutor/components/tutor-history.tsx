"use client";

import { useRef, useState } from "react";
import {
  CaretDown,
  ChatCircle,
  Check,
  DotsThree,
  LinkSimple,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { Popover } from "radix-ui";
import { LogoMark } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { conversationHref } from "@/features/materials/client/study-location";
import { cn } from "@/lib/utils";

type Chat = { id: string; title: string | null; updatedAt: Date };
const chatTitle = (chat: Chat) => chat.title?.trim() || "Untitled chat";

function shortAge(date: Date) {
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86_400_000));
  if (days < 1) return "Today";
  if (days < 7) return `${days}d`;
  if (days < 30) return `${Math.floor(days / 7)}w`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function TutorHistory({
  materialId,
  activeId,
  title,
  titleId,
  chats,
  loading,
  failed,
  disabled,
  onRetry,
  onSelect,
}: {
  materialId: string;
  activeId: string | null;
  title: string;
  titleId: string;
  chats?: Chat[];
  loading: boolean;
  failed: boolean;
  disabled: boolean;
  onRetry: () => void;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const [menuContainer, setMenuContainer] = useState<HTMLDivElement | null>(null);
  const filter = query.trim().toLocaleLowerCase();
  const visibleChats = chats?.filter((chat) =>
    chatTitle(chat).toLocaleLowerCase().includes(filter),
  );

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) {
      setSearching(false);
      setQuery("");
    }
  }

  function openChat(id: string) {
    onSelect(id);
    changeOpen(false);
  }

  async function copyLink(chatId: string) {
    try {
      const url = new URL(conversationHref({ materialId, chatId }), window.location.origin);
      await navigator.clipboard.writeText(url.href);
      toast.success("Chat link copied", { description: "Only you can open this conversation." });
    } catch {
      toast.error("Couldn’t copy the chat link");
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Anchor asChild>
        <div className="flex min-w-0 flex-1 items-center">
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="group h-9 max-w-full min-w-0 shrink justify-start gap-2 rounded-lg px-1.5 text-foreground hover:bg-muted data-[state=open]:bg-muted"
              aria-label="Conversation history"
              title="Conversation history"
              disabled={disabled}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-primary">
                <LogoMark className="size-4" />
              </span>
              <span id={titleId} className="min-w-0 truncate text-sm font-medium">
                {title}
              </span>
              <CaretDown
                className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-150 ease-[var(--ease-out)] group-data-[state=open]:rotate-180"
                aria-hidden="true"
              />
            </Button>
          </Popover.Trigger>
        </div>
      </Popover.Anchor>
      <Popover.Content
        sideOffset={6}
        align="start"
        collisionPadding={12}
        aria-label="Conversation history"
        className="z-40 w-[min(20.5rem,calc(100vw-1.5rem))] origin-(--radix-popover-content-transform-origin) rounded-lg border border-border bg-popover text-popover-foreground shadow-sm data-[state=closed]:animate-[popover-out_140ms_var(--ease-out)_both] data-[state=open]:animate-[popover-in_180ms_var(--ease-out)_both] motion-reduce:data-[state=closed]:animate-[fade-out_140ms_var(--ease-out)_both] motion-reduce:data-[state=open]:animate-[fade-in_180ms_var(--ease-out)_both]"
      >
        <div className="flex items-center justify-between gap-2 px-3 pt-2 pb-1">
          {searching ? (
            <Input
              ref={search}
              type="search"
              aria-label="Search conversations"
              placeholder="Search chats…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="border-border bg-background"
            />
          ) : (
            <p className="pl-0.5 text-xs text-muted-foreground">Recent chats</p>
          )}
          {!searching && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Search conversations"
              title="Search conversations"
              className="text-muted-foreground"
              onClick={() => {
                setSearching(true);
                requestAnimationFrame(() => search.current?.focus());
              }}
            >
              <MagnifyingGlass aria-hidden="true" />
            </Button>
          )}
        </div>
        <div className="max-h-[min(20rem,45dvh)] overflow-y-auto overscroll-contain px-1.5 pb-1.5">
          {loading ? (
            <div
              aria-busy="true"
              aria-label="Loading conversations"
              className="space-y-3 px-2 py-3"
            >
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : failed ? (
            <div className="flex flex-wrap items-center justify-between gap-1 px-2 py-1">
              <p className="text-sm text-muted-foreground">Chat history couldn’t load.</p>
              <Button type="button" size="sm" variant="ghost" onClick={onRetry}>
                Retry
              </Button>
            </div>
          ) : visibleChats?.length ? (
            <ul aria-label="Recent chats" className="space-y-0.5">
              {visibleChats.map((chat) => (
                <li
                  key={chat.id}
                  className={cn(
                    "group/chat relative flex min-w-0 items-center rounded-sm focus-within:bg-muted hover:bg-muted has-[[data-state=open]]:bg-muted",
                    activeId === chat.id && "bg-muted",
                  )}
                >
                  <button
                    type="button"
                    aria-current={activeId === chat.id ? "true" : undefined}
                    onClick={() => openChat(chat.id)}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-sm py-1.5 pr-1 pl-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:min-h-9"
                  >
                    {activeId === chat.id ? (
                      <Check
                        className="size-[18px] shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChatCircle
                        className="size-[18px] shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        activeId === chat.id && "font-medium",
                      )}
                      title={chatTitle(chat)}
                    >
                      {chatTitle(chat)}
                    </span>
                    <time
                      dateTime={chat.updatedAt.toISOString()}
                      className="shrink-0 text-xs whitespace-nowrap text-muted-foreground"
                    >
                      {shortAge(chat.updatedAt)}
                    </time>
                  </button>
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Options for ${chatTitle(chat)}`}
                        title="Chat options"
                        className="mr-0.5 text-muted-foreground hover:bg-border data-[state=open]:bg-border data-[state=open]:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:group-focus-within/chat:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover/chat:opacity-100"
                      >
                        <DotsThree className="size-[18px]" weight="bold" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      portalContainer={menuContainer}
                      align="end"
                      collisionPadding={12}
                      className="w-48"
                    >
                      <DropdownMenuItem onSelect={() => void copyLink(chat.id)}>
                        <LinkSimple aria-hidden="true" />
                        Copy link
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => openChat(chat.id)}>
                        <ChatCircle aria-hidden="true" />
                        Open chat
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <div className="px-2.5 py-1 text-xs leading-5 text-muted-foreground">
                        Updated{" "}
                        {chat.updatedAt.toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                        })}
                      </div>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2.5 py-3 text-sm text-muted-foreground">
              {filter ? "No matching chats." : "No saved conversations yet."}
            </p>
          )}
        </div>
        {/* Keep row menus within the history layer, outside its scrolling list. */}
        <div ref={setMenuContainer} />
      </Popover.Content>
    </Popover.Root>
  );
}
