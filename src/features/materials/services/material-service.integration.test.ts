import { gemini, resetGemini } from "../../../../mocks/gemini";
import { storage } from "../../../../mocks/storage";
import { transport } from "../../../../mocks/transport";
import { tutorProvider, resetTutorProvider } from "../../../../mocks/gemini-tutor";
import { createTutorAnswer } from "../../../../mocks/tutor-fixtures";
import { POST as tutorPOST } from "@/app/api/materials/[materialId]/tutor/stream/route";
import {
  retrieveSources,
  MAX_CONTEXT_CHARACTERS,
} from "@/features/tutor/services/retrieval-service";
import {
  getConversation,
  listConversations,
  prepareTutorTurn,
} from "@/features/tutor/services/tutor-service";
import { TutorError } from "@/features/tutor/tutor-error";
import { POST as attachmentPOST } from "@/app/api/materials/[materialId]/tutor/attachments/route";
import { GET as attachmentGET } from "@/app/api/materials/[materialId]/tutor/attachments/[attachmentId]/route";
import { createChatAttachment } from "@/features/tutor/services/attachment-service";
import { tutorRouter } from "@/server/trpc/routers/tutor-router";
import { tutorEventSchema } from "@/features/tutor/schemas/tutor";
import { tutorStarterPrompts } from "@/features/tutor/schemas/tutor-starters";
import { readTutorStream } from "@/features/tutor/client/read-tutor-stream";
import { conversations } from "@/lib/db/schema/conversations";
import { createAnalysis, createGeminiResponse } from "../../../../mocks/analysis-fixtures";
import { genai, resetGenai } from "../../../../mocks/genai";
import { createQuizQuestion } from "../../../../mocks/quiz-fixtures";
import { createCallerContext } from "../../../../mocks/trpc-context";
import {
  analyzeDocument,
  getOverview,
  getStudyGuide,
  getTopics,
} from "@/features/analysis/services/analysis-service";
import { AnalysisError } from "@/features/analysis/analysis-error";
import { analysisRouter } from "@/server/trpc/routers/analysis.router";
import { appRouter } from "@/server/trpc/routers/_app";
import { mockYouTubeResponse, youtubeFetch } from "../../../../mocks/youtube";
import { mockOpenAlexResponse, openAlexFetch } from "../../../../mocks/openalex";
import { braveFetch, mockBraveResponse } from "../../../../mocks/brave-reading";
import { getDashboardStats, searchLectures } from "@/features/dashboard/services/dashboard.service";
import { POST } from "@/app/api/materials/upload/route";
import { GET } from "@/app/api/materials/[materialId]/file/route";
import { GET as previewGET } from "@/app/api/materials/[materialId]/preview/route";
import { testAdminUrl, testDatabaseName } from "../../../../mocks/test-env";
import { createDocx, createPdf, createUploadFile } from "../../../../mocks/document-fixtures";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { and, eq, sql } from "drizzle-orm";
import { db, pool } from "@/lib/db";
import { chunks, documents, materials, studyGuides, topics, user } from "@/lib/db/schema";
import {
  createMaterial,
  deleteMaterial,
  getMaterialById,
  getMaterialDownloadUrl,
  getMaterialStatus,
  listUserMaterials,
} from "./material.service";
import { processDocument } from "@/features/documents/services/document-service";
import { MaterialError } from "../material-error";

const owner = "test-owner";
const other = "test-other";
const admin = new pg.Client({ connectionString: testAdminUrl });
let databaseCreated = false;

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${testDatabaseName}"`);
  databaseCreated = true;
  const migrations = new URL("../../../../drizzle/", import.meta.url);
  for (const name of (await readdir(migrations)).filter((file) => file.endsWith(".sql")).sort()) {
    await pool.query(await readFile(new URL(name, migrations), "utf8"));
  }
  await db.insert(user).values([
    { id: owner, name: "Test owner", email: "owner@example.invalid" },
    { id: other, name: "Test other", email: "other@example.invalid" },
  ]);
});

afterAll(async () => {
  await pool.end();
  if (databaseCreated) await admin.query(`DROP DATABASE "${testDatabaseName}"`);
  await admin.end();
});

beforeEach(async () => {
  vi.clearAllMocks();
  resetGemini();
  resetTutorProvider();
  await db.delete(materials);
});

async function uploadPdf(
  pages = ["Photosynthesis converts light into chemical energy.", "Chlorophyll absorbs light."],
) {
  const file = createUploadFile({
    buffer: createPdf({ pages }),
    name: "lecture.pdf",
    type: "application/pdf",
  });
  return createMaterial({ userId: owner, file });
}

async function processUpload(created: Awaited<ReturnType<typeof createMaterial>>, userId = owner) {
  await processDocument({ ...created, userId });
}

describe("upload and original-file HTTP handlers", () => {
  function request(origin = "http://localhost:3000") {
    const body = new FormData();
    body.append(
      "file",
      createUploadFile({
        buffer: createPdf({ pages: ["HTTP upload"] }),
        name: "http.pdf",
        type: "application/pdf",
      }),
    );
    return new Request("http://localhost:3000/api/materials/upload", {
      method: "POST",
      body,
      headers: { origin },
    });
  }

  it("returns 202 before parsing, schedules processing, and serves private owner access", async () => {
    const response = await POST(request());
    expect(response.status).toBe(202);
    const data = await response.json();
    expect(data.status).toBe("processing");
    expect(data).not.toHaveProperty("buffer");
    expect(await db.select().from(documents)).toEqual([]);
    expect(transport.after).toHaveBeenCalledTimes(1);
    await transport.after.mock.calls[0][0]();
    expect((await getMaterialStatus({ id: data.materialId, userId: owner })).status).toBe("ready");
    expect(gemini.generateDocumentAnalysis).toHaveBeenCalledWith({ rawText: "HTTP upload" });
    expect(await db.select().from(studyGuides)).toHaveLength(1);
    const original = await GET(new Request("http://localhost:3000/file"), {
      params: Promise.resolve({ materialId: data.materialId }),
    });
    expect(original.status).toBe(302);
    expect(original.headers.get("cache-control")).toBe("private, no-store");
    expect(original.headers.get("location")).toContain("example.invalid");
  });

  it("rejects cross-origin uploads before storage", async () => {
    expect((await POST(request("https://example.invalid"))).status).toBe(403);
    expect(storage.uploadOriginal).not.toHaveBeenCalled();
    expect(transport.after).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated upload and file access", async () => {
    transport.createTRPCContext.mockResolvedValueOnce({ session: null });
    expect((await POST(request())).status).toBe(401);
    transport.createTRPCContext.mockResolvedValueOnce({ session: null });
    expect(
      (
        await GET(new Request("http://localhost:3000/file"), {
          params: Promise.resolve({ materialId: "missing" }),
        })
      ).status,
    ).toBe(401);
    expect(storage.uploadOriginal).not.toHaveBeenCalled();
  });

  it("returns 404 for another user's original and malformed uploads return 400", async () => {
    const created = await uploadPdf();
    transport.createTRPCContext.mockResolvedValueOnce({ session: { user: { id: other } } });
    expect(
      (
        await GET(new Request("http://localhost:3000/file"), {
          params: Promise.resolve({ materialId: created.materialId }),
        })
      ).status,
    ).toBe(404);
    const invalid = new Request("http://localhost:3000/api/materials/upload", {
      method: "POST",
      body: "bad",
      headers: { origin: "http://localhost:3000", "content-type": "text/plain" },
    });
    expect((await POST(invalid)).status).toBe(400);
  });
});

