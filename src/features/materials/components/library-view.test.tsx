import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/lib/trpc/client", () => ({
  trpc: {
    useUtils: () => ({
      material: { list: { invalidate: vi.fn() } },
      dashboard: { getStats: { invalidate: vi.fn() }, invalidate: vi.fn() },
    }),
  },
}));

import {
  LibraryToolbar,
  MaterialGridCard,
  MaterialListRow,
  LibraryEmptyHero,
  LibraryNoMatches,
  formatBytes,
  type MaterialItem,
  type StatusFilter,
} from "./library-items";

const sampleMaterial: MaterialItem = {
  id: "material-1",
  title: "Cellular Respiration and Photosynthesis",
  fileName: "biology-lecture-4.pdf",
  fileType: "pdf",
  fileSize: 2.5 * 1024 * 1024,
  status: "ready",
  createdAt: new Date("2026-10-15T10:00:00Z"),
};

describe("library components", () => {
  it("formats bytes accurately", () => {
    expect(formatBytes(500 * 1024)).toBe("500.0 KB");
    expect(formatBytes(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });

  it("renders grid card with details, badge, and links", () => {
    const html = renderToStaticMarkup(
      <MaterialGridCard material={sampleMaterial} />,
    );
    expect(html).toContain("Cellular Respiration and Photosynthesis");
    expect(html).toContain("biology-lecture-4.pdf");
    expect(html).toContain("2.5 MB");
    expect(html).toContain("PDF");
    expect(html).toContain("Ready");
    expect(html).toContain('href="/library/material-1"');
    expect(html).toContain('href="/api/materials/material-1/file"');
    expect(html).toContain("Open workspace");
  });

  it("renders list row with proper links and layout", () => {
    const html = renderToStaticMarkup(
      <MaterialListRow material={sampleMaterial} />,
    );
    expect(html).toContain("Cellular Respiration and Photosynthesis");
    expect(html).toContain("biology-lecture-4.pdf");
    expect(html).toContain("PDF");
    expect(html).toContain("Ready");
    expect(html).toContain('href="/library/material-1"');
    expect(html).toContain("Study");
  });

  it("renders toolbar with search, sort, and status filter counts", () => {
    const html = renderToStaticMarkup(
      <LibraryToolbar
        search="respiration"
        onSearchChange={() => {}}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        sort="newest"
        onSortChange={() => {}}
        view="grid"
        onViewChange={() => {}}
        totalCount={10}
        filteredCount={3}
        statusCounts={{
          all: 10,
          ready: 7,
          processing: 2,
          error: 1,
        }}
      />,
    );
    expect(html).toContain('value="respiration"');
    expect(html).toContain("All notes");
    expect(html).toContain("Ready");
    expect(html).toContain("In progress");
    expect(html).toContain("Needs attention");
    expect(html).toContain("Showing 3 of 10 notes");
    expect(html).toContain("Sort:");
  });

  it("renders empty hero when library has no materials", () => {
    const html = renderToStaticMarkup(<LibraryEmptyHero />);
    expect(html).toContain("Start your study library");
    expect(html).toContain("Upload your lecture notes");
  });

  it("renders no matches state when search returns nothing", () => {
    const html = renderToStaticMarkup(
      <LibraryNoMatches
        search="quantum"
        statusFilter="ready"
        onReset={() => {}}
      />,
    );
    expect(html).toContain("No matching lecture notes");
    expect(html).toContain("quantum");
    expect(html).toContain("ready");
    expect(html).toContain("Reset filters &amp; search");
  });
});
