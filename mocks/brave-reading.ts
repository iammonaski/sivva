import { vi } from "vitest";

export const braveFetch = vi.fn<typeof fetch>();

export function braveResult(
  overrides: Partial<{ title: string; url: string; description: string }> = {},
) {
  return {
    title: "Photosynthesis: An introduction",
    url: "https://education.example.org/photosynthesis",
    description: "A guide to how plants make sugars.",
    ...overrides,
  };
}

export function braveResponse(...results: unknown[]) {
  return Response.json({ type: "search", web: { results } });
}

export function mockBraveResponse() {
  braveFetch.mockReset().mockImplementation(async () => braveResponse(braveResult()));
  vi.stubGlobal("fetch", braveFetch);
}
