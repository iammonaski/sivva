import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import NotFound from "@/app/not-found";
import { QueryErrorState } from "./query-error-state";

const refetch = async () => {};

describe("Error states", () => {
  it("renders the 404 as a page with a way back home", () => {
    const html = renderToStaticMarkup(<NotFound />);
    expect(html).toMatch(/<h1[^>]*>Page not found<\/h1>/);
    expect(html).toContain('href="/"');
    expect(html).not.toContain('role="alert"');
  });

  it("offers sign-in rather than retrying an unauthorized request", () => {
    const html = renderToStaticMarkup(
      <QueryErrorState
        title="Your library couldn’t load"
        error={{ data: { code: "UNAUTHORIZED" } }}
        refetch={refetch}
        fetchStatus="idle"
      />,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/login"');
    expect(html).not.toContain("Try again");
  });

  it("disables retry while a request is in progress", () => {
    const html = renderToStaticMarkup(
      <QueryErrorState
        title="Search couldn’t load"
        error={new Error("private diagnostics")}
        refetch={refetch}
        fetchStatus="fetching"
      />,
    );
    expect(html).toMatch(/<button[^>]* disabled=""[^>]*>Retrying…<\/button>/);
    expect(html).not.toContain("private diagnostics");
  });
});
