"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight, DownloadSimple } from "@phosphor-icons/react";
import { ErrorState } from "@/components/shared/error-state";
import { QueryErrorState } from "@/components/shared/query-error-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc/client";

type PdfModule = typeof import("unpdf");
type Pdf = Awaited<ReturnType<PdfModule["getDocumentProxy"]>>;
type PdfPage = Awaited<ReturnType<Pdf["getPage"]>>;

function PdfPageCanvas({
  pdf,
  pageNumber,
  onFailure,
}: {
  pdf: Pdf;
  pageNumber: number;
  onFailure: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [rendered, setRendered] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let task: ReturnType<PdfPage["render"]> | undefined;
    void (async () => {
      try {
        const page = await pdf.getPage(pageNumber);
        if (cancelled || !canvas.current) return;
        const base = page.getViewport({ scale: 1 });
        if (base.width <= 0 || base.height <= 0) throw new Error("Invalid page dimensions.");
        const viewport = page.getViewport({
          scale: Math.min(1600 / base.width, 2400 / base.height),
        });
        const target = canvas.current;
        target.width = Math.max(1, Math.ceil(viewport.width));
        target.height = Math.max(1, Math.ceil(viewport.height));
        task = page.render({ canvas: target, viewport });
        await task.promise;
        if (!cancelled) setRendered(true);
      } catch {
        if (!cancelled) onFailure();
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber, onFailure]);

  return (
    <>
      {!rendered && (
        <Skeleton
          className="mx-auto aspect-[3/4] w-full max-w-[46rem]"
          role="status"
          aria-label={`Rendering PDF page ${pageNumber}`}
        />
      )}
      <canvas
        ref={canvas}
        hidden={!rendered}
        role="img"
        aria-label={`Original PDF, page ${pageNumber} of ${pdf.numPages}`}
        className="mx-auto h-auto max-w-full border border-border bg-white"
      />
    </>
  );
}

function PdfPageNumber({
  page,
  count,
  onPage,
}: {
  page: number;
  count: number;
  onPage: (page: number) => void;
}) {
  const [draft, setDraft] = useState({ page, value: String(page) });
  const value = draft.page === page ? draft.value : String(page);

  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(event) => {
        event.preventDefault();
        const next = Number(value);
        const target = Number.isInteger(next) && next >= 1 && next <= count ? next : page;
        setDraft({ page: target, value: String(target) });
        if (target !== page) onPage(target);
      }}
    >
      <input
        aria-label={`Go to PDF page (1 to ${count})`}
        title="Enter a page number and press Enter"
        type="text"
        inputMode="numeric"
        pattern="[0-9]+"
        maxLength={String(count).length}
        value={value}
        onChange={(event) => setDraft({ page, value: event.target.value })}
        onFocus={(event) => event.currentTarget.select()}
        className="h-11 w-12 rounded-sm border border-input bg-background text-center text-base tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring md:h-8 md:text-sm"
      />
      <span
        className="text-xs whitespace-nowrap text-muted-foreground tabular-nums"
        aria-hidden="true"
      >
        / {count}
      </span>
      <span className="sr-only" role="status">
        Page {page} of {count}
      </span>
    </form>
  );
}

