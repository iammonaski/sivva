import { describe, expect, it } from "vitest";
import { conversationHref, readStudyLocation, updateStudyLocation } from "./study-location";

describe("material workspace locations", () => {
  it("opens a copied chat link and retains the linked chat when switching views", () => {
    const chatId = "85568343-34bd-4e29-ae97-0a011adaaa25";
    const url = new URL(
      conversationHref({ materialId: "one/lecture", chatId }),
      "https://example.test",
    );
    expect(url.pathname).toBe("/library/one%2Flecture");
    expect(readStudyLocation(url.searchParams)).toMatchObject({
      chatId,
      section: "overview",
      legacyAsk: false,
    });
    updateStudyLocation(url.searchParams, { view: "source", reference: { page: 4 } });
    expect(readStudyLocation(url.searchParams)).toMatchObject({ chatId, source: true, page: 4 });
    expect(readStudyLocation(new URLSearchParams("chat=invalid")).chatId).toBeNull();
  });
  it("changes the active chat without losing the source or notes position", () => {
    const chatId = "85568343-34bd-4e29-ae97-0a011adaaa25";
    const params = new URLSearchParams("tab=topics&topic=kinematics&view=source&page=12");
    updateStudyLocation(params, { view: "chat", chatId });
    expect(readStudyLocation(params)).toMatchObject({
      chatId,
      section: "topics",
      source: true,
      page: 12,
    });
    updateStudyLocation(params, { view: "chat", chatId: null });
    expect(readStudyLocation(params)).toMatchObject({ chatId: null, topic: "kinematics" });
  });
  it("switches between a citation and the same selected notes topic", () => {
    const params = new URLSearchParams("tab=topics&topic=kinematics");
    updateStudyLocation(params, { view: "source", reference: { page: 12 } });
    expect(readStudyLocation(params)).toMatchObject({
      source: true,
      page: 12,
      section: "topics",
      topic: "kinematics",
    });
    updateStudyLocation(params, { view: "notes" });
    expect(readStudyLocation(params)).toMatchObject({
      source: false,
      section: "topics",
      topic: "kinematics",
    });
    updateStudyLocation(params, { view: "source" });
    expect(readStudyLocation(params).page).toBe(12);
  });

  it("changes source references without carrying an old page or heading across", () => {
    const params = new URLSearchParams("view=source&page=12");
    updateStudyLocation(params, { view: "source", reference: { heading: "A & B" } });
    expect(readStudyLocation(params)).toMatchObject({ source: true, page: 1, heading: "A & B" });
    updateStudyLocation(params, { view: "source", reference: { page: 2 } });
    expect(readStudyLocation(params)).toMatchObject({ source: true, page: 2, heading: null });
  });

  it("reads old tutor links as overview plus tutor and handles invalid locations", () => {
    expect(readStudyLocation(new URLSearchParams("tab=ask"))).toMatchObject({
      section: "overview",
      legacyAsk: true,
    });
    expect(
      readStudyLocation(new URLSearchParams("tab=other&view=source&page=-2&topic=ignored")),
    ).toMatchObject({
      section: "overview",
      source: true,
      page: 1,
      topic: null,
    });
  });

  it("opens Resources for the current topic without reusing it in other sections", () => {
    const params = new URLSearchParams("view=source&tab=topics&topic=one");
    updateStudyLocation(params, { view: "notes", section: "resources", topic: "one" });
    expect(readStudyLocation(params)).toMatchObject({
      source: false,
      section: "resources",
      topic: "one",
    });
    updateStudyLocation(params, { view: "notes", section: "overview" });
    expect(params.toString()).toBe("");
  });

  it("reads and updates the Practice section", () => {
    const params = new URLSearchParams("tab=topics&topic=one");
    updateStudyLocation(params, { view: "notes", section: "practice" });
    expect(readStudyLocation(params)).toMatchObject({
      source: false,
      section: "practice",
      topic: null,
    });
  });
});
