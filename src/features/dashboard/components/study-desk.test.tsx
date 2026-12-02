import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FeaturedLecture, LectureList, LectureTools, LibrarySnapshot } from "./study-desk";

const lecture = {
  id: "lecture-1",
  title: "Momentum and collisions",
  fileName: "week-4.pdf",
  fileType: "pdf",
  status: "ready",
  createdAt: new Date("2026-10-01"),
  lastOpenedAt: new Date("2026-10-03"),
  lastStudyTab: "topics",
  lastTopicId: "topic-2",
  resumeTopic: "Elastic and inelastic collisions",
  outline: [{ id: "topic-2", title: "Elastic and inelastic collisions" }],
};

describe("study desk", () => {
  it("continues at the saved topic", () => {
    const html = renderToStaticMarkup(<FeaturedLecture lecture={lecture} />);
    expect(html).toContain("Continue studying");
    expect(html).toContain("Elastic and inelastic collisions");
    expect(html).toContain('href="/library/lecture-1?tab=topics&amp;topic=topic-2"');
  });

  it.each([
    ["processing", "Check progress"],
    ["error", "Review issue"],
  ])("links a %s lecture to the document without a study tab", (status, label) => {
    const html = renderToStaticMarkup(<FeaturedLecture lecture={{ ...lecture, status }} />);
    expect(html).toContain(label);
    expect(html).toContain('href="/library/lecture-1"');
    expect(html).not.toContain("?tab=");
  });

  it("links to real lecture tabs and individual topics", () => {
    const tools = renderToStaticMarkup(<LectureTools lecture={lecture} />);
    for (const tab of ["topics", "guide", "ask", "resources"]) {
      expect(tools).toContain(`href="/library/lecture-1?tab=${tab}"`);
    }
    const featured = renderToStaticMarkup(
      <FeaturedLecture lecture={{ ...lecture, lastOpenedAt: null }} />,
    );
    expect(featured).toContain('href="/library/lecture-1?tab=topics&amp;topic=topic-2"');
  });

  it("distinguishes the full library count from the latest uploads", () => {
    const html = renderToStaticMarkup(
      <LibrarySnapshot
        totalMaterials={9}
        recentMaterials={[
          lecture,
          { ...lecture, id: "lecture-2", status: "analyzing" },
          { ...lecture, id: "lecture-3", status: "error" },
        ]}
      />,
    );
    expect(html).toMatch(/Library notes<\/dt><dd[^>]*>9<\/dd><dd[^>]*>All uploads<\/dd>/);
    for (const label of ["Ready to study", "In progress", "Needs attention"]) {
      expect(html).toMatch(new RegExp(`${label}</dt><dd[^>]*>1</dd><dd[^>]*>Last 3 uploads</dd>`));
    }
  });

  it("preserves upload dates and statuses in recent notes", () => {
    const html = renderToStaticMarkup(<LectureList items={[lecture]} />);
    expect(html).toMatch(/<time[^>]*datetime="2026-10-01/i);
    expect(html).toContain("PDF");
    expect(html).toContain("Ready");
  });
});