function PdfSource({
  materialId,
  page,
  onPage,
}: {
  materialId: string;
  page: number;
  onPage: (page: number) => void;
}) {
  const [pdf, setPdf] = useState<Pdf | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const pageNumber = pdf ? Math.min(page, pdf.numPages) : page;

  useEffect(() => {
    const controller = new AbortController();
    let loading:
      ReturnType<Awaited<ReturnType<PdfModule["getResolvedPDFJS"]>>["getDocument"]> | undefined;
    void (async () => {
      try {
        const [response, renderer] = await Promise.all([
          fetch(`/api/materials/${encodeURIComponent(materialId)}/preview`, {
            signal: controller.signal,
          }),
          import("unpdf"),
        ]);
        if (!response.ok) throw new Error("The PDF is unavailable.");
        const [bytes, pdfjs] = await Promise.all([
          response.arrayBuffer(),
          renderer.getResolvedPDFJS(),
        ]);
        if (controller.signal.aborted) return;
        renderer.registerImageDecoders();
        loading = pdfjs.getDocument({
          data: new Uint8Array(bytes),
          useSystemFonts: true,
          maxImageSize: 16_777_216,
          canvasMaxAreaInBytes: 64 * 1024 * 1024,
          enableXfa: false,
        });
        const document = await loading.promise;
        if (!controller.signal.aborted) setPdf(document);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => {
      controller.abort();
      if (loading) void loading.destroy().catch(() => {});
    };
  }, [materialId, attempt]);

  // A different page may be readable even when one page fails.
  const [failedPage, setFailedPage] = useState<number | null>(null);
  const onRenderFailure = useCallback(() => setFailedPage(pageNumber), [pageNumber]);

  return (
    <section aria-labelledby="source-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="source-heading" className="text-xl font-medium tracking-tight">
            Original PDF
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">Pages as uploaded.</p>
        </div>
        {pdf && (
          <nav
            aria-label="PDF page navigation"
            className="flex items-center gap-1 rounded-md border border-border bg-surface px-1"
          >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous page"
              disabled={pageNumber <= 1}
              onClick={() => onPage(pageNumber - 1)}
            >
              <CaretLeft aria-hidden="true" />
            </Button>
            <PdfPageNumber page={pageNumber} count={pdf.numPages} onPage={onPage} />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next page"
              disabled={pageNumber >= pdf.numPages}
              onClick={() => onPage(pageNumber + 1)}
            >
              <CaretRight aria-hidden="true" />
            </Button>
          </nav>
        )}
      </div>
      {failed || failedPage === pageNumber ? (
        <ErrorState
          title={failed ? "The PDF preview couldn’t load" : "This page couldn’t be displayed"}
          description="Try the preview again or download the original below."
          actions={
            <Button
              variant="outline"
              onClick={() => {
                setFailed(false);
                setFailedPage(null);
                setPdf(null);
                setAttempt((previous) => previous + 1);
              }}
            >
              Retry preview
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-muted/40 p-2 sm:p-4">
          {pdf ? (
            <PdfPageCanvas
              key={pageNumber}
              pdf={pdf}
              pageNumber={pageNumber}
              onFailure={onRenderFailure}
            />
          ) : (
            <Skeleton
              className="mx-auto aspect-[3/4] w-full max-w-[46rem]"
              role="status"
              aria-label="Loading PDF preview"
            />
          )}
        </div>
      )}
    </section>
  );
}

function DocxSource({ materialId, heading }: { materialId: string; heading: string | null }) {
  const source = trpc.material.getDocxSource.useQuery(
    { id: materialId },
    { staleTime: Infinity, retry: false },
  );
  const reference = useRef<HTMLElement>(null);
  const referencedIndex = heading
    ? (source.data?.findIndex((section) => section.heading === heading) ?? -1)
    : -1;
  useEffect(() => {
    if (referencedIndex >= 0) reference.current?.scrollIntoView({ block: "start" });
  }, [referencedIndex, heading]);

  return (
    <section aria-labelledby="source-heading" className="space-y-5">
      <div>
        <h2 id="source-heading" className="text-xl font-medium tracking-tight">
          Extracted text
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Text and headings from your Word document. Images and original formatting aren’t shown
          here.
        </p>
      </div>
      {source.isLoading ? (
        <div aria-busy="true" aria-label="Loading Word document" className="space-y-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
        </div>
      ) : source.error || (source.isPaused && !source.data) ? (
        <QueryErrorState
          title="The document text couldn’t load"
          error={source.error}
          refetch={source.refetch}
          fetchStatus={source.fetchStatus}
          retryLabel="Retry text preview"
        />
      ) : (
        source.data?.map((section, index) => (
          <section
            key={index}
            ref={index === referencedIndex ? reference : undefined}
            className="scroll-mt-4 border-t border-border pt-5"
          >
            {section.heading && (
              <h3 className="mb-3 text-lg font-medium wrap-anywhere">{section.heading}</h3>
            )}
            {section.text && (
              <p className="max-w-prose text-base leading-8 wrap-anywhere whitespace-pre-wrap">
                {section.text}
              </p>
            )}
          </section>
        ))
      )}
    </section>
  );
}

export function MaterialSource({
  materialId,
  fileType,
  page,
  heading,
  onPage,
}: {
  materialId: string;
  fileType: "pdf" | "docx";
  page: number;
  heading: string | null;
  onPage: (page: number) => void;
}) {
  return (
    <div className="space-y-5">
      {fileType === "pdf" ? (
        <PdfSource materialId={materialId} page={page} onPage={onPage} />
      ) : (
        <DocxSource materialId={materialId} heading={heading} />
      )}
      <Button asChild variant="outline">
        <a href={`/api/materials/${encodeURIComponent(materialId)}/file`} download>
          <DownloadSimple aria-hidden="true" />
          Download original
        </a>
      </Button>
    </div>
  );
}
