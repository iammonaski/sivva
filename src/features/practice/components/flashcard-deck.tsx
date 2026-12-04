"use client";

import { useState, type FormEvent } from "react";
import { ArrowsClockwise, Check, PencilSimple, Plus, Repeat, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MAX_FLASHCARDS, type FlashcardItem } from "@/features/practice/schemas/flashcards";
import { trpc } from "@/lib/trpc/client";
import { PracticeSkeleton } from "./quiz-parts";

type Mode = "study" | "edit";

/** Interactive, editable flashcard deck with flip study mode and session tracking. */
export function FlashcardDeck({ materialId }: { materialId: string }) {
  const utils = trpc.useUtils();
  const scope = { materialId };
  const query = trpc.practice.flashcards.useQuery(scope);
  const [mode, setMode] = useState<Mode>("study");

  // Study session state
  const [studyQueue, setStudyQueue] = useState<FlashcardItem[] | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownIds, setKnownIds] = useState<string[]>([]);
  const [missedCards, setMissedCards] = useState<FlashcardItem[]>([]);
  const [sessionDone, setSessionDone] = useState(false);

  // Edit / add state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftFront, setDraftFront] = useState("");
  const [draftBack, setDraftBack] = useState("");
  const [newFront, setNewFront] = useState("");
  const [newBack, setNewBack] = useState("");

  const resetStudy = (cards?: FlashcardItem[]) => {
    setStudyQueue(cards ?? null);
    setCardIndex(0);
    setFlipped(false);
    setKnownIds([]);
    setMissedCards([]);
    setSessionDone(false);
  };

  const generate = trpc.practice.generateFlashcards.useMutation({
    onSuccess(deck) {
      utils.practice.flashcards.setData(scope, { deck });
      resetStudy();
      setMode("study");
    },
  });

  const saveCards = trpc.practice.updateFlashcards.useMutation({
    onSuccess(deck) {
      utils.practice.flashcards.setData(scope, { deck });
      setEditingId(null);
      resetStudy();
    },
  });

  const completeSession = trpc.practice.completeFlashcardSession.useMutation({
    onSuccess(deck) {
      utils.practice.flashcards.setData(scope, { deck });
    },
  });

  const deck = query.data?.deck ?? null;
  const allCards = deck?.cards ?? [];
  const activeCards = studyQueue ?? allCards;
  const currentCard = activeCards[cardIndex];
  const busy = generate.isPending || saveCards.isPending || completeSession.isPending;

  function handleMark(known: boolean) {
    if (!currentCard) return;
    const nextKnown = known ? [...knownIds, currentCard.id] : knownIds;
    const nextMissed = known ? missedCards : [...missedCards, currentCard];
    setKnownIds(nextKnown);
    setMissedCards(nextMissed);

    if (cardIndex + 1 < activeCards.length) {
      setCardIndex(cardIndex + 1);
      setFlipped(false);
      return;
    }

    setSessionDone(true);
    if (!studyQueue && allCards.length > 0) {
      completeSession.mutate({
        materialId,
        knownCount: nextKnown.length,
        totalCount: activeCards.length,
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

  if (query.error) {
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

  if (generate.isPending) return <PracticeSkeleton label="Generating flashcards" />;

  if (!deck || allCards.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-muted-foreground">
          Generate editable flashcards from your key concepts and terms, or add your own cards.
        </p>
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

  return (
    <div className="space-y-5">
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
          <Button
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

      {mode === "study" ? (
        sessionDone ? (
          <div className="space-y-4 rounded-lg border border-border bg-accent/40 p-5">
            <p role="status" className="text-base font-medium text-accent-foreground">
              Session complete: {knownIds.length} of {activeCards.length} known
            </p>
            <div className="flex flex-wrap gap-2">
              {missedCards.length > 0 && (
                <Button type="button" onClick={() => resetStudy(missedCards)}>
                  <Repeat aria-hidden="true" />
                  Practice missed cards ({missedCards.length})
                </Button>
              )}
              <Button
                type="button"
                variant={missedCards.length > 0 ? "outline" : "default"}
                onClick={() => resetStudy()}
              >
                Study all again
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMode("edit")}>
                Edit cards
              </Button>
            </div>
          </div>
        ) : currentCard ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Card {cardIndex + 1} of {activeCards.length}
              </span>
              <span>{flipped ? "Answer" : "Prompt"}</span>
            </div>
            <button
              type="button"
              onClick={() => setFlipped((prev) => !prev)}
              aria-pressed={flipped}
              className="flex min-h-44 w-full flex-col items-center justify-center rounded-xl border border-border bg-card p-6 text-center transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="mb-2 text-xs font-medium text-muted-foreground">
                {flipped ? "Back · Click to flip" : "Front · Click to reveal answer"}
              </span>
              <span className="max-w-prose text-base leading-7 font-medium wrap-anywhere sm:text-lg">
                {flipped ? currentCard.back : currentCard.front}
              </span>
            </button>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" onClick={() => setFlipped((prev) => !prev)}>
                {flipped ? "Show prompt" : "Show answer"}
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => handleMark(false)}
                >
                  Review again
                </Button>
                <Button type="button" disabled={busy} onClick={() => handleMark(true)}>
                  <Check aria-hidden="true" />
                  Got it
                </Button>
              </div>
            </div>
          </div>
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
