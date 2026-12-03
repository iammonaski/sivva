import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { conversations, materials } from "@/lib/db/schema";
import type { ConversationMessage } from "@/lib/db/schema/conversations";
import { streamTutorAnswer } from "@/lib/ai/gemini-tutor";
import { getStudyGuide } from "@/features/analysis/services/analysis-service";
import { TutorError } from "../tutor-error";
import {
  citationSchema,
  messagesSchema,
  tutorAnswerSchema,
  tutorRequestSchema,
  type RetrievedSource,
  type TutorAnswer,
  type TutorEvent,
} from "../schemas/tutor";
import {
  retrieveDocumentSources,
  requireTutorMaterial,
  retrieveSources,
} from "./retrieval-service";
import { isDocumentWideStarter } from "../schemas/tutor-starters";

type CompletedTurn = Extract<TutorEvent, { type: "done" }>;

function findCompletedTurn({
  messages,
  id,
  turnId,
  question,
}: {
  messages: ReturnType<typeof messagesSchema.parse>;
  id: string;
  turnId: string;
  question: string;
}): CompletedTurn | undefined {
  const index = messages.findIndex((message) => message.role === "user" && message.id === turnId);
  if (index === -1) return;
  const answer = messages[index + 1];
  if (messages[index].content !== question || answer?.role !== "assistant") {
    throw new TutorError("INVALID_INPUT", "This turn ID was already used for another question.");
  }
  return { type: "done", conversationId: id, message: answer };
}

async function* replayTurn(turn: CompletedTurn): AsyncGenerator<TutorEvent> {
  yield turn;
}

export function validateTutorAnswer({
  answer,
  sources,
}: {
  answer: TutorAnswer;
  sources: RetrievedSource[];
}) {
  const parsed = tutorAnswerSchema.safeParse(answer);
  if (!parsed.success)
    throw new TutorError(
      "INVALID_OUTPUT",
      "The tutor returned an invalid answer. Please try again.",
    );
  const ids = parsed.data.sourceIds;
  const markers = [
    ...new Set([...parsed.data.answer.matchAll(/\[(S\d+)\]/g)].map((match) => match[1])),
  ];
  if (
    new Set(ids).size !== ids.length ||
    ids.some((id) => !sources[Number(id.slice(1)) - 1]) ||
    markers.length !== ids.length ||
    markers.some((id) => !ids.includes(id)) ||
    (parsed.data.grounding === "source-grounded" ? ids.length === 0 : ids.length !== 0)
  ) {
    throw new TutorError(
      "INVALID_OUTPUT",
      "The tutor returned invalid source references. Please try again.",
    );
  }
  return ids.map((sourceId) => {
    const source = sources[Number(sourceId.slice(1)) - 1];
    return citationSchema.parse({
      sourceId,
      chunkId: source.chunkId,
      text: source.content,
      ...(source.pageNumber !== null ? { pageNumber: source.pageNumber } : {}),
      ...(source.sectionHeading !== null ? { sectionHeading: source.sectionHeading } : {}),
    });
  });
}