describe("private source previews", () => {
  async function preview(materialId: string) {
    return previewGET(new Request("http://localhost:3000/preview"), {
      params: Promise.resolve({ materialId }),
    });
  }

  it("returns the original PDF without requiring extractable text", async () => {
    const created = await uploadPdf([""]);
    await processUpload(created);
    expect((await getMaterialStatus({ id: created.materialId, userId: owner })).status).toBe(
      "error",
    );
    const fetchOriginal = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(new Uint8Array(created.buffer)));
    try {
      const response = await preview(created.materialId);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/pdf");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(new Uint8Array(created.buffer));
    } finally {
      fetchOriginal.mockRestore();
    }
  });

  it("denies PDF and Word sources before accessing storage", async () => {
    const pdf = await uploadPdf();
    const docx = await createMaterial({
      userId: owner,
      file: createUploadFile({
        name: "notes.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: createDocx({
          paragraphs: [{ text: "Chapter", heading: 1 }, { text: "Source text." }],
        }),
      }),
    });
    transport.createTRPCContext.mockResolvedValueOnce({ session: null });
    expect((await preview(pdf.materialId)).status).toBe(401);
    transport.createTRPCContext.mockResolvedValueOnce({ session: { user: { id: other } } });
    expect((await preview(pdf.materialId)).status).toBe(404);
    expect((await preview(docx.materialId)).status).toBe(400);
    for (const [callerId, code] of [
      [null, "UNAUTHORIZED"],
      [other, "NOT_FOUND"],
    ] as const) {
      await expect(
        appRouter
          .createCaller(createCallerContext(callerId))
          .material.getDocxSource({ id: docx.materialId }),
      ).rejects.toMatchObject({ code });
    }
    expect(storage.getSignedOriginalUrl).not.toHaveBeenCalled();
  });

  it("reads Word text by heading without returning HTML or repeating headings", async () => {
    const created = await createMaterial({
      userId: owner,
      file: createUploadFile({
        name: "notes.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: createDocx({
          paragraphs: [
            { text: "Chapter", heading: 1 },
            { text: "Source text." },
            { text: "Review", heading: 2 },
            { text: "More text." },
          ],
        }),
      }),
    });
    const fetchOriginal = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(new Uint8Array(created.buffer)));
    try {
      await expect(
        appRouter
          .createCaller(createCallerContext(owner))
          .material.getDocxSource({ id: created.materialId }),
      ).resolves.toEqual([
        { heading: "Chapter", text: "Source text." },
        { heading: "Review", text: "More text." },
      ]);
    } finally {
      fetchOriginal.mockRestore();
    }
  });
});

