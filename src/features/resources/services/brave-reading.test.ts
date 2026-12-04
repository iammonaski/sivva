import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "@/lib/env";
import {
  braveFetch,
  braveResponse,
  braveResult,
  mockBraveResponse,
} from "../../../../mocks/brave-reading";
import { searchBraveReading } from "./brave-reading";

const searchWeb = (topicTitle = "Photosynthesis") =>
  searchBraveReading({ topicTitle, kind: "web" });
const searchTextbooks = (topicTitle = "Biology") =>
  searchBraveReading({ topicTitle, kind: "textbooks" });

beforeEach(mockBraveResponse);
afterEach(() => vi.unstubAllGlobals());

describe("Brave reading discovery", () => {
  it("sends only a bounded topic query to the fixed endpoint with the key in a header", async () => {
    await expect(searchWeb()).resolves.toEqual([
      {
        title: "Photosynthesis: An introduction",
        url: "https://education.example.org/photosynthesis",
        source: "education.example.org",
        type: "Article or tutorial",
        reason: "The title mentions “Photosynthesis”.",
      },
    ]);
    const [request, options] = braveFetch.mock.calls[0];
    const url = new URL(String(request));
    expect(url.origin + url.pathname).toBe("https://api.search.brave.com/res/v1/web/search");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      q: "Photosynthesis tutorial",
      result_filter: "web",
      safesearch: "strict",
      spellcheck: "false",
      text_decorations: "false",
      operators: "false",
    });
    expect(url.href).not.toContain("test_brave_key");
    expect(options).toMatchObject({
      headers: { "X-Subscription-Token": "test_brave_key" },
      cache: "no-store",
      redirect: "error",
      signal: expect.any(AbortSignal),
    });
    await searchWeb("𠮷𠮷𠮷 ".repeat(150));
    const longQuery = new URL(String(braveFetch.mock.calls[1][0])).searchParams.get("q")!;
    expect(longQuery.length).toBeLessThanOrEqual(600);
    expect(longQuery.split(/\s+/)).toHaveLength(61);
    expect(longQuery).not.toContain("�");
  });

  it("prioritizes title matches, labels documentation and deduplicates tracking variants", async () => {
    braveFetch.mockResolvedValueOnce(
      braveResponse(
        braveResult({
          title: "A guide to light",
          description: "Photosynthesis overview",
          url: "https://education.example.org/plant/?utm_source=test#light",
        }),
        braveResult({
          title: "Photosynthesis docs",
          url: "https://docs.example.org/light#reference",
          description: "",
        }),
        braveResult({
          title: "Photosynthesis guide",
          url: "https://education.example.org/plant#photosynthesis",
        }),
        braveResult({
          title: "A guide to chlorophyll",
          description: "A lesson about Photosynthesis",
          url: "https://education.example.org/chlorophyll",
        }),
        braveResult({
          title: "A guitar tutorial",
          description: "Unrelated",
          url: "https://education.example.org/guitar",
        }),
        braveResult({
          title: "Photosynthesis shopping results",
          description: "Buy now",
          url: "https://shopping.example.org/search",
        }),
        braveResult({
          title: "Photosynthesis textbook introduction",
          url: "https://open.umn.edu/opentextbooks/textbooks/photosynthesis",
        }),
        braveResult({ url: "http://education.example.org/photosynthesis" }),
        braveResult({ url: "javascript:alert(1)" }),
        braveResult({ url: "https://reader:password@education.example.org/photosynthesis" }),
        { title: "Missing URL" },
      ),
    );
    const results = await searchWeb();
    expect(results.map(({ url, type, reason }) => ({ url, type, reason }))).toEqual([
      {
        url: "https://docs.example.org/light#reference",
        type: "Documentation",
        reason: "The title mentions “Photosynthesis”.",
      },
      {
        url: "https://education.example.org/plant#photosynthesis",
        type: "Article or tutorial",
        reason: "The title mentions “Photosynthesis”.",
      },
      {
        url: "https://education.example.org/chlorophyll",
        type: "Article or tutorial",
        reason: "The search snippet mentions “Photosynthesis”.",
      },
    ]);
  });

  it("only accepts relevant Open Textbook Library book detail pages, never a lookalike or search page", async () => {
    braveFetch.mockResolvedValueOnce(
      braveResponse(
        braveResult({
          title: "General Biology",
          url: "https://open.umn.edu/opentextbooks/textbooks/general-biology",
        }),
        braveResult({
          title: "Biology",
          url: "https://open.umn.edu.example.org/opentextbooks/textbooks/general-biology",
        }),
        braveResult({
          title: "Biology textbooks",
          url: "https://open.umn.edu/opentextbooks/textbooks?query=biology",
        }),
        braveResult({
          title: "Geology textbook",
          description: "Rocks",
          url: "https://open.umn.edu/opentextbooks/textbooks/geology",
        }),
      ),
    );
    await expect(searchTextbooks()).resolves.toEqual([
      {
        title: "General Biology",
        url: "https://open.umn.edu/opentextbooks/textbooks/general-biology",
        source: "Open Textbook Library",
        type: "Open textbook",
        reason: "The title mentions “Biology”.",
      },
    ]);
    const params = new URL(String(braveFetch.mock.calls[0][0])).searchParams;
    expect(params.get("q")).toBe("Biology textbook site:open.umn.edu");
    expect(params.get("operators")).toBe("true");
    await searchTextbooks('biology OR -site:example.org "guide"');
    const query = new URL(String(braveFetch.mock.calls[1][0])).searchParams.get("q");
    expect(query).toBe("biology or site example.org guide textbook site:open.umn.edu");
  });

  it("distinguishes empty results, caps matches, and skips unsearchable topics", async () => {
    await expect(searchWeb("the & --")).resolves.toEqual([]);
    expect(braveFetch).not.toHaveBeenCalled();
    braveFetch.mockResolvedValueOnce(Response.json({ type: "search" }));
    await expect(searchWeb()).resolves.toEqual([]);
    braveFetch.mockResolvedValueOnce(
      braveResponse(
        ...Array.from({ length: 8 }, (_, index) =>
          braveResult({ url: `https://education.example.org/photosynthesis-${index}` }),
        ),
      ),
    );
    await expect(searchWeb()).resolves.toHaveLength(5);
  });

  it("reports configuration, quota, and upstream errors without leaking provider messages", async () => {
    const key = env.BRAVE_SEARCH_API_KEY;
    try {
      env.BRAVE_SEARCH_API_KEY = undefined;
      await expect(searchWeb()).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
      expect(braveFetch).not.toHaveBeenCalled();
    } finally {
      env.BRAVE_SEARCH_API_KEY = key;
    }
    braveFetch.mockResolvedValueOnce(new Response(null, { status: 429 }));
    await expect(searchWeb()).rejects.toMatchObject({ code: "QUOTA_EXCEEDED" });
    braveFetch.mockResolvedValueOnce(braveResponse({ unrelated: true }));
    await expect(searchWeb()).rejects.toMatchObject({ code: "UNAVAILABLE" });
    braveFetch.mockResolvedValueOnce(Response.json({ unexpected: true }));
    await expect(searchWeb()).rejects.toMatchObject({ code: "UNAVAILABLE" });
    braveFetch.mockRejectedValueOnce(new Error("internal provider info"));
    await expect(searchWeb()).rejects.toMatchObject({
      code: "UNAVAILABLE",
      message: "Brave Search is unavailable right now. Try again in a moment.",
    });
  });
});