export async function listConversations(input: { materialId: string; userId: string }) {
  await requireTutorMaterial(input);
  return db
    .select({
      id: conversations.id,
      title: conversations.title,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .innerJoin(materials, eq(conversations.materialId, materials.id))
    .where(
      and(
        eq(materials.id, input.materialId),
        eq(materials.userId, input.userId),
        eq(conversations.userId, input.userId),
      ),
    )
    .orderBy(desc(conversations.updatedAt));
}

export async function getConversation({
  materialId,
  userId,
  conversationId,
}: {
  materialId: string;
  userId: string;
  conversationId: string;
}) {
  await requireTutorMaterial({ materialId, userId });
  const conversation = await findConversation({ materialId, userId, conversationId });
  if (!conversation) throw new TutorError("NOT_FOUND", "Conversation not found or access denied.");
  return conversation;
}

async function findConversation({
  materialId,
  userId,
  conversationId,
}: {
  materialId: string;
  userId: string;
  conversationId: string;
}) {
  const [conversation] = await db
    .select({
      id: conversations.id,
      title: conversations.title,
      messages: conversations.messages,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .innerJoin(materials, eq(conversations.materialId, materials.id))
    .where(
      and(
        eq(materials.id, materialId),
        eq(materials.userId, userId),
        eq(conversations.userId, userId),
        eq(conversations.id, conversationId),
      ),
    )
    .limit(1);
  if (!conversation) return;
  const parsed = messagesSchema.safeParse(conversation.messages);
  if (!parsed.success)
    throw new TutorError("PERSISTENCE_ERROR", "The conversation could not be read.");
  return { ...conversation, messages: parsed.data };
}

function promptHistory(messages: ConversationMessage[]) {
  const history: ConversationMessage[] = [];
  let characters = 0;
  // Bound history without truncating a message or splitting a completed exchange.
  for (let index = messages.length - 2; index >= Math.max(0, messages.length - 6); index -= 2) {
    const pair = messages.slice(index, index + 2);
    characters += pair.reduce((sum, message) => sum + message.content.length, 0);
    if (characters > 12_000) break;
    history.unshift(...pair);
  }
  return history;
}

export async function prepareTutorTurn({
  materialId,
  userId,
  question,
  conversationId,
  turnId,
  signal,
}: {
  materialId: string;
  userId: string;
  question: string;
  conversationId?: string;
  turnId?: string;
  signal: AbortSignal;
}): Promise<AsyncGenerator<TutorEvent>> {
  const parsed = tutorRequestSchema.safeParse({ question, conversationId, turnId });
  if (!parsed.success)
    throw new TutorError("INVALID_INPUT", "Enter a question of 1–2,000 characters and valid IDs.");
  question = parsed.data.question;
  const requestId = parsed.data.turnId ?? crypto.randomUUID();
  // The first turn also names its conversation, so replay can find it even if
  // the original client never received a conversation ID.
  const id = parsed.data.conversationId ?? requestId;
  await requireTutorMaterial({ materialId, userId });
  const existing = await findConversation({ materialId, userId, conversationId: id });
  if (parsed.data.conversationId && !existing)
    throw new TutorError("NOT_FOUND", "Conversation not found or access denied.");
  const messages = existing?.messages ?? [];
  const completed = findCompletedTurn({ messages, id, turnId: requestId, question });
  if (completed) return replayTurn(completed);
  if (existing && !parsed.data.conversationId)
    throw new TutorError("INVALID_INPUT", "This turn ID was already used.");
  if (messages.length >= 100)
    throw new TutorError("CONFLICT", "This conversation is full. Start a new conversation.");
  const lastQuestion = messages.findLast((message) => message.role === "user")?.content;
  const documentWide = isDocumentWideStarter(question);
  const [sources, guide] = documentWide
    ? await Promise.all([
        retrieveDocumentSources({ materialId, userId }),
        getStudyGuide({ id: materialId, userId }),
      ])
    : [
        await retrieveSources({
          materialId,
          userId,
          question: lastQuestion ? `${question}\n${lastQuestion}` : question,
        }),
        null,
      ];
  const studyGuide = guide
    ? {
        overview: guide.overview.slice(0, 2_000),
        keyConcepts: guide.keyConcepts.slice(0, 12).map(({ term }) => term.slice(0, 120)),
        keyTerms: guide.keyTerms.slice(0, 12).map((term) => term.slice(0, 120)),
      }
    : undefined;
  if (signal.aborted) throw new TutorError("CANCELLED", "The tutor request was cancelled.");
  return completeTurn();

  async function* completeTurn(): AsyncGenerator<TutorEvent> {
    let answer: TutorAnswer = {
      answer:
        "The uploaded material does not provide enough information to answer this question. Try naming a topic or term from your notes.",
      sourceIds: [],
      grounding: "unsupported",
    };
    if (sources.length) {
      let completed = false;
      for await (const event of streamTutorAnswer({
        question,
        history: promptHistory(messages),
        sources,
        studyGuide,
        signal,
      })) {
        if (signal.aborted) throw new TutorError("CANCELLED", "The tutor request was cancelled.");
        if (event.type === "delta") yield event;
        else {
          answer = event.answer;
          completed = true;
        }
      }
      if (!completed)
        throw new TutorError(
          "INVALID_OUTPUT",
          "The tutor returned an incomplete answer. Please try again.",
        );
    } else {
      yield { type: "delta", text: answer.answer };
    }
    const citations = validateTutorAnswer({ answer, sources });
    const createdAt = new Date().toISOString();
    const assistant = {
      id: crypto.randomUUID(),
      role: "assistant" as const,
      content: answer.answer,
      citations,
      grounding: answer.grounding,
      createdAt,
    };
    const exchange = [
      { id: requestId, role: "user" as const, content: question, createdAt },
      assistant,
    ];
    const nextMessages = messagesSchema.parse([...messages, ...exchange]);
    let saved: CompletedTurn | undefined;
    try {
      saved = await db.transaction(async (tx) => {
        // No locks across provider calls. Serialize saves with deletion and other
        // turns, then reject a stale history instead of overwriting an exchange.
        const [material] = await tx
          .select({ status: materials.status })
          .from(materials)
          .where(and(eq(materials.id, materialId), eq(materials.userId, userId)))
          .for("update");
        if (!material)
          throw new TutorError(
            "NOT_FOUND",
            "The material was deleted before the answer could be saved.",
          );
        if (material.status !== "ready")
          throw new TutorError("NOT_READY", "The material is no longer ready for questions.");
        if (signal.aborted) throw new TutorError("CANCELLED", "The tutor request was cancelled.");
        const owned = and(
          eq(conversations.id, id),
          eq(conversations.materialId, materialId),
          eq(conversations.userId, userId),
        );
        const [current] = await tx
          .select({ messages: conversations.messages })
          .from(conversations)
          .where(owned)
          .for("update");
        if (current) {
          // JSONB does not preserve key order. Compare canonical histories.
          const canonical = messagesSchema.parse(current.messages);
          const completed = findCompletedTurn({
            messages: canonical,
            id,
            turnId: requestId,
            question,
          });
          if (completed) return completed;
          if (!existing || JSON.stringify(canonical) !== JSON.stringify(messages))
            throw new TutorError(
              "CONFLICT",
              "This conversation changed while answering. Try again with the latest history.",
            );
          await tx
            .update(conversations)
            .set({ messages: nextMessages, updatedAt: new Date() })
            .where(owned);
        } else {
          if (existing)
            throw new TutorError("NOT_FOUND", "Conversation not found or access denied.");
          await tx.insert(conversations).values({
            id,
            materialId,
            userId,
            title: question.slice(0, 80),
            messages: nextMessages,
          });
        }
      });
    } catch (cause) {
      if (cause instanceof TutorError) throw cause;
      throw new TutorError(
        "PERSISTENCE_ERROR",
        "The answer could not be saved. Please try again.",
        { cause },
      );
    }
    yield saved ?? { type: "done", conversationId: id, message: assistant };
  }
}