describe("document ingestion with real PostgreSQL and parsers", () => {
  it("persists PDF pages, ordered searchable chunks and extracted status", async () => {
    const created = await uploadPdf();
    expect(created.status).toBe("processing");
    await processUpload(created);
    const material = await getMaterialById({ id: created.materialId, userId: owner });
    expect(material?.status).toBe("extracted");
    expect(material).not.toHaveProperty("storageUrl");
    expect(material).not.toHaveProperty("storageId");
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.materialId, created.materialId));
    expect(document.pageCount).toBe(2);
    expect(document.rawText).toContain("Photosynthesis");
    const rows = await db
      .select()
      .from(chunks)
      .where(eq(chunks.materialId, created.materialId))
      .orderBy(chunks.chunkIndex);
    expect(rows.map((chunk) => chunk.pageNumber)).toEqual([1, 2]);
    expect(rows.map((chunk) => chunk.chunkIndex)).toEqual([0, 1]);
    expect(rows.every((chunk) => chunk.documentId === document.id)).toBe(true);
    const search = await db
      .select()
      .from(chunks)
      .where(
        and(
          eq(chunks.materialId, created.materialId),
          sql`to_tsvector('english', ${chunks.content}) @@ plainto_tsquery('english', 'photosynthesis')`,
        ),
      );
    expect(search).toHaveLength(1);
  });

  it("persists DOCX headings without fabricated page citations", async () => {
    const file = createUploadFile({
      buffer: createDocx({
        paragraphs: [
          { text: "Cell biology", heading: 1 },
          { text: "Cells contain organelles." },
          { text: "Mitochondria", heading: 2 },
          { text: "Mitochondria produce ATP." },
        ],
      }),
      name: "biology.docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const created = await createMaterial({ userId: owner, file });
    await processUpload(created);
    const rows = await db
      .select()
      .from(chunks)
      .where(eq(chunks.materialId, created.materialId))
      .orderBy(chunks.chunkIndex);
    expect(rows.map((row) => row.sectionHeading)).toEqual(["Cell biology", "Mitochondria"]);
    expect(rows.every((row) => row.pageNumber === null)).toBe(true);
  });

  it("rejects cross-user reads, status, download, delete and processing", async () => {
    const created = await uploadPdf();
    const input = { id: created.materialId, userId: other };
    expect(await getMaterialById(input)).toBeNull();
    expect(await listUserMaterials({ userId: other })).toEqual([]);
    await expect(getMaterialStatus(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(getMaterialDownloadUrl(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await deleteMaterial(input)).toBeNull();
    expect(storage.deleteOriginal).not.toHaveBeenCalled();
    expect(storage.getSignedOriginalUrl).not.toHaveBeenCalled();
    await processUpload(created, other);
    expect(await db.select().from(documents)).toEqual([]);
    expect((await getMaterialStatus({ id: created.materialId, userId: owner })).status).toBe(
      "processing",
    );
  });

  it("allows only owner download and deletes storage plus cascaded document data", async () => {
    const created = await uploadPdf();
    await processUpload(created);
    const input = { id: created.materialId, userId: owner };
    expect(await getMaterialDownloadUrl(input)).toContain("example.invalid");
    expect(await deleteMaterial(input)).toEqual({ id: created.materialId });
    expect(storage.deleteOriginal).toHaveBeenCalledTimes(1);
    expect(await db.select().from(documents)).toEqual([]);
    expect(await db.select().from(chunks)).toEqual([]);
    await processUpload(created);
    expect(await db.select().from(documents)).toEqual([]);
  });

  it("retains material on storage deletion failure so deletion can be retried", async () => {
    const created = await uploadPdf();
    storage.deleteOriginal.mockRejectedValueOnce(
      new MaterialError("STORAGE_ERROR", "test deletion failed"),
    );
    await expect(deleteMaterial({ id: created.materialId, userId: owner })).rejects.toMatchObject({
      code: "STORAGE_ERROR",
    });
    expect(await getMaterialById({ id: created.materialId, userId: owner })).not.toBeNull();
  });

  it("compensates storage upload when material insertion fails", async () => {
    const file = createUploadFile({
      buffer: createPdf({ pages: ["Test"] }),
      name: "test.pdf",
      type: "application/pdf",
    });
    await expect(createMaterial({ userId: "missing-user", file })).rejects.toThrow();
    expect(storage.deleteOriginal).toHaveBeenCalledTimes(1);
    expect(await db.select().from(materials)).toEqual([]);
  });

  it("does not insert a material when storage upload fails", async () => {
    storage.uploadOriginal.mockRejectedValueOnce(
      new MaterialError("STORAGE_ERROR", "test upload failed"),
    );
    await expect(uploadPdf()).rejects.toMatchObject({ code: "STORAGE_ERROR" });
    expect(await db.select().from(materials)).toEqual([]);
  });

  it("sets useful error state for a scanned/blank PDF without partial writes", async () => {
    const created = await uploadPdf([""]);
    await processUpload(created);
    expect(await getMaterialStatus({ id: created.materialId, userId: owner })).toMatchObject({
      status: "error",
      errorMessage: expect.stringContaining("No readable text"),
    });
    expect(await db.select().from(documents)).toEqual([]);
    expect(await db.select().from(chunks)).toEqual([]);
  });

  it("rolls back document and chunk persistence on a database failure", async () => {
    const created = await uploadPdf();
    await pool.query("ALTER TABLE chunks ADD CONSTRAINT test_reject_chunks CHECK (false)");
    try {
      await processUpload(created);
      expect((await getMaterialStatus({ id: created.materialId, userId: owner })).status).toBe(
        "error",
      );
      expect(await db.select().from(documents)).toEqual([]);
      expect(await db.select().from(chunks)).toEqual([]);
    } finally {
      await pool.query("ALTER TABLE chunks DROP CONSTRAINT test_reject_chunks");
    }
  });

  it("does not duplicate documents or chunks when processing is invoked twice", async () => {
    const created = await uploadPdf();
    await Promise.all([processUpload(created), processUpload(created)]);
    expect(await db.select().from(documents)).toHaveLength(1);
    expect(await db.select().from(chunks)).toHaveLength(2);
  });
});

async function extractedMaterial() {
  const created = await uploadPdf();
  await processUpload(created);
  return { id: created.materialId, userId: owner };
}

describe("analysis retry", () => {
  const caller = (userId: string | null) =>
    appRouter.createCaller(createCallerContext(userId)).material;

  it("reuses previously extracted text and schedules only one retry for concurrent requests", async () => {
    const { id } = await extractedMaterial();
    const input = { id };
    gemini.generateDocumentAnalysis.mockRejectedValueOnce(
      new AnalysisError(
        "PROVIDER_ERROR",
        "AI analysis could not connect or timed out. Please try uploading again later.",
      ),
    );
    await analyzeDocument({ id, userId: owner });
    const originalDocuments = await db.select().from(documents);
    const originalChunks = await db.select().from(chunks);
    expect(await caller(owner).getById(input)).toMatchObject({
      status: "error",
      canRetryAnalysis: true,
    });
    await expect(caller(null).retryAnalysis(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller(other).retryAnalysis(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(transport.after).not.toHaveBeenCalled();

    const requests = await Promise.all([
      caller(owner).retryAnalysis(input),
      caller(owner).retryAnalysis(input),
    ]);
    for (const result of requests)
      expect(result).toMatchObject({ status: "analyzing", canRetryAnalysis: false });
    expect(transport.after).toHaveBeenCalledTimes(1);
    expect(gemini.generateDocumentAnalysis).toHaveBeenCalledTimes(1);
    await transport.after.mock.calls[0][0]();
    expect(gemini.generateDocumentAnalysis).toHaveBeenNthCalledWith(2, {
      rawText: originalDocuments[0].rawText,
    });
    expect(await caller(owner).getStatus(input)).toMatchObject({
      status: "ready",
      canRetryAnalysis: false,
    });
    expect(await db.select().from(documents)).toEqual(originalDocuments);
    expect(await db.select().from(chunks)).toEqual(originalChunks);
    expect(storage.uploadOriginal).toHaveBeenCalledTimes(1);
    await expect(caller(owner).retryAnalysis(input)).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
  });

  it("does not retry failed extraction or input beyond the analysis budget", async () => {
    const created = await uploadPdf([""]);
    await processUpload(created);
    const api = caller(owner);
    expect(await api.getStatus({ id: created.materialId })).toMatchObject({
      status: "error",
      canRetryAnalysis: false,
    });
    await expect(api.retryAnalysis({ id: created.materialId })).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });

    const { id } = await extractedMaterial();
    // A supplementary character takes two UTF-16 units in the Gemini input guard.
    await db
      .update(documents)
      .set({ rawText: "𠮷".repeat(100_001) })
      .where(eq(documents.materialId, id));
    await db.update(materials).set({ status: "error" }).where(eq(materials.id, id));
    expect(await api.getStatus({ id })).toMatchObject({ canRetryAnalysis: false });
    await expect(api.retryAnalysis({ id })).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(transport.after).not.toHaveBeenCalled();
    expect(gemini.generateDocumentAnalysis).not.toHaveBeenCalled();
  });
});

describe("AI analysis with real PostgreSQL", () => {
  it("atomically persists ordered topics and guide, clears errors, and advances extracted to ready", async () => {
    const input = await extractedMaterial();
    await db
      .update(materials)
      .set({ errorMessage: "stale message" })
      .where(eq(materials.id, input.id));
    expect((await getMaterialStatus(input)).status).toBe("extracted");
    await analyzeDocument(input);
    expect(await getMaterialStatus(input)).toMatchObject({ status: "ready", errorMessage: null });
    expect(await getOverview(input)).toEqual({ overview: createAnalysis().studyGuide.overview });
    expect(await getStudyGuide(input)).toEqual(createAnalysis().studyGuide);
    expect(
      (await getTopics(input)).map(({ title, summary, order }) => ({ title, summary, order })),
    ).toEqual(createAnalysis().topics.map((topic, order) => ({ ...topic, order })));
    expect(gemini.generateDocumentAnalysis).toHaveBeenCalledTimes(1);
  });

  it("returns empty analysis while waiting and never calls AI before extraction", async () => {
    const created = await uploadPdf();
    const input = { id: created.materialId, userId: owner };
    await analyzeDocument(input);
    expect(gemini.generateDocumentAnalysis).not.toHaveBeenCalled();
    expect(await getOverview(input)).toBeNull();
    expect(await getStudyGuide(input)).toBeNull();
    expect(await getTopics(input)).toEqual([]);
  });

  it("protects all service reads and generation against foreign/missing materials", async () => {
    const input = await extractedMaterial();
    for (const forbidden of [
      { ...input, userId: other },
      { id: "missing", userId: owner },
    ]) {
      await expect(getOverview(forbidden)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(getStudyGuide(forbidden)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(getTopics(forbidden)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await analyzeDocument(forbidden);
    }
    expect(gemini.generateDocumentAnalysis).not.toHaveBeenCalled();
    expect((await getMaterialStatus(input)).status).toBe("extracted");
  });

  it("rejects invalid structured output at the service boundary without partial writes", async () => {
    const input = await extractedMaterial();
    gemini.generateDocumentAnalysis.mockResolvedValueOnce({
      topics: [],
      studyGuide: createAnalysis().studyGuide,
    });
    await analyzeDocument(input);
    expect(await getMaterialStatus(input)).toMatchObject({
      status: "error",
      errorMessage: expect.stringContaining("invalid study guide"),
    });
    expect(await db.select().from(topics)).toEqual([]);
    expect(await db.select().from(studyGuides)).toEqual([]);
    expect(await db.select().from(documents)).toHaveLength(1);
    expect(await db.select().from(chunks)).toHaveLength(2);
  });

  it.each(["PROVIDER_ERROR", "INVALID_OUTPUT", "INPUT_TOO_LARGE"] as const)(
    "preserves extraction and records safe %s failures",
    async (code) => {
      const input = await extractedMaterial();
      gemini.generateDocumentAnalysis.mockRejectedValueOnce(
        new AnalysisError(code, "AI analysis failed. Try again later.", {
          cause: new Error("private document content"),
        }),
      );
      await analyzeDocument(input);
      expect(await getMaterialStatus(input)).toMatchObject({
        status: "error",
        errorMessage: "AI analysis failed. Try again later.",
      });
      expect(await db.select().from(documents)).toHaveLength(1);
      expect(await db.select().from(topics)).toEqual([]);
      expect(await db.select().from(studyGuides)).toEqual([]);
    },
  );

  it("rolls back replacement and ready state when guide persistence fails", async () => {
    const input = await extractedMaterial();
    // Existing rows must survive rollback, not just newly inserted topics.
    await db
      .insert(topics)
      .values({ materialId: input.id, title: "Old topic", summary: "Old summary", order: 0 });
    await db.insert(studyGuides).values({ materialId: input.id, ...createAnalysis().studyGuide });
    await pool.query(
      "ALTER TABLE study_guides ADD CONSTRAINT test_reject_new_guides CHECK (false) NOT VALID",
    );
    try {
      await analyzeDocument(input);
      expect((await getMaterialStatus(input)).status).toBe("error");
      expect((await db.select().from(topics)).map((topic) => topic.title)).toEqual(["Old topic"]);
      expect(await db.select().from(studyGuides)).toHaveLength(1);
      expect(await getStudyGuide(input)).toBeNull();
    } finally {
      await pool.query("ALTER TABLE study_guides DROP CONSTRAINT test_reject_new_guides");
    }
  });

  it("claims concurrent attempts once, exposes analyzing, and is idempotent after ready", async () => {
    const input = await extractedMaterial();
    let resolve!: (value: ReturnType<typeof createAnalysis>) => void;
    let started!: () => void;
    const entered = new Promise<void>((done) => {
      started = done;
    });
    gemini.generateDocumentAnalysis.mockImplementationOnce(() => {
      started();
      return new Promise((done) => {
        resolve = done;
      });
    });
    const first = analyzeDocument(input);
    await entered;
    expect((await getMaterialStatus(input)).status).toBe("analyzing");
    await analyzeDocument(input);
    expect(gemini.generateDocumentAnalysis).toHaveBeenCalledTimes(1);
    resolve(createAnalysis());
    await first;
    await analyzeDocument(input);
    expect(gemini.generateDocumentAnalysis).toHaveBeenCalledTimes(1);
    expect(await db.select().from(topics)).toHaveLength(2);
    expect(await db.select().from(studyGuides)).toHaveLength(1);
    expect((await getMaterialStatus(input)).status).toBe("ready");
  });

  it.each([false, true])(
    "does not resurrect a material deleted during inference (failure=%s)",
    async (fails) => {
      const input = await extractedMaterial();
      let settle!: () => void;
      let started!: () => void;
      const entered = new Promise<void>((done) => {
        started = done;
      });
      gemini.generateDocumentAnalysis.mockImplementationOnce(() => {
        started();
        return new Promise((resolve, reject) => {
          settle = () =>
            fails
              ? reject(new AnalysisError("PROVIDER_ERROR", "Provider failed."))
              : resolve(createAnalysis());
        });
      });
      const analysis = analyzeDocument(input);
      await entered;
      await deleteMaterial(input);
      settle();
      await analysis;
      expect(await db.select().from(materials)).toEqual([]);
      expect(await db.select().from(topics)).toEqual([]);
      expect(await db.select().from(studyGuides)).toEqual([]);
    },
  );

  it("does not let a late failure overwrite a ready state", async () => {
    const input = await extractedMaterial();
    gemini.generateDocumentAnalysis.mockImplementationOnce(async () => {
      await db.update(materials).set({ status: "ready" }).where(eq(materials.id, input.id));
      throw new AnalysisError("PROVIDER_ERROR", "Late error");
    });
    await analyzeDocument(input);
    expect(await getMaterialStatus(input)).toMatchObject({ status: "ready", errorMessage: null });
  });

  it("cascades persisted analysis when its owner deletes the material", async () => {
    const input = await extractedMaterial();
    await analyzeDocument(input);
    await deleteMaterial(input);
    expect(await db.select().from(topics)).toEqual([]);
    expect(await db.select().from(studyGuides)).toEqual([]);
  });

  it("only shows the requesting user’s lecture and its real outline", async () => {
    const input = await extractedMaterial();
    await analyzeDocument(input);
    const created = await uploadPdf();
    await db.update(materials).set({ userId: other }).where(eq(materials.id, created.materialId));
    await processUpload(created, other);
    await analyzeDocument({ id: created.materialId, userId: other });
    const first = await getDashboardStats({ userId: owner });
    expect(first.totalMaterials).toBe(1);
    expect(first.featured?.id).toBe(input.id);
    expect(first.featured?.outline.map((topic) => topic.title)).toEqual(
      createAnalysis().topics.map((topic) => topic.title),
    );
    expect((await getDashboardStats({ userId: other })).featured?.id).toBe(created.materialId);
    expect(await getDashboardStats({ userId: "missing" })).toMatchObject({
      totalMaterials: 0,
      featured: null,
    });
  });

  it("restores the last tab and only a topic belonging to that lecture", async () => {
    const input = await extractedMaterial();
    await analyzeDocument(input);
    const [topic] = await getTopics(input);
    const caller = appRouter.createCaller(createCallerContext(owner));
    const newest = await uploadPdf();
    expect((await getDashboardStats({ userId: owner })).featured?.id).toBe(input.id);
    expect((await getDashboardStats({ userId: owner })).recentMaterials[0].id).toBe(
      newest.materialId,
    );
    await caller.material.markOpened({ id: input.id, tab: "topics", topicId: topic.id });
    expect((await getDashboardStats({ userId: owner })).featured).toMatchObject({
      lastStudyTab: "topics",
      lastTopicId: topic.id,
      resumeTopic: topic.title,
    });
    const second = await uploadPdf();
    // Checking progress or an error isn't studying. Neither should replace the session.
    for (const status of ["processing", "error"]) {
      await db.update(materials).set({ status }).where(eq(materials.id, second.materialId));
      await expect(caller.material.markOpened({ id: second.materialId })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect((await getDashboardStats({ userId: owner })).featured?.id).toBe(input.id);
    }
    await db.update(materials).set({ status: "ready" }).where(eq(materials.id, second.materialId));
    await caller.material.markOpened({ id: second.materialId, tab: "topics", topicId: topic.id });
    expect((await getDashboardStats({ userId: owner })).featured).toMatchObject({
      id: second.materialId,
      lastTopicId: null,
    });
    await caller.material.markOpened({ id: input.id, tab: "guide" });
    expect((await getDashboardStats({ userId: owner })).featured).toMatchObject({
      lastStudyTab: "guide",
      lastTopicId: null,
    });
  });

  it("returns the newest five materials rather than the oldest", async () => {
    const ids: string[] = [];
    for (let index = 0; index < 6; index++) {
      const created = await uploadPdf();
      ids.push(created.materialId);
      await db
        .update(materials)
        .set({ createdAt: new Date(Date.UTC(2026, 0, index + 1)) })
        .where(eq(materials.id, created.materialId));
    }
    const stats = await getDashboardStats({ userId: owner });
    expect(stats.recentMaterials.map((material) => material.id)).toEqual(ids.slice(1).reverse());
    expect(stats.totalMaterials).toBe(6);
    expect(stats.featured).toMatchObject({ id: ids[5], lastOpenedAt: null });
    const caller = appRouter.createCaller(createCallerContext(owner));
    await db.update(materials).set({ status: "ready" }).where(eq(materials.id, ids[0]));
    await caller.material.markOpened({ id: ids[0] });
    expect((await getDashboardStats({ userId: owner })).featured?.id).toBe(ids[0]);
    await expect(
      appRouter.createCaller(createCallerContext(other)).material.markOpened({ id: ids[0] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await db.update(materials).set({ fileName: "old_100%.pdf" }).where(eq(materials.id, ids[0]));
    expect(
      (await searchLectures({ userId: owner, query: "_100%" })).items.map((item) => item.id),
    ).toEqual([ids[0]]);
    expect((await searchLectures({ userId: other, query: "_100%" })).items).toEqual([]);
    await db.delete(materials).where(eq(materials.id, ids[0]));
    expect((await getDashboardStats({ userId: owner })).featured?.id).toBe(ids[5]);
  });
});

describe("ownership-protected analysis tRPC endpoints", () => {
  it("returns live analysis through authenticated callers", async () => {
    const input = await extractedMaterial();
    await analyzeDocument(input);
    const caller = analysisRouter.createCaller(createCallerContext(owner));
    expect(await caller.getStudyGuide({ id: input.id })).toEqual(createAnalysis().studyGuide);
    expect(await caller.getOverview({ id: input.id })).toEqual({
      overview: createAnalysis().studyGuide.overview,
    });
    expect(await caller.getTopics({ id: input.id })).toHaveLength(2);
  });
  it("returns UNAUTHORIZED before any data access", async () => {
    const caller = analysisRouter.createCaller(createCallerContext(null));
    await expect(caller.getOverview({ id: "missing" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(caller.getTopics({ id: "missing" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(caller.getStudyGuide({ id: "missing" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
  it("maps missing and foreign materials to indistinguishable NOT_FOUND", async () => {
    const input = await extractedMaterial();
    const caller = analysisRouter.createCaller(createCallerContext(other));
    for (const id of [input.id, "missing"]) {
      await expect(caller.getOverview({ id })).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "Material not found or access denied.",
      });
      await expect(caller.getTopics({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(caller.getStudyGuide({ id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
  });
  it("validates inputs with Zod before database queries", async () => {
    const caller = analysisRouter.createCaller(createCallerContext(owner));
    await expect(caller.getOverview({ id: "" })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller.getTopics({ id: "x".repeat(201) })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });
});

describe("topic resources tRPC endpoint", () => {
  it("finds videos for an owned, ready topic without sending the summary", async () => {
    const { materialId } = await readyTutorMaterial();
    const [topic] = await getTopics({ id: materialId, userId: owner });
    const caller = appRouter.createCaller(createCallerContext(owner));
    mockYouTubeResponse();
    try {
      const videos = await caller.resources.findVideos({ materialId, topicId: topic.id });
      expect(videos).toHaveLength(1);
      expect(videos[0].reason).toContain(topic.title);
      expect(youtubeFetch).toHaveBeenCalledTimes(1);
      const [request] = youtubeFetch.mock.calls[0];
      expect(new URL(String(request)).searchParams.get("q")).toBe(`${topic.title} tutorial`);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not contact YouTube for unauthorized, mismatched, or unready topics", async () => {
    const { materialId } = await readyTutorMaterial();
    const [topic] = await getTopics({ id: materialId, userId: owner });
    const second = await readyTutorMaterial();
    const findVideos = (userId: string | null) =>
      appRouter.createCaller(createCallerContext(userId)).resources.findVideos;
    const input = { materialId, topicId: topic.id };
    mockYouTubeResponse();
    try {
      await expect(findVideos(null)(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(findVideos(other)(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        findVideos(owner)({ ...input, materialId: second.materialId }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(findVideos(owner)({ ...input, topicId: "invalid" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      await db.update(materials).set({ status: "analyzing" }).where(eq(materials.id, materialId));
      await expect(findVideos(owner)(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(youtubeFetch).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("validates and authorizes reading searches before sending only the topic title and search hint", async () => {
    const { materialId } = await readyTutorMaterial();
    const [topic] = await getTopics({ id: materialId, userId: owner });
    const second = await readyTutorMaterial();
    const findReading = (userId: string | null) =>
      appRouter.createCaller(createCallerContext(userId)).resources.findReading;
    const input = { materialId, topicId: topic.id, kind: "web" } as const;
    mockBraveResponse();
    try {
      await expect(findReading(null)(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(findReading(other)(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        findReading(owner)({ ...input, materialId: second.materialId }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      // The server must still reject an invalid kind sent by an untyped client.
      const findUnchecked = appRouter.createCaller(createCallerContext(owner)).resources
        .findReading as (input: unknown) => Promise<unknown>;
      await expect(findUnchecked({ ...input, kind: "other" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(braveFetch).not.toHaveBeenCalled();

      await expect(findReading(owner)(input)).resolves.toEqual([
        expect.objectContaining({ reason: `The title mentions “${topic.title}”.` }),
      ]);
      expect(braveFetch).toHaveBeenCalledTimes(1);
      const query = new URL(String(braveFetch.mock.calls[0][0])).searchParams.get("q");
      expect(query).toBe(`${topic.title} tutorial`);
      await db.update(materials).set({ status: "analyzing" }).where(eq(materials.id, materialId));
      await expect(findReading(owner)({ ...input, kind: "textbooks" })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(braveFetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("searches OpenAlex only for the requested topic on an owned, ready material", async () => {
    const { materialId } = await readyTutorMaterial();
    const [topic] = await getTopics({ id: materialId, userId: owner });
    const otherMaterial = await readyTutorMaterial();
    const findPapers = (userId: string | null) =>
      appRouter.createCaller(createCallerContext(userId)).resources.findPapers;
    const input = { materialId, topicId: topic.id };
    mockOpenAlexResponse();
    try {
      await expect(findPapers(null)(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      await expect(findPapers(other)(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        findPapers(owner)({ ...input, materialId: otherMaterial.materialId }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(findPapers(owner)({ ...input, topicId: "invalid" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(openAlexFetch).not.toHaveBeenCalled();
      await expect(findPapers(owner)(input)).resolves.toEqual([
        expect.objectContaining({ reason: `The title mentions “${topic.title}”.` }),
      ]);
      expect(openAlexFetch).toHaveBeenCalledTimes(1);
      const url = new URL(String(openAlexFetch.mock.calls[0][0]));
      expect(url.searchParams.get("search")).toBe(topic.title);
      expect(url.search).not.toContain(encodeURIComponent(topic.summary));
      await db.update(materials).set({ status: "analyzing" }).where(eq(materials.id, materialId));
      await expect(findPapers(owner)(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
      expect(openAlexFetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("topic practice tRPC", () => {
  const caller = (userId: string | null) =>
    appRouter.createCaller(createCallerContext(userId)).practice;

  async function scope() {
    const { materialId } = await readyTutorMaterial();
    const [topic, otherTopic] = await getTopics({ id: materialId, userId: owner });
    return { materialId, topicId: topic.id, otherTopicId: otherTopic.id };
  }

  it("generates from private source excerpts, grades server-side, and preserves earlier attempts", async () => {
    const { materialId, topicId, otherTopicId } = await scope();
    const input = { materialId, topicId };
    const api = caller(owner);
    const question = createQuizQuestion();
    genai.models.generateContent.mockResolvedValueOnce(
      createGeminiResponse({ output: { questions: [question] } }),
    );
    await expect(api.topic(input)).resolves.toEqual({ quiz: null, attempts: [] });
    const quiz = await api.generate(input);
    expect(quiz.questions).toEqual([{ prompt: question.prompt, choices: question.choices }]);
    expect(
      JSON.parse(String(genai.models.generateContent.mock.calls[0][0].contents)).excerpts[0],
    ).toEqual({
      sourceIndex: 1,
      content: question.sourceQuote,
    });
    await expect(api.generate(input)).resolves.toEqual(quiz);
    expect(genai.models.generateContent).toHaveBeenCalledTimes(1);

    const answer = { materialId, quizId: quiz.id, questionIndex: 0, choice: 1 };
    await expect(api.checkAnswer(answer)).resolves.toEqual({
      correct: false,
      correctChoice: 0,
      explanation: question.explanation,
      source: expect.objectContaining({ pageNumber: 1, quote: question.sourceQuote }),
    });
    await expect(api.checkAnswer({ ...answer, choice: 0 })).resolves.toMatchObject({
      correct: true,
    });
    await expect(api.checkAnswer({ ...answer, questionIndex: 1 })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(api.checkAnswer({ ...answer, choice: 4 })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(caller(null).checkAnswer(answer)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller(other).checkAnswer(answer)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const { materialId: otherMaterialId } = await readyTutorMaterial();
    await expect(api.checkAnswer({ ...answer, materialId: otherMaterialId })).rejects.toMatchObject(
      {
        code: "NOT_FOUND",
      },
    );
    await expect(api.topic(input)).resolves.toEqual({ quiz, attempts: [] });

    const submission = { ...input, quizId: quiz.id, attemptId: crypto.randomUUID(), answers: [1] };
    await expect(api.submit({ ...submission, answers: [0, 1] })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(api.submit({ ...submission, topicId: otherTopicId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(caller(other).submit(submission)).rejects.toMatchObject({ code: "NOT_FOUND" });
    const result = await api.submit(submission);
    expect(result).toMatchObject({
      score: 0,
      total: 1,
      questions: [
        {
          selectedChoice: 1,
          correctChoice: 0,
          explanation: question.explanation,
          source: { pageNumber: 1, quote: question.sourceQuote },
        },
      ],
    });
    await expect(api.submit(submission)).resolves.toEqual(result);
    await expect(api.submit({ ...submission, answers: [0] })).rejects.toMatchObject({
      code: "CONFLICT",
    });
    await expect(
      api.submit({ ...submission, attemptId: crypto.randomUUID(), answers: [0] }),
    ).resolves.toMatchObject({ score: 1 });

    genai.models.generateContent.mockResolvedValueOnce(
      createGeminiResponse({
        output: {
          questions: [createQuizQuestion({ prompt: "How do the notes describe photosynthesis?" })],
        },
      }),
    );
    const refreshed = await api.generate({ ...input, regenerate: true });
    expect(refreshed.id).not.toBe(quiz.id);
    const attemptInput = { ...input, attemptId: result.id };
    await expect(api.attempt(attemptInput)).resolves.toEqual(result);
    await expect(caller(other).attempt(attemptInput)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(api.attempt({ ...attemptInput, topicId: otherTopicId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await api.topic(input)).toMatchObject({
      quiz: refreshed,
      attempts: [expect.anything(), expect.anything()],
    });
  });

  it("does not contact Gemini for unavailable or unmatched topics", async () => {
    const { materialId, topicId } = await scope();
    const input = { materialId, topicId };
    await expect(caller(null).generate(input)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller(other).generate(input)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      caller(owner).generate({ ...input, topicId: crypto.randomUUID() }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await db
      .update(topics)
      .set({ title: "Mitosis", summary: "Genetic recombination" })
      .where(eq(topics.id, topicId));
    await expect(caller(owner).generate(input)).rejects.toMatchObject({
      code: "UNPROCESSABLE_CONTENT",
    });
    await db.update(materials).set({ status: "analyzing" }).where(eq(materials.id, materialId));
    await expect(caller(owner).generate(input)).rejects.toMatchObject({
      code: "PRECONDITION_FAILED",
    });
    expect(genai.models.generateContent).not.toHaveBeenCalled();
  });
});

describe("document practice and flashcards tRPC", () => {
  const caller = (userId: string | null) =>
    appRouter.createCaller(createCallerContext(userId)).practice;

  it("generates, grades, and tracks whole-document quizzes with ownership checks", async () => {
    const { materialId } = await readyTutorMaterial();
    const api = caller(owner);
    const question = createQuizQuestion();
    genai.models.generateContent.mockResolvedValueOnce(
      createGeminiResponse({ output: { questions: [question] } }),
    );

    await expect(api.document({ materialId })).resolves.toEqual({
      quiz: null,
      attempts: [],
      summary: { totalAttempts: 0, bestPercent: null },
    });

    const quiz = await api.generateDocumentQuiz({ materialId });
    expect(quiz.questions).toEqual([{ prompt: question.prompt, choices: question.choices }]);
    await expect(api.generateDocumentQuiz({ materialId })).resolves.toEqual(quiz);
    expect(genai.models.generateContent).toHaveBeenCalledTimes(1);

    const answer = { materialId, quizId: quiz.id, questionIndex: 0, choice: 0 };
    await expect(api.checkAnswer(answer)).resolves.toMatchObject({ correct: true });
    await expect(api.document({ materialId })).resolves.toMatchObject({
      attempts: [],
      summary: { totalAttempts: 0, bestPercent: null },
    });

    const attemptId = crypto.randomUUID();
    await expect(
      caller(other).submitDocumentQuiz({ materialId, quizId: quiz.id, attemptId, answers: [0] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    const result = await api.submitDocumentQuiz({
      materialId,
      quizId: quiz.id,
      attemptId,
      answers: [0],
    });
    expect(result).toMatchObject({ score: 1, total: 1 });
    await expect(api.documentAttempt({ materialId, attemptId })).resolves.toEqual(result);

    await expect(api.document({ materialId })).resolves.toMatchObject({
      quiz,
      attempts: [expect.objectContaining({ id: attemptId, score: 1, total: 1 })],
      summary: { totalAttempts: 1, bestPercent: 100 },
    });
  });

  it("generates, edits, and records completed sessions for flashcards", async () => {
    const { materialId } = await readyTutorMaterial();
    const api = caller(owner);
    genai.models.generateContent.mockResolvedValueOnce(
      createGeminiResponse({
        output: {
          cards: [{ front: "Photosynthesis", back: "Converts light energy into chemical energy." }],
        },
      }),
    );

    await expect(api.flashcards({ materialId })).resolves.toEqual({ deck: null });
    const deck = await api.generateFlashcards({ materialId });
    expect(deck.cards).toHaveLength(1);
    expect(deck.completedSessions).toBe(0);

    const editedCards = [
      { id: deck.cards[0].id, front: "Photosynthesis", back: "Updated definition." },
      { id: crypto.randomUUID(), front: "Chlorophyll", back: "Absorbs light energy." },
    ];
    const updated = await api.updateFlashcards({ materialId, cards: editedCards });
    expect(updated.cards).toEqual(editedCards);

    const completed = await api.completeFlashcardSession({
      materialId,
      knownCount: 1,
      totalCount: 2,
    });
    expect(completed).toMatchObject({
      completedSessions: 1,
      lastKnownCount: 1,
      lastTotalCount: 2,
    });

    await expect(api.flashcards({ materialId })).resolves.toMatchObject({
      deck: { cards: editedCards, completedSessions: 1, lastKnownCount: 1, lastTotalCount: 2 },
    });
    await expect(caller(other).flashcards({ materialId })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(caller(null).flashcards({ materialId })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("lists ready notes ten at a time and searches past the first page without leaking other notes", async () => {
    const [oldest, ...rest] = await db
      .insert(materials)
      .values(
        Array.from({ length: 14 }, (_, index) => ({
          userId: index === 12 ? other : owner,
          title: index === 0 ? "Wave optics" : `Lecture ${index}`,
          fileName: index === 0 || index >= 12 ? "Week 1_Optics.pdf" : `lecture-${index}.pdf`,
          fileType: "pdf",
          fileSize: 1,
          storageId: `test/notes-${index}`,
          status: index === 13 ? "analyzing" : "ready",
          createdAt: new Date(Date.UTC(2026, 0, index + 1)),
        })),
      )
      .returning({ id: materials.id });

    const api = caller(owner);
    const first = await api.listNotes({ query: "" });
    expect(first.items.map(({ id }) => id)).toEqual(
      rest
        .slice(1, 11)
        .reverse()
        .map(({ id }) => id),
    );
    expect(first.nextCursor).toBe(10);
    const next = await api.listNotes({ query: "", cursor: first.nextCursor });
    expect(next.items.map(({ id }) => id)).toEqual([rest[0].id, oldest.id]);
    expect(next.nextCursor).toBeNull();

    const search = await api.listNotes({ query: "  OPTICS " });
    expect(search.items.map(({ id }) => id)).toEqual([oldest.id]);
    await expect(api.listNotes({ query: "1_Optics" })).resolves.toEqual(search);
    await expect(api.listNotes({ query: "%" })).resolves.toEqual({ items: [], nextCursor: null });
    await expect(api.note({ materialId: oldest.id })).resolves.toMatchObject({
      title: "Wave optics",
    });
    await expect(api.note({ materialId: rest[11].id })).resolves.toBeNull();
    await expect(api.note({ materialId: rest[12].id })).resolves.toBeNull();
    await expect(caller(null).listNotes({ query: "" })).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });
});

async function readyTutorMaterial() {
  const input = await extractedMaterial();
  await analyzeDocument(input);
  return { materialId: input.id, userId: owner };
}
async function tutorTurn(input: {
  materialId: string;
  userId: string;
  conversationId?: string;
  turnId?: string;
  question?: string;
  attachmentIds?: string[];
}) {
  return Array.fromAsync(
    await prepareTutorTurn({
      question: "What is photosynthesis?",
      ...input,
      signal: new AbortController().signal,
    }),
  );
}
function tutorRequest(
  materialId: string,
  body: unknown = { question: "What is photosynthesis?" },
  origin = "http://localhost:3000",
) {
  return new Request(`http://localhost:3000/api/materials/${materialId}/tutor/stream`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json" },
  });
}
const tutorParams = (materialId: string) => ({ params: Promise.resolve({ materialId }) });

describe("grounded tutor retrieval and persistence", () => {
  it("retrieves ranked, owner/material-scoped English lexemes with real page metadata", async () => {
    const input = await readyTutorMaterial();
    const second = await readyTutorMaterial();
    await db.update(materials).set({ userId: other }).where(eq(materials.id, second.materialId));
    const rows = await retrieveSources({
      ...input,
      question: "Explain how photosynthesis converts energy",
    });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((row) => row.pageNumber === 1)).toBe(true);
    const ownIds = (
      await db.select().from(chunks).where(eq(chunks.materialId, input.materialId))
    ).map((row) => row.id);
    expect(rows.every((row) => ownIds.includes(row.chunkId))).toBe(true);
    expect(await retrieveSources({ ...input, question: "the and of" })).toEqual([]);
    expect(await retrieveSources({ ...input, question: "unrelatedquasar" })).toEqual([]);
    await expect(
      retrieveSources({ ...input, userId: other, question: "photosynthesis" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
  it("bounds retrieval to six whole chunks and the context budget", async () => {
    const input = await readyTutorMaterial();
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.materialId, input.materialId));
    await db.delete(chunks).where(eq(chunks.materialId, input.materialId));
    await db.insert(chunks).values(
      Array.from({ length: 10 }, (_, chunkIndex) => ({
        documentId: document.id,
        materialId: input.materialId,
        content: "photosynthesis ".repeat(210),
        chunkIndex,
        pageNumber: chunkIndex + 1,
      })),
    );
    const rows = await retrieveSources({ ...input, question: "photosynthesis" });
    expect(rows.length).toBeLessThanOrEqual(6);
    expect(rows.reduce((sum, row) => sum + row.content.length, 0)).toBeLessThanOrEqual(
      MAX_CONTEXT_CHARACTERS,
    );
    expect(rows[0].pageNumber).toBe(1);
  });
  it("saves only completed exchanges and returns citation metadata with history", async () => {
    const input = await readyTutorMaterial();
    const events = await tutorTurn(input);
    const done = events.at(-1)!;
    expect(done.type).toBe("done");
    if (done.type !== "done") throw new Error("No completion");
    expect(done.message.citations?.[0]).toMatchObject({ sourceId: "S1", pageNumber: 1 });
    const conversation = await getConversation({ ...input, conversationId: done.conversationId });
    expect(conversation.messages.map((message) => message.role)).toEqual(["user", "assistant"]);
    expect(await listConversations(input)).toHaveLength(1);
    await tutorTurn({
      ...input,
      conversationId: done.conversationId,
      question: "Can you explain that?",
    });
    expect(
      (await getConversation({ ...input, conversationId: done.conversationId })).messages,
    ).toHaveLength(4);
    expect(tutorProvider.streamTutorAnswer.mock.calls[1][0].history).toHaveLength(2);
    await deleteMaterial({ id: input.materialId, userId: owner });
    expect(await db.select().from(conversations)).toEqual([]);
  });
  it("answers document-wide starters from excerpts spread across the notes", async () => {
    const input = await readyTutorMaterial();
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.materialId, input.materialId));
    await db.delete(chunks).where(eq(chunks.materialId, input.materialId));
    await db.insert(chunks).values(
      Array.from({ length: 12 }, (_, chunkIndex) => ({
        documentId: document.id,
        materialId: input.materialId,
        content: `Photosynthesis excerpt ${chunkIndex + 1}`,
        chunkIndex,
        pageNumber: chunkIndex + 1,
      })),
    );
    const events = await tutorTurn({ ...input, question: tutorStarterPrompts.summarize });
    expect(events.at(-1)).toMatchObject({
      type: "done",
      message: { grounding: "source-grounded" },
    });
    const prompt = tutorProvider.streamTutorAnswer.mock.calls[0][0];
    expect(prompt.sources.map(({ pageNumber }) => pageNumber)).toEqual([1, 3, 5, 7, 9, 11]);
    expect(prompt.studyGuide?.overview).toBeTruthy();
  });

  it("replays a saved follow-up without invoking Gemini again", async () => {
    const input = await readyTutorMaterial();
    const first = (await tutorTurn(input)).at(-1)!;
    if (first.type !== "done") throw new Error("No completion");
    const followUp = {
      ...input,
      conversationId: first.conversationId,
      turnId: crypto.randomUUID(),
    };
    const result = (await tutorTurn(followUp)).at(-1);
    expect(await tutorTurn(followUp)).toEqual([result]);
    expect(tutorProvider.streamTutorAnswer).toHaveBeenCalledTimes(2);
    const history = await getConversation(followUp);
    expect(history.messages).toHaveLength(4);
    expect(history.messages[2].id).toBe(followUp.turnId);
    await expect(tutorTurn({ ...followUp, question: "Another question" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });
  });

  it("answers an image-only turn and persists attachment metadata without bytes", async () => {
    const input = await readyTutorMaterial();
    const attachment = await createChatAttachment({
      materialId: input.materialId,
      userId: owner,
      file: createUploadFile({
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]),
        name: "diagram.png",
        type: "image/png",
      }),
    });
    const events = await tutorTurn({
      ...input,
      question: "unrelatedquasar",
      attachmentIds: [attachment.id],
    });
    const done = events.at(-1)!;
    expect(done).toMatchObject({
      type: "done",
      message: { grounding: "image-grounded", citations: [] },
    });
    if (done.type !== "done") throw new Error("No completion");
    const prompt = tutorProvider.streamTutorAnswer.mock.calls[0][0];
    expect(prompt.images).toHaveLength(1);
    expect(prompt.images?.[0]).toMatchObject({
      attachmentId: attachment.id,
      mimeType: "image/png",
      scope: "current",
      data: Buffer.from("image-bytes").toString("base64"),
    });
    const history = await getConversation({
      ...input,
      conversationId: done.conversationId,
    });
    expect(history.messages[0]).toMatchObject({ attachments: [attachment] });
    expect(JSON.stringify(history.messages)).not.toContain("image-bytes");
  });
  it("rejects another user's or another material's attachment before inference", async () => {
    const input = await readyTutorMaterial();
    const attachment = await createChatAttachment({
      materialId: input.materialId,
      userId: owner,
      file: createUploadFile({
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
        name: "photo.jpg",
        type: "image/jpeg",
      }),
    });
    for (const forbidden of [
      { ...input, userId: other },
      { ...input, materialId: (await readyTutorMaterial()).materialId },
    ]) {
      await expect(
        tutorTurn({ ...forbidden, question: "What is this?", attachmentIds: [attachment.id] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    expect(tutorProvider.streamTutorAnswer).not.toHaveBeenCalled();
  });
  it("rejects a replayed turn ID when the attachment set differs", async () => {
    const input = await readyTutorMaterial();
    const first = await createChatAttachment({
      materialId: input.materialId,
      userId: owner,
      file: createUploadFile({
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]),
        name: "one.png",
        type: "image/png",
      }),
    });
    const second = await createChatAttachment({
      materialId: input.materialId,
      userId: owner,
      file: createUploadFile({
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
        name: "two.jpg",
        type: "image/jpeg",
      }),
    });
    const turnId = crypto.randomUUID();
    const done = (
      await tutorTurn({
        ...input,
        question: "What does this show?",
        turnId,
        attachmentIds: [first.id],
      })
    ).at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    await expect(
      tutorTurn({
        ...input,
        conversationId: done.conversationId,
        question: "What does this show?",
        turnId,
        attachmentIds: [second.id],
      }),
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
    expect(tutorProvider.streamTutorAnswer).toHaveBeenCalledTimes(1);
  });
  it("does not duplicate a first turn when two attempts overlap", async () => {
    const input = await readyTutorMaterial();
    const turnId = crypto.randomUUID();
    const request = {
      ...input,
      turnId,
      question: "What is photosynthesis?",
      signal: new AbortController().signal,
    };
    const [first, retry] = await Promise.all([
      prepareTutorTurn(request),
      prepareTutorTurn(request),
    ]);
    const results = await Promise.all([Array.fromAsync(first), Array.fromAsync(retry)]);
    expect(results[0].at(-1)).toEqual(results[1].at(-1));
    expect(await listConversations(input)).toHaveLength(1);
    expect((await getConversation({ ...input, conversationId: turnId })).messages).toHaveLength(2);
  });

  it("returns an explicit unsupported response without calling Gemini for no matches", async () => {
    const input = await readyTutorMaterial();
    const events = await tutorTurn({ ...input, question: "unrelatedquasar" });
    expect(tutorProvider.streamTutorAnswer).not.toHaveBeenCalled();
    expect(events.at(-1)).toMatchObject({
      type: "done",
      message: { grounding: "unsupported", citations: [] },
    });
  });
  it("preserves DOCX headings and never invents page numbers", async () => {
    const file = createUploadFile({
      buffer: createDocx({
        paragraphs: [
          { text: "Photosynthesis", heading: 1 },
          { text: "Photosynthesis converts light into chemical energy." },
        ],
      }),
      name: "notes.docx",
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const created = await createMaterial({ userId: owner, file });
    await processUpload(created);
    await analyzeDocument({ id: created.materialId, userId: owner });
    const events = await tutorTurn({ materialId: created.materialId, userId: owner });
    const done = events.at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    expect(done.message.citations?.[0]).toMatchObject({ sectionHeading: "Photosynthesis" });
    expect(done.message.citations?.[0]).not.toHaveProperty("pageNumber");
  });
  it("enforces readiness and conversation/material/user ownership before inference", async () => {
    const created = await uploadPdf();
    await expect(
      tutorTurn({ materialId: created.materialId, userId: owner }),
    ).rejects.toMatchObject({ code: "NOT_READY" });
    const input = await readyTutorMaterial();
    const done = (await tutorTurn(input)).at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    const second = await readyTutorMaterial();
    for (const forbidden of [{ ...input, userId: other }, second]) {
      await expect(
        getConversation({ ...forbidden, conversationId: done.conversationId }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        tutorTurn({ ...forbidden, conversationId: done.conversationId }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    expect(tutorProvider.streamTutorAnswer).toHaveBeenCalledTimes(1);
  });
  it.each(["invalid", "failure", "cancel", "delete"])(
    "discards an unfinished %s exchange",
    async (scenario) => {
      const input = await readyTutorMaterial();
      const controller = new AbortController();
      tutorProvider.streamTutorAnswer.mockImplementationOnce(async function* () {
        yield { type: "delta", text: "Partial" };
        if (scenario === "failure") throw new TutorError("PROVIDER_ERROR", "Provider failed.");
        if (scenario === "cancel") controller.abort();
        if (scenario === "delete") await deleteMaterial({ id: input.materialId, userId: owner });
        yield {
          type: "answer",
          answer: createTutorAnswer(
            scenario === "invalid" ? { sourceIds: ["S6"], answer: "Invented [S6]." } : {},
          ),
        };
      });
      const iterator = await prepareTutorTurn({
        ...input,
        question: "Photosynthesis?",
        signal: controller.signal,
      });
      await expect(Array.fromAsync(iterator)).rejects.toBeInstanceOf(TutorError);
      expect(await db.select().from(conversations)).toEqual([]);
    },
  );
  it("rejects concurrent stale history without losing a saved exchange", async () => {
    const input = await readyTutorMaterial();
    const done = (await tutorTurn(input)).at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    const turnInput = {
      ...input,
      question: "Photosynthesis?",
      conversationId: done.conversationId,
      signal: new AbortController().signal,
    };
    const first = await prepareTutorTurn(turnInput);
    const second = await prepareTutorTurn(turnInput);
    const results = await Promise.allSettled([Array.fromAsync(first), Array.fromAsync(second)]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(results.find((result) => result.status === "rejected")).toMatchObject({
      reason: { code: "CONFLICT" },
    });
    expect(
      (await getConversation({ ...input, conversationId: done.conversationId })).messages,
    ).toHaveLength(4);
  });
  it("accepts consecutive maximum-length questions including their retrieval separator", async () => {
    const input = await readyTutorMaterial();
    const question = "photosynthesis".padEnd(2_000, "x");
    const done = (await tutorTurn({ ...input, question })).at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    const second = await tutorTurn({ ...input, question, conversationId: done.conversationId });
    expect(second.at(-1)?.type).toBe("done");
  });
  it("rejects a full conversation before retrieval or provider inference", async () => {
    const input = await readyTutorMaterial();
    const done = (await tutorTurn(input)).at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    const saved = await getConversation({ ...input, conversationId: done.conversationId });
    await db
      .update(conversations)
      .set({ messages: Array.from({ length: 50 }, () => saved.messages).flat() })
      .where(eq(conversations.id, done.conversationId));
    await expect(
      tutorTurn({ ...input, conversationId: done.conversationId }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(tutorProvider.streamTutorAnswer).toHaveBeenCalledTimes(1);
  });
  it("rolls back the entire exchange on persistence failure", async () => {
    const input = await readyTutorMaterial();
    await pool.query(
      "ALTER TABLE conversations ADD CONSTRAINT test_reject_conversation CHECK (false)",
    );
    try {
      await expect(tutorTurn(input)).rejects.toMatchObject({ code: "PERSISTENCE_ERROR" });
      expect(await db.select().from(conversations)).toEqual([]);
    } finally {
      await pool.query("ALTER TABLE conversations DROP CONSTRAINT test_reject_conversation");
    }
  });
});

describe("tutor HTTP streaming and tRPC history", () => {
  it("uploads, serves and validates chat image attachments while enforcing ownership", async () => {
    const input = await readyTutorMaterial();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const form = new FormData();
    form.append("file", createUploadFile({ buffer: png, name: "diagram.png", type: "image/png" }));
    const request = new Request(
      `http://localhost:3000/api/materials/${input.materialId}/tutor/attachments`,
      { method: "POST", body: form, headers: { origin: "http://localhost:3000" } },
    );
    const response = await attachmentPOST(request, {
      params: Promise.resolve({ materialId: input.materialId }),
    });
    expect(response.status).toBe(201);
    const metadata = await response.json();
    expect(metadata).toMatchObject({ mimeType: "image/png", fileName: "diagram.png" });
    expect(metadata).not.toHaveProperty("storageId");

    const image = await attachmentGET(new Request("http://localhost:3000/image"), {
      params: Promise.resolve({ materialId: input.materialId, attachmentId: metadata.id }),
    });
    expect(image.status).toBe(200);
    expect(image.headers.get("content-type")).toBe("image/png");
    expect(image.headers.get("cache-control")).toBe("private, no-store");
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(
      new Uint8Array(Buffer.from("image-bytes")),
    );

    transport.createTRPCContext.mockResolvedValueOnce({ session: { user: { id: other } } });
    expect(
      (
        await attachmentGET(new Request("http://localhost:3000/image"), {
          params: Promise.resolve({ materialId: input.materialId, attachmentId: metadata.id }),
        })
      ).status,
    ).toBe(404);

    const spoofed = new FormData();
    spoofed.append(
      "file",
      createUploadFile({ buffer: png, name: "diagram.jpg", type: "image/jpeg" }),
    );
    expect(
      (
        await attachmentPOST(
          new Request("http://localhost:3000/upload", {
            method: "POST",
            body: spoofed,
            headers: { origin: "http://localhost:3000" },
          }),
          { params: Promise.resolve({ materialId: input.materialId }) },
        )
      ).status,
    ).toBe(400);

    await deleteMaterial({ id: input.materialId, userId: owner });
    expect(storage.deleteChatImage).toHaveBeenCalled();
  });
  it("sends SSE deltas then persisted completion with no-store headers", async () => {
    const input = await readyTutorMaterial();
    const response = await tutorPOST(tutorRequest(input.materialId), tutorParams(input.materialId));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("cache-control")).toContain("no-store");
    const events = (await response.text())
      .split("\n\n")
      .filter(Boolean)
      .map((frame) => tutorEventSchema.parse(JSON.parse(frame.split("\ndata: ")[1])));
    expect(events.map((event) => event.type)).toEqual(["delta", "done"]);
    const done = events.at(-1)!;
    if (done.type !== "done") throw new Error("No completion");
    const caller = tutorRouter.createCaller(createCallerContext(owner));
    expect(await caller.listConversations({ materialId: input.materialId })).toHaveLength(1);
    expect(
      (
        await caller.getConversation({
          materialId: input.materialId,
          conversationId: done.conversationId,
        })
      ).messages,
    ).toHaveLength(2);
    await expect(
      tutorRouter
        .createCaller(createCallerContext(other))
        .getConversation({ materialId: input.materialId, conversationId: done.conversationId }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      tutorRouter
        .createCaller(createCallerContext(null))
        .listConversations({ materialId: input.materialId }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
  it("recovers a committed first exchange when its confirmation never reaches the client", async () => {
    const input = await readyTutorMaterial();
    const body = { question: "What is photosynthesis?", turnId: crypto.randomUUID() };
    const first = await tutorPOST(
      tutorRequest(input.materialId, body),
      tutorParams(input.materialId),
    );
    const frames = (await first.text()).split("\n\n");
    const interrupted = new Response(`${frames[0]}\n\n`, { headers: first.headers });
    const signal = new AbortController().signal;
    const onDelta = vi.fn();
    await expect(readTutorStream({ response: interrupted, signal, onDelta })).rejects.toThrow(
      "before confirmation",
    );
    expect(onDelta).toHaveBeenCalled();
    const retry = await tutorPOST(
      tutorRequest(input.materialId, body),
      tutorParams(input.materialId),
    );
    onDelta.mockClear();
    const done = await readTutorStream({ response: retry, signal, onDelta });
    expect(done).toMatchObject({ conversationId: body.turnId });
    expect(onDelta).not.toHaveBeenCalled();
    const history = await getConversation({ ...input, conversationId: done.conversationId });
    expect(history.messages).toHaveLength(2);
    expect(history.messages[1]).toEqual(done.message);
    expect(await listConversations(input)).toHaveLength(1);
    expect(tutorProvider.streamTutorAnswer).toHaveBeenCalledTimes(1);
  });

  it("rejects origin, session, malformed input, foreign ownership and unready material before streaming", async () => {
    const input = await readyTutorMaterial();
    expect(
      (
        await tutorPOST(
          tutorRequest(input.materialId, {}, "https://example.invalid"),
          tutorParams(input.materialId),
        )
      ).status,
    ).toBe(403);
    transport.createTRPCContext.mockResolvedValueOnce({ session: null });
    expect(
      (await tutorPOST(tutorRequest(input.materialId), tutorParams(input.materialId))).status,
    ).toBe(401);
    expect(
      (
        await tutorPOST(
          tutorRequest(input.materialId, { question: "" }),
          tutorParams(input.materialId),
        )
      ).status,
    ).toBe(400);
    expect((await tutorPOST(tutorRequest("invalid"), tutorParams("invalid"))).status).toBe(400);
    transport.createTRPCContext.mockResolvedValueOnce({ session: { user: { id: other } } });
    expect(
      (await tutorPOST(tutorRequest(input.materialId), tutorParams(input.materialId))).status,
    ).toBe(404);
    const pending = await uploadPdf();
    expect(
      (await tutorPOST(tutorRequest(pending.materialId), tutorParams(pending.materialId))).status,
    ).toBe(409);
    expect(tutorProvider.streamTutorAnswer).not.toHaveBeenCalled();
  });
  it("emits a safe error event after a partial stream and saves nothing", async () => {
    const input = await readyTutorMaterial();
    tutorProvider.streamTutorAnswer.mockImplementationOnce(async function* () {
      yield { type: "delta", text: "Partial" };
      throw new Error("private source and key");
    });
    const response = await tutorPOST(tutorRequest(input.materialId), tutorParams(input.materialId));
    const text = await response.text();
    expect(text).toContain("event: error");
    expect(text).not.toContain("private source");
    expect(text).not.toContain("event: done");
    expect(await db.select().from(conversations)).toEqual([]);
  });
  it("cancels provider inference when the response reader disconnects", async () => {
    const input = await readyTutorMaterial();
    const response = await tutorPOST(tutorRequest(input.materialId), tutorParams(input.materialId));
    const reader = response.body!.getReader();
    await reader.read();
    await reader.cancel();
    expect(tutorProvider.streamTutorAnswer.mock.calls[0][0].signal.aborted).toBe(true);
    expect(await db.select().from(conversations)).toEqual([]);
  });
});
