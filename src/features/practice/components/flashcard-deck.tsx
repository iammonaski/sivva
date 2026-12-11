"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowsClockwise,
  ArrowLeft,
  Check,
  PencilSimple,
  Play,
  Plus,
  Repeat,
  Trash,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_FLASHCARDS, type FlashcardItem } from "@/features/practice/schemas/flashcards";
import { trpc } from "@/lib/trpc/client";
import { PracticeGeneratingLoader, PracticeSkeleton } from "./quiz-parts";
import { PracticeSession } from "./practice-session";

type Mode = "study" | "edit";

/** Interactive, editable flashcard deck with flip study mode and session tracking. */
export function FlashcardDeck({
  materialId,
  variant = "inline",
}: {
  materialId: string;
  variant?: "inline" | "hub";
}) {
  const utils = trpc.useUtils();
  const scope = { materialId };
  const query = trpc.practice.flashcards.useQuery(scope);
  const [mode, setMode] = useState<Mode>("study");

  // Study session state
  const [studyQueue, setStudyQueue] = useState<FlashcardItem[]>([]);
  const [reviewingMissed, setReviewingMissed] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<string[]>([]);
  const [missedCards, setMissedCards] = useState<FlashcardItem[]>([]);
  const [sessionDone, setSessionDone] = useState(false);
  const [sessionOpen, setSessionOpen] = useState(false);
  const studyToggle = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLButtonElement>(null);
  const summary = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (sessionOpen) (sessionDone ? summary.current : card.current)?.focus();
  }, [cardIndex, sessionDone, sessionOpen]);

  // Edit / add state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftFront, setDraftFront] = useState("");
  const [draftBack, setDraftBack] = useState("");
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");

  const resetStudy = (cards: FlashcardItem[], missedOnly = false) => {
    completeSession.reset();
    setStudyQueue(cards);
    setReviewingMissed(missedOnly);
    setCardIndex(0);
    setFlipped(false);
    setKnownIds([]);
    setMissedCards([]);
    setSessionDone(false);
  };

  const generate = trpc.practice.generateFlashcards.useMutation({
    onSuccess(deck) {
      utils.practice.flashcards.setData(scope, { deck });
      setMode("study");
    },
  });

  const saveCards = trpc.practice.updateFlashcards.useMutation({
    onSuccess(deck) {
      utils.practice.flashcards.setData(scope, { deck });
      setEditingId(null);
    },
  });

  const completeSession = trpc.practice.completeFlashcardSession.useMutation({
    onSuccess(deck) {
      utils.practice.flashcards.setData(scope, { deck });
    },
    onError() {
      // The server may have recorded the completion even if the response was lost.
      void utils.practice.flashcards.invalidate(scope);
    },
  });

  const deck = query.data?.deck ?? null;
  const allCards = deck?.cards ?? [];
  const currentCard = studyQueue[cardIndex];
  const busy = generate.isPending || saveCards.isPending || completeSession.isPending;

  function handleMark(known: boolean) {
    if (!currentCard || !flipped || busy || sessionDone) return;
    const nextKnown = known ? [...knownIds, currentCard.id] : knownIds;
    const nextMissed = known ? missedCards : [...missedCards, currentCard];
    setKnownIds(nextKnown);
    setMissedCards(nextMissed);

    if (cardIndex + 1 < studyQueue.length) {
      setCardIndex(cardIndex + 1);
      setFlipped(false);
      return;
    }

    setSessionDone(true);
    if (!reviewingMissed) {
      completeSession.mutate({
        materialId,
        knownCount: nextKnown.length,
        totalCount: studyQueue.length,
      });
    }
  }

  function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const front = draftFront.trim();
    const back = draftBack.trim();
    if (!editingId || !front || !back || busy) return;
    const updated = allCards.map((card) =>
      card.id === editingId ? { ...card, front, back } : card,
    );
    saveCards.mutate({ materialId, cards: updated });
  }

  function handleAddCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const front = newFront.trim();
    const back = newBack.trim();
    if (!front || !back || busy || allCards.length >= MAX_FLASHCARDS) return;
    const nextCards = [...allCards, { id: crypto.randomUUID(), front, back }];
    saveCards.mutate(
      { materialId, cards: nextCards },
      {
        onSuccess() {
          setNewFront("");
          setNewBack("");
        },
      },
    );
  }

  function handleDeleteCard(id: string) {
    if (busy) return;
    saveCards.mutate({
      materialId,
      cards: allCards.filter((card) => card.id !== id),
    });
  }

  if (query.isPending) return <PracticeSkeleton label="Loading flashcards" />;

  if (query.error && !query.data) {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-muted-foreground">
          {query.error.message}
        </p>
        <Button type="button" variant="outline" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  if (generate.isPending)
    return (
      <PracticeGeneratingLoader
        title="Creating your flashcards"
        description="Turning key concepts and definitions from your note into study cards."
        label="Generating cards"
      />
    );

  if (!deck || (!sessionOpen && allCards.length === 0)) {
    return (
      <div
        className={
          variant === "hub"
            ? "space-y-5 rounded-xl border border-border bg-surface p-5 sm:p-6"
            : "space-y-4"
        }
      >
        <div className="space-y-1">
          {variant === "hub" && <h3 className="text-lg font-medium tracking-tight">Flashcards</h3>}
          <p className="text-sm leading-6 text-muted-foreground">
            Generate editable flashcards from your key concepts and terms, or add your own cards.
          </p>
        </div>
        {generate.error && (
          <p role="alert" className="text-sm text-muted-foreground">
            {generate.error.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            disabled={busy}
            onClick={() => generate.mutate({ materialId, regenerate: true })}
          >
            Generate flashcards
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setMode("edit")}>
            <Plus aria-hidden="true" />
            Create card manually
          </Button>
        </div>
        {mode === "edit" && (
          <AddCardForm
            front={newFront}
            back={newBack}
            busy={busy}
            onFront={setNewFront}
            onBack={setNewBack}
            onSubmit={handleAddCard}
            error={saveCards.error?.message}
          />
        )}
      </div>
    );
  }

  const isHub = variant === "hub";
  const lastPercent =
    deck.lastKnownCount !== null && deck.lastTotalCount
      ? Math.round((deck.lastKnownCount / deck.lastTotalCount) * 100)
      : null;

  return (
    <div className="space-y-5">
      {(!isHub || mode === "edit") && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm text-muted-foreground">
            <span>
              {allCards.length} {allCards.length === 1 ? "card" : "cards"}
            </span>
            {deck.completedSessions > 0 &&
              deck.lastKnownCount !== null &&
              deck.lastTotalCount !== null && (
                <span className="block">
                  {deck.completedSessions} {deck.completedSessions === 1 ? "session" : "sessions"}{" "}
                  completed.
                  {` Last session: ${deck.lastKnownCount} of ${deck.lastTotalCount} known.`}
                </span>
              )}
          </div>
          <div className="flex flex-wrap gap-2">
            {isHub ? (
              <Button
                ref={studyToggle}
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMode("study")}
              >
                <ArrowLeft aria-hidden="true" />
                Back to deck
              </Button>
            ) : (
              <>
                <Button
                  ref={studyToggle}
                  type="button"
                  variant={mode === "study" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setMode("study")}
                >
                  Study
                </Button>
                <Button
                  type="button"
                  variant={mode === "edit" ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setMode("edit")}
                >
                  <PencilSimple aria-hidden="true" />
                  Edit cards
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => generate.mutate({ materialId, regenerate: true })}
            >
              <ArrowsClockwise aria-hidden="true" />
              Regenerate
            </Button>
          </div>
        </div>
      )}

      {generate.error && (
        <p role="alert" className="text-sm text-muted-foreground">
          {generate.error.message}
        </p>
      )}
      {saveCards.error && (
        <p role="alert" className="text-sm text-muted-foreground">
          {saveCards.error.message}
        </p>
      )}

      {mode === "study" && !isHub && (
        <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
          <Button
            disabled={busy || !allCards.length}
            onClick={() => {
              resetStudy(allCards);
              setSessionOpen(true);
            }}
          >
            Start flashcards
          </Button>
        </div>
      )}

      {mode === "study" && isHub && (
        <div className="space-y-6 sm:space-y-7">
          <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between lg:min-h-[102px]">
            <div className="min-w-0 space-y-1.5">
              <h2 className="text-2xl font-medium tracking-tight sm:text-[32px] sm:leading-10">
                Flashcard deck
              </h2>
              <p className="text-sm leading-6 text-muted-foreground">
                {allCards.length} {allCards.length === 1 ? "card" : "cards"} · Recall each answer
                before flipping, then repeat missed cards.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:shrink-0 sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                ref={studyToggle}
                disabled={busy || !allCards.length}
                className="w-full sm:w-auto"
                onClick={() => {
                  resetStudy(allCards);
                  setSessionOpen(true);
                }}
              >
                <Play weight="fill" aria-hidden="true" />
                Start flashcards
              </Button>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setMode("edit")}
                >
                  <PencilSimple aria-hidden="true" />
                  Edit cards
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => generate.mutate({ materialId, regenerate: true })}
                >
                  <ArrowsClockwise aria-hidden="true" />
                  Regenerate
                </Button>
              </div>
            </div>
          </div>

          {allCards[0] && (
            <div className="rounded-xl border border-border bg-surface p-5 text-center sm:p-8">
              <span className="block text-xs font-medium text-muted-foreground">
                Preview · Card 1 of {allCards.length}
              </span>
              <p className="mx-auto mt-3 max-w-prose text-base leading-7 font-medium wrap-anywhere sm:text-lg">
                {allCards[0].front}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface px-4 py-4">
              <span className="block text-xs text-muted-foreground">Cards</span>
              <span className="mt-1 block text-2xl font-medium tracking-tight tabular-nums">
                {allCards.length}
                <span className="text-sm font-normal text-muted-foreground">/{MAX_FLASHCARDS}</span>
              </span>
            </div>
            <div className="rounded-xl border border-border bg-surface px-4 py-4">
              <span className="block text-xs text-muted-foreground">Sessions</span>
              <span className="mt-1 block text-2xl font-medium tracking-tight tabular-nums">
                {deck.completedSessions}
              </span>
            </div>
            <div className="col-span-2 rounded-xl border border-border bg-surface px-4 py-4 sm:col-span-1">
              <span className="block text-xs text-muted-foreground">Last session</span>
              {lastPercent !== null &&
              deck.lastKnownCount !== null &&
              deck.lastTotalCount !== null ? (
                <div className="mt-1.5 space-y-1.5">
                  <span className="block text-sm font-medium tabular-nums">
                    {deck.lastKnownCount}/{deck.lastTotalCount} known ({lastPercent}%)
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${lastPercent}%` }}
                    />
                  </div>
                </div>
              ) : (
                <span className="mt-1 block text-sm text-muted-foreground">Not started</span>
              )}
            </div>
          </div>
        </div>
      )}
      {mode === "study" ? (
        sessionOpen ? (
          <PracticeSession
            title="Flashcards"
            description="Try recalling the answer before you reveal it."
            onExit={() => setSessionOpen(false)}
            busy={busy}
            confirmOnExit={!sessionDone || completeSession.isError}
            initialFocusRef={card}
            returnFocusRef={studyToggle}
            headerMeta={
              !sessionDone && studyQueue.length > 0 ? (
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {cardIndex + 1} / {studyQueue.length}
                </span>
              ) : null
            }
            topProgress={
              !sessionDone && studyQueue.length > 0 ? (
                <div className="h-1 w-full bg-muted" aria-hidden="true">
                  <div
                    className="h-full bg-primary transition-[width] duration-200 ease-[var(--ease-out)]"
                    style={{
                      width: `${Math.round(((cardIndex + 1) / studyQueue.length) * 100)}%`,
                    }}
                  />
                </div>
              ) : null
            }
            footer={
              !sessionDone && currentCard ? (
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={flipped ? "shrink-0" : "w-full sm:w-auto"}
                    onClick={() => setFlipped((prev) => !prev)}
                  >
                    <Repeat className="sm:hidden" aria-hidden="true" />
                    <span className={flipped ? "hidden sm:inline" : ""}>
                      {flipped ? "Show prompt" : "Show answer"}
                    </span>
                  </Button>
                  {flipped && (
                    <div className="flex flex-1 items-center justify-end gap-2 sm:flex-none">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy}
                        className="flex-1 sm:flex-none"
                        onClick={() => handleMark(false)}
                      >
                        Review again
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        className="flex-1 sm:flex-none"
                        onClick={() => handleMark(true)}
                      >
                        <Check aria-hidden="true" />
                        Got it
                      </Button>
                    </div>
                  )}
                </div>
              ) : null
            }
          >
            {sessionDone ? (
              <div className="space-y-4 rounded-xl border border-border bg-accent/40 p-5 sm:p-6">
                <h3 ref={summary} tabIndex={-1} className="text-lg font-medium">
                  Session complete: {knownIds.length} of {studyQueue.length} known
                </h3>
                {completeSession.isPending && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Saving your session…
                  </p>
                )}
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => setSessionOpen(false)}
                  >
                    Back to deck
                  </Button>
                  {missedCards.length > 0 && (
                    <Button
                      type="button"
                      disabled={busy}
                      onClick={() => resetStudy(missedCards, true)}
                    >
                      <Repeat aria-hidden="true" />
                      Practice missed cards ({missedCards.length})
                    </Button>
                  )}
                  <Button
                    type="button"
                    disabled={busy || !allCards.length}
                    variant={missedCards.length > 0 ? "outline" : "default"}
                    onClick={() => resetStudy(allCards)}
                  >
                    Study all again
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setSessionOpen(false);
                      setMode("edit");
                    }}
                  >
                    Edit cards
                  </Button>
                </div>
                {completeSession.error && (
                  <p role="alert" className="text-sm text-muted-foreground">
                    We couldn’t confirm that this session was saved. Check the latest session count
                    on your deck.
                  </p>
                )}
              </div>
            ) : currentCard ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-xs font-medium tracking-wide text-primary uppercase">
                    Card {cardIndex + 1} of {studyQueue.length}
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                    {flipped ? "Answer" : "Prompt"}
                  </span>
                </div>
                <button
                  ref={card}
                  type="button"
                  onClick={() => setFlipped((prev) => !prev)}
                  aria-pressed={flipped}
                  className={`flex min-h-64 w-full flex-col items-center justify-center rounded-2xl border p-6 text-center transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none sm:min-h-80 ${flipped ? "border-primary/30 bg-accent/65" : "border-border bg-surface"}`}
                >
                  <span className="mb-2 text-xs font-medium text-muted-foreground">
                    {flipped ? "Back · Tap to show prompt" : "Front · Tap to reveal answer"}
                  </span>
                  <span className="max-w-prose text-base leading-7 font-medium wrap-anywhere sm:text-lg">
                    {flipped ? currentCard.back : currentCard.front}
                  </span>
                </button>
              </div>
            ) : null}
          </PracticeSession>
        ) : null
      ) : (
        <div className="space-y-5">
          <ul className="divide-y divide-border border-y border-border">
            {allCards.map((card, index) => (
              <li key={card.id} className="py-4">
                {editingId === card.id ? (
                  <form onSubmit={handleSaveEdit} className="space-y-3">
                    <div className="space-y-1.5">
                      <label htmlFor={`card-front-${card.id}`} className="text-xs font-medium">
                        Front
                      </label>
                      <Input
                        id={`card-front-${card.id}`}
                        value={draftFront}
                        onChange={(e) => setDraftFront(e.target.value)}
                        maxLength={200}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor={`card-back-${card.id}`} className="text-xs font-medium">
                        Back
                      </label>
                      <textarea
                        id={`card-back-${card.id}`}
                        value={draftBack}
                        onChange={(e) => setDraftBack(e.target.value)}
                        maxLength={500}
                        rows={3}
                        required
                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={busy}>
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-medium wrap-anywhere">
                        {index + 1}. {card.front}
                      </p>
                      <p className="text-sm leading-6 wrap-anywhere text-muted-foreground">
                        {card.back}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit card ${index + 1}`}
                        onClick={() => {
                          setEditingId(card.id);
                          setDraftFront(card.front);
                          setDraftBack(card.back);
                        }}
                      >
                        <PencilSimple aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete card ${index + 1}`}
                        disabled={busy}
                        onClick={() => handleDeleteCard(card.id)}
                      >
                        <Trash aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>

          {allCards.length < MAX_FLASHCARDS && (
            <AddCardForm
              front={newFront}
              back={newBack}
              busy={busy}
              onFront={setNewFront}
              onBack={setNewBack}
              onSubmit={handleAddCard}
            />
          )}
        </div>
      )}
    </div>
  );
}

function AddCardForm({
  front,
  back,
  busy,
  error,
  onFront,
  onBack,
  onSubmit,
}: {
  front: string;
  back: string;
  busy: boolean;
  error?: string | null;
  onFront: (value: string) => void;
  onBack: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-lg border border-border p-4">
      <h4 className="text-sm font-medium">Add a flashcard</h4>
      <div className="space-y-1.5">
        <label htmlFor="new-flashcard-front" className="text-xs font-medium">
          Front (term or question)
        </label>
        <Input
          id="new-flashcard-front"
          value={front}
          onChange={(e) => onFront(e.target.value)}
          placeholder="e.g. Photosynthesis"
          maxLength={200}
          required
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="new-flashcard-back" className="text-xs font-medium">
          Back (definition or answer)
        </label>
        <textarea
          id="new-flashcard-back"
          value={back}
          onChange={(e) => onBack(e.target.value)}
          placeholder="Process by which plants convert light energy into chemical energy."
          maxLength={500}
          rows={2}
          required
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm leading-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-muted-foreground">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" disabled={busy || !front.trim() || !back.trim()}>
        <Plus aria-hidden="true" />
        Add card
      </Button>
    </form>
  );
}
