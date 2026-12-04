import "server-only";
import { z } from "zod";
import { env } from "@/lib/env";
import { ResourceError } from "../resource-error";
import { topicMatcher } from "./topic-match";

const catalogHost = "open.umn.edu";
const catalogBookPath = /^\/opentextbooks\/textbooks\/[^/]+\/?$/;
const educationalText =
  /\b(?:tutorials?|guides?|introductions?|overviews?|lessons?|explained|explainers?|walkthroughs?|how to)\b/i;
const documentationPath = /\/(?:docs?|documentation|reference|manual)(?:\/|$)/i;

const responseSchema = z.object({
  type: z.literal("search"),
  web: z.object({ results: z.array(z.unknown()).max(12) }).optional(),
});
const resultSchema = z.object({
  title: z.string().trim().min(1),
  url: z.url({ protocol: /^https$/, hostname: z.regexes.domain }),
  description: z.string().optional(),
});

type ReadingKind = "web" | "textbooks";

type ReadingResult = {
  title: string;
  url: string;
  source: string;
  type: "Article or tutorial" | "Documentation" | "Open textbook";
  reason: string;
};

function buildQuery(title: string, kind: ReadingKind) {
  // Reserve room for search hints within Brave's 600-character and 75-word limits.
  // Strip syntax from the topic so only our filter can act as a search operator.
  const terms = title
    .replace(/[:"“”()]/gu, " ")
    .trim()
    .split(/\s+/u)
    .map((word) => word.replace(/^-+/u, ""))
    .filter(Boolean)
    .slice(0, 60)
    .join(" ")
    .replace(/\b(?:AND|OR|NOT)\b/g, (word) => word.toLowerCase());
  const bounded = Array.from(terms).slice(0, 250).join("").trimEnd();
  return `${bounded} ${kind === "textbooks" ? `textbook site:${catalogHost}` : "tutorial"}`;
}

const unavailable = () =>
  new ResourceError("UNAVAILABLE", "Brave Search is unavailable right now. Try again in a moment.");

export async function searchBraveReading({
  topicTitle,
  kind,
}: {
  topicTitle: string;
  kind: ReadingKind;
}) {
  if (!env.BRAVE_SEARCH_API_KEY) {
    throw new ResourceError(
      "NOT_CONFIGURED",
      "Web reading and textbook search haven’t been set up for this deployment.",
    );
  }

  const match = topicMatcher(topicTitle);
  if (!match) return [];

  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.search = new URLSearchParams({
    q: buildQuery(topicTitle, kind),
    count: "12",
    result_filter: "web",
    safesearch: "strict",
    spellcheck: "false",
    text_decorations: "false",
    operators: String(kind === "textbooks"),
  }).toString();

  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Accept: "application/json", "X-Subscription-Token": env.BRAVE_SEARCH_API_KEY },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw unavailable();
  }
  if (response.status === 429) {
    throw new ResourceError(
      "QUOTA_EXCEEDED",
      "Brave’s search limit has been reached. Try again later.",
    );
  }
  if (!response.ok) throw unavailable();

  const body: unknown = await response.json().catch(() => null);
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) throw unavailable();
  const items = parsed.data.web?.results ?? [];
  const matches: { result: ReadingResult; key: string; titleMatch: boolean }[] = [];
  let validResults = 0;

  for (const raw of items) {
    const parsedResult = resultSchema.safeParse(raw);
    if (!parsedResult.success) continue;
    const { title, description = "", url: href } = parsedResult.data;
    const link = new URL(href);
    if (link.username || link.password) continue;
    validResults++;

    const isCatalogBook = link.host === catalogHost && catalogBookPath.test(link.pathname);
    const isDocs =
      link.hostname.startsWith("docs.") ||
      link.hostname.endsWith(".readthedocs.io") ||
      documentationPath.test(link.pathname);
    if (kind === "textbooks" ? !isCatalogBook : link.hostname === catalogHost) continue;
    if (kind === "web" && !isDocs && !educationalText.test(`${title} ${description}`)) continue;

    const titleMatch = match(title);
    const terms = titleMatch ?? match(description);
    if (!terms) continue;

    const canonical = new URL(link);
    canonical.hash = "";
    for (const key of [...canonical.searchParams.keys()]) {
      if (/^(?:utm_|fbclid$|gclid$)/i.test(key)) canonical.searchParams.delete(key);
    }
    canonical.searchParams.sort();
    const key = `${canonical.origin}${canonical.pathname.replace(/\/$/, "")}${canonical.search}`;
    matches.push({
      key,
      titleMatch: titleMatch !== null,
      result: {
        title,
        url: link.href,
        source: isCatalogBook ? "Open Textbook Library" : link.hostname.replace(/^www\./, ""),
        type: isCatalogBook ? "Open textbook" : isDocs ? "Documentation" : "Article or tutorial",
        reason: `The ${titleMatch ? "title" : "search snippet"} mentions ${terms}.`,
      },
    });
  }
  if (!validResults && items.length) throw unavailable();

  const unique = new Map<string, ReadingResult>();
  for (const { key, result } of matches.sort(
    (a, b) => Number(b.titleMatch) - Number(a.titleMatch),
  )) {
    if (!unique.has(key)) unique.set(key, result);
    if (unique.size === 5) break;
  }
  return [...unique.values()];
}
