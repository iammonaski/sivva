import { z } from "zod";
import { studyTabSchema } from "../schemas/material";

const notesSection = studyTabSchema.exclude(["ask"]);
const topicId = z.string().min(1).max(200);
const sourceHeading = z.string().min(1).max(500);
const conversationId = z.uuid();

export function conversationHref({ materialId, chatId }: { materialId: string; chatId: string }) {
  return `/library/${encodeURIComponent(materialId)}?${new URLSearchParams({ chat: chatId })}`;
}

export type NotesSection = z.infer<typeof notesSection>;
export type SourceReference = { page?: number; heading?: string };

export function readStudyLocation(params: Pick<URLSearchParams, "get">) {
  const legacyAsk = params.get("tab") === "ask";
  const section = notesSection.catch("overview").parse(params.get("tab"));
  const source = params.get("view") === "source";
  const rawPage = params.get("page");
  const page = rawPage && /^\d{1,4}$/.test(rawPage) ? Math.max(1, Number(rawPage)) : 1;
  return {
    legacyAsk,
    section,
    source,
    page,
    chatId: conversationId.safeParse(params.get("chat")).data ?? null,
    heading: sourceHeading.safeParse(params.get("heading")).data ?? null,
    topic:
      section === "topics" || section === "resources"
        ? (topicId.safeParse(params.get("topic")).data ?? null)
        : null,
  };
}

export function updateStudyLocation(
  params: URLSearchParams,
  change:
    | { view: "notes"; section?: NotesSection; topic?: string }
    | { view: "source"; reference?: SourceReference }
    | { view: "chat"; chatId: string | null },
) {
  if (change.view === "chat") {
    if (change.chatId) params.set("chat", change.chatId);
    else params.delete("chat");
  } else if (change.view === "source") {
    params.set("view", "source");
    if (change.reference) {
      params.delete("page");
      params.delete("heading");
      if (
        change.reference.page &&
        Number.isSafeInteger(change.reference.page) &&
        change.reference.page > 0
      ) {
        params.set("page", String(change.reference.page));
      }
      const heading = sourceHeading.safeParse(change.reference.heading);
      if (heading.success) params.set("heading", heading.data);
    }
  } else {
    params.delete("view");
    if (change.section) {
      if (change.section === "overview") params.delete("tab");
      else params.set("tab", change.section);
      if (change.topic) params.set("topic", change.topic);
      else params.delete("topic");
    }
  }
  return params;
}
