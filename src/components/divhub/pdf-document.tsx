import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Focus,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Search,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { readPdfPage, writePdfPage } from "@/lib/library";

type OutlineItem = {
  title: string;
  dest: unknown;
  items?: OutlineItem[];
};

type PdfModule = typeof import("pdfjs-dist");

let pdfModule: Promise<PdfModule> | null = null;

function loadPdfjs(): Promise<PdfModule> {
  if (!pdfModule) {
    pdfModule = import("pdfjs-dist").then((pdfjs) => {
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
      }
      return pdfjs;
    });
  }
  return pdfModule;
}

/** Start loading pdf.js early (e.g. when opening the viewer modal). */
export function prefetchPdfJs(): void {
  void loadPdfjs();
}

/** Warm the reader when a PDF card is hovered. Skips images and slide decks. */
export function prefetchPdfForResource(
  resource: { file_path?: string | null; file_type?: string | null } | null | undefined,
): void {
  if (!resource) return;
  const hint = `${resource.file_path || ""} ${resource.file_type || ""}`.toLowerCase();
  if (/\.(png|jpe?g|webp|gif|svg|pptx?|key)(\?|$)/.test(hint)) return;
  if (/(png|jpe?g|webp|gif|svg|ppt)/.test(resource.file_type || "")) return;
  prefetchPdfJs();
}

export function PdfDocument({
  url,
  resourceId,
  focus,
  onToggleFocus,
  onFallback,
}: {
  url: string;
  resourceId: string;
  focus: boolean;
  onToggleFocus: () => void;
  onFallback: (message: string) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const scrollIntent = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [pageHeights, setPageHeights] = useState<number[]>([]);
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [scale, setScale] = useState(1.2);
  const [fitMode, setFitMode] = useState<"page" | "width" | "manual">("manual");
  const [fullscreen, setFullscreen] = useState(false);
  const [outline, setOutline] = useState<OutlineItem[] | null>(null);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<number[]>([]);
  const [matchIndex, setMatchIndex] = useState(0);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState("");

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setPageHeights([]);
    setMatches([]);
    setSearchNote("");
    setScale(1.2);
    setFitMode("manual");

    void (async () => {
      try {
        const pdfjs = await loadPdfjs();
        const doc = await pdfjs.getDocument({
          url,
          disableAutoFetch: true,
          disableStream: false,
        }).promise;
        if (cancelled) {
          await doc.cleanup();
          return;
        }
        docRef.current = doc;
        setPdfDoc(doc);
        setPageCount(doc.numPages);
        const saved = readPdfPage(resourceId);
        const start = saved && saved <= doc.numPages ? saved : 1;
        scrollIntent.current = start;
        setPage(start);
        const firstPage = await doc.getPage(1);
        const placeholderHeight = firstPage.getViewport({ scale: 1 }).height;
        setPageHeights(Array.from({ length: doc.numPages }, () => placeholderHeight));
        const warmThrough = Math.min(4, doc.numPages);
        for (let index = 2; index <= warmThrough; index += 1) {
          void doc.getPage(index);
        }
        setReady(true);
        void doc.getOutline().then((items) => {
          if (cancelled) return;
          const outlineItems = items as OutlineItem[] | null;
          setOutline(outlineItems && outlineItems.length > 0 ? outlineItems : null);
        });
      } catch (error) {
        if (!cancelled) {
          onFallback(error instanceof Error ? error.message : "Could not open this PDF.");
        }
      }
    })();

    return () => {
      cancelled = true;
      const doc = docRef.current;
      docRef.current = null;
      setPdfDoc(null);
      void doc?.cleanup();
    };
  }, [onFallback, resourceId, url]);

  useEffect(() => {
    if (ready && page >= 1) writePdfPage(resourceId, page);
  }, [page, ready, resourceId]);

  useEffect(() => {
    const stage = stageRef.current;
    const doc = docRef.current;
    if (!ready || !stage || !doc || fitMode === "manual") return;

    const apply = () => {
      void doc.getPage(1).then((pdfPage) => {
        const base = pdfPage.getViewport({ scale: 1 });
        const widthScale = (stage.clientWidth - 32) / base.width;
        const heightScale = (stage.clientHeight - 32) / base.height;
        const fitted = fitMode === "width" ? widthScale : Math.min(widthScale, heightScale);
        const next =
          fitMode === "width"
            ? Math.min(2.5, Math.max(0.4, fitted))
            : Math.min(1, Math.max(0.4, fitted));
        setScale((current) => (Math.abs(current - next) > 0.02 ? next : current));
      });
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [fitMode, ready]);

  useEffect(() => {
    const doc = docRef.current;
    if (!ready || !doc || !pageCount) return;
    let cancelled = false;

    void (async () => {
      const first = await doc.getPage(1);
      if (cancelled) return;
      const estimate = first.getViewport({ scale: 1 }).height;
      setPageHeights(Array.from({ length: doc.numPages }, () => estimate));

      const batchSize = 3;
      for (let start = 1; start <= doc.numPages; start += batchSize) {
        const end = Math.min(doc.numPages, start + batchSize - 1);
        const pages = await Promise.all(
          Array.from({ length: end - start + 1 }, (_, offset) => doc.getPage(start + offset)),
        );
        if (cancelled) return;
        setPageHeights((current) => {
          const next =
            current.length === doc.numPages
              ? [...current]
              : Array.from({ length: doc.numPages }, () => estimate);
          pages.forEach((pdfPage, offset) => {
            next[start + offset - 1] = pdfPage.getViewport({ scale: 1 }).height;
          });
          return next;
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pageCount, ready]);

  useEffect(() => {
    const stage = stageRef.current;
    const target = scrollIntent.current;
    if (!ready || !stage || target == null || pageHeights.length !== pageCount) return;
    const node = stage.querySelector<HTMLElement>(`[data-pdf-page="${target}"]`);
    if (!node) return;
    scrollIntent.current = null;
    const top =
      node.getBoundingClientRect().top - stage.getBoundingClientRect().top + stage.scrollTop;
    stage.scrollTo({ top: Math.max(0, top - 8) });
  }, [page, pageCount, pageHeights.length, ready]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!ready || !stage || pageHeights.length !== pageCount) return;
    let frame = 0;

    const onScroll = () => {
      if (scrollIntent.current != null) return;
      cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const pages = stage.querySelectorAll<HTMLElement>("[data-pdf-page]");
        const edge = stage.getBoundingClientRect().top + 32;
        let next = 1;
        for (const el of pages) {
          if (el.getBoundingClientRect().top - edge <= 48) {
            next = Number(el.dataset.pdfPage) || next;
          } else {
            break;
          }
        }
        setPage((current) => (current === next ? current : next));
      });
    };

    stage.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      stage.removeEventListener("scroll", onScroll);
    };
  }, [pageCount, pageHeights.length, ready]);

  function goToPage(next: number) {
    const target = Math.min(pageCount || 1, Math.max(1, next));
    scrollIntent.current = target;
    setPage(target);
  }

  useEffect(() => {
    if (focus) setOutlineOpen(false);
  }, [focus]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setPage((current) => {
          const target = Math.min(pageCount || current, current + 1);
          scrollIntent.current = target;
          return target;
        });
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPage((current) => {
          const target = Math.max(1, current - 1);
          scrollIntent.current = target;
          return target;
        });
      } else if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        setFitMode("manual");
        setScale((current) => Math.min(3, current * 1.15));
      } else if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        setFitMode("manual");
        setScale((current) => Math.max(0.4, current / 1.15));
      }
    };
    node.addEventListener("keydown", onKey);
    return () => node.removeEventListener("keydown", onKey);
  }, [pageCount]);

  const shownHeights = useMemo(
    () => pageHeights.map((height) => height * scale),
    [pageHeights, scale],
  );

  async function openOutline(item: OutlineItem) {
    const doc = docRef.current;
    if (!doc || !item.dest) return;
    const destination =
      typeof item.dest === "string" ? await doc.getDestination(item.dest) : item.dest;
    const ref = Array.isArray(destination) ? destination[0] : null;
    if (!ref) return;
    const index = await doc.getPageIndex(ref);
    goToPage(index + 1);
    setOutlineOpen(false);
  }

  async function search(term: string) {
    const doc = docRef.current;
    const needle = term.trim().toLowerCase();
    if (!doc || needle.length < 2) {
      setMatches([]);
      setSearchNote(needle ? "Type at least 2 characters." : "");
      return;
    }
    setSearching(true);
    setSearchNote("Searching…");
    const found: number[] = [];
    try {
      for (let index = 1; index <= doc.numPages; index += 1) {
        const pdfPage = await doc.getPage(index);
        const content = await pdfPage.getTextContent();
        const text = content.items
          .map((item) => ("str" in item ? item.str : ""))
          .join(" ")
          .toLowerCase();
        if (text.includes(needle)) found.push(index);
        if (index % 4 === 0) await new Promise((resolve) => window.setTimeout(resolve, 0));
      }
      setMatches(found);
      setMatchIndex(0);
      if (found[0]) goToPage(found[0]);
      setSearchNote(
        found.length === 0 ? "No matches" : `${found.length} page${found.length === 1 ? "" : "s"}`,
      );
    } finally {
      setSearching(false);
    }
  }

  function jumpMatch(direction: 1 | -1) {
    if (matches.length === 0) return;
    const next = (matchIndex + direction + matches.length) % matches.length;
    setMatchIndex(next);
    const target = matches[next];
    if (target) goToPage(target);
  }

  async function toggleFullscreen() {
    const node = frameRef.current;
    if (!node) return;
    if (document.fullscreenElement === node) {
      await document.exitFullscreen();
    } else {
      await node.requestFullscreen();
    }
  }

  return (
    <div
      ref={frameRef}
      tabIndex={0}
      className="flex h-full min-h-0 w-full flex-col bg-background outline-none"
    >
      <div
        className={`flex shrink-0 items-center gap-1.5 border-b border-hairline px-2 py-2 sm:px-3 ${
          focus ? "justify-between" : "flex-wrap"
        }`}
      >
        <button
          type="button"
          className="btn-ghost-sm size-8 justify-center px-0"
          aria-label="Previous page"
          disabled={page <= 1}
          onClick={() => goToPage(page - 1)}
        >
          <ChevronLeft className="size-4" />
        </button>
        <label className="flex items-center gap-1 text-xs text-mute">
          <span className="sr-only">Page</span>
          <input
            value={pageCount ? page : ""}
            inputMode="numeric"
            aria-label="Page number"
            className="h-8 w-12 rounded-md border border-hairline bg-card text-center text-sm text-ink"
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isFinite(next)) {
                goToPage(next);
              }
            }}
          />
          <span>/ {pageCount || "–"}</span>
        </label>
        <button
          type="button"
          className="btn-ghost-sm size-8 justify-center px-0"
          aria-label="Next page"
          disabled={!pageCount || page >= pageCount}
          onClick={() => goToPage(page + 1)}
        >
          <ChevronRight className="size-4" />
        </button>

        {focus ? null : (
          <>
            <span className="mx-1 hidden h-5 w-px bg-hairline sm:block" />

            <button
              type="button"
              className="btn-ghost-sm size-8 justify-center px-0"
              aria-label="Zoom out"
              onClick={() => {
                setFitMode("manual");
                setScale((current) => Math.max(0.4, current / 1.15));
              }}
            >
              <Minus className="size-4" />
            </button>
            <button
              type="button"
              className="btn-ghost-sm h-8 px-2 text-xs tabular-nums"
              aria-label="Fit page"
              onClick={() => setFitMode("page")}
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              className="btn-ghost-sm size-8 justify-center px-0"
              aria-label="Zoom in"
              onClick={() => {
                setFitMode("manual");
                setScale((current) => Math.min(3, current * 1.15));
              }}
            >
              <Plus className="size-4" />
            </button>
            <button
              type="button"
              className="btn-ghost-sm h-8 px-2 text-xs"
              onClick={() => setFitMode("width")}
            >
              Fit width
            </button>

            <form
              className="ml-auto flex min-w-[160px] flex-1 items-center gap-1 sm:max-w-xs sm:flex-none"
              onSubmit={(event) => {
                event.preventDefault();
                void search(query);
              }}
            >
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search in PDF"
                aria-label="Search in PDF"
                className="h-8 min-w-0 flex-1 rounded-md border border-hairline bg-card px-2 text-sm text-ink placeholder:text-faint"
              />
              <button
                type="submit"
                className="btn-ghost-sm size-8 justify-center px-0"
                aria-label="Search document"
              >
                {searching ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Search className="size-3.5" />
                )}
              </button>
            </form>
            {matches.length > 1 ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="btn-ghost-sm size-8 justify-center px-0"
                  aria-label="Previous match"
                  onClick={() => jumpMatch(-1)}
                >
                  <ChevronLeft className="size-3.5" />
                </button>
                <span className="text-[11px] text-mute">
                  {matchIndex + 1}/{matches.length}
                </span>
                <button
                  type="button"
                  className="btn-ghost-sm size-8 justify-center px-0"
                  aria-label="Next match"
                  onClick={() => jumpMatch(1)}
                >
                  <ChevronRight className="size-3.5" />
                </button>
              </div>
            ) : searchNote ? (
              <span className="text-[11px] text-mute">{searchNote}</span>
            ) : null}

            {outline ? (
              <button
                type="button"
                className="btn-ghost-sm size-8 justify-center px-0"
                aria-pressed={outlineOpen}
                aria-label="Table of contents"
                onClick={() => setOutlineOpen((value) => !value)}
              >
                <List className="size-4" />
              </button>
            ) : null}
            <button
              type="button"
              className="btn-ghost-sm size-8 justify-center px-0"
              aria-pressed={false}
              aria-label="Focus mode"
              onClick={onToggleFocus}
            >
              <Focus className="size-4" />
            </button>
            <button
              type="button"
              className="btn-ghost-sm size-8 justify-center px-0"
              aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
              onClick={() => void toggleFullscreen()}
            >
              {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        {outlineOpen && outline ? (
          <nav
            aria-label="Document outline"
            className="hidden w-56 shrink-0 overflow-y-auto border-r border-hairline p-3 sm:block"
          >
            <OutlineList items={outline} onOpen={(item) => void openOutline(item)} />
          </nav>
        ) : null}
        <div
          ref={stageRef}
          className={`min-h-0 flex-1 overflow-auto overscroll-contain bg-hairline-soft/70 ${focus ? "p-2 sm:p-4" : "p-3"}`}
        >
          {!ready || !pdfDoc || pageHeights.length !== pageCount ? (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-mute">
              <Loader2 className="size-4 animate-spin" />
              Opening document…
            </div>
          ) : (
            <div className="mx-auto flex w-fit flex-col gap-4">
              {outlineOpen && outline ? (
                <nav
                  aria-label="Document outline"
                  className="mb-3 rounded-xl border border-hairline bg-card p-3 sm:hidden"
                >
                  <OutlineList items={outline} onOpen={(item) => void openOutline(item)} />
                </nav>
              ) : null}
              {shownHeights.map((height, index) => (
                <PdfPageCanvas
                  key={index + 1}
                  doc={pdfDoc}
                  pageNumber={index + 1}
                  scale={scale}
                  height={height}
                  rootRef={stageRef}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PdfPageCanvas({
  doc,
  pageNumber,
  scale,
  height,
  rootRef,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  height: number;
  rootRef: RefObject<HTMLDivElement | null>;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(pageNumber <= 2);

  useEffect(() => {
    const shell = shellRef.current;
    const root = rootRef.current;
    if (!shell || !root) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setNear(entry.isIntersecting);
      },
      { root, rootMargin: "900px 0px" },
    );
    observer.observe(shell);
    return () => observer.disconnect();
  }, [rootRef]);

  useEffect(() => {
    if (!near) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;

    void (async () => {
      const pdfPage = await doc.getPage(pageNumber);
      if (cancelled) return;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = pdfPage.getViewport({ scale: scale * pixelRatio });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${viewport.width / pixelRatio}px`;
      canvas.style.height = `${viewport.height / pixelRatio}px`;
      task = pdfPage.render({ canvas, viewport });
      try {
        await task.promise;
      } catch {
        // A newer render cancelled this one.
      }
    })();

    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [doc, near, pageNumber, scale]);

  return (
    <div
      ref={shellRef}
      data-pdf-page={pageNumber}
      style={{ minHeight: height }}
      className="flex justify-center"
    >
      {near ? <canvas ref={canvasRef} className="bg-white shadow-whisper" /> : null}
    </div>
  );
}

function OutlineList({
  items,
  onOpen,
}: {
  items: OutlineItem[];
  onOpen: (item: OutlineItem) => void;
}) {
  return (
    <ul className="space-y-1 text-sm">
      {items.map((item, index) => (
        <li key={`${item.title}-${index}`}>
          <button
            type="button"
            className="w-full truncate rounded-md px-2 py-1 text-left text-ink hover:bg-hairline-soft"
            onClick={() => onOpen(item)}
          >
            {item.title || "Untitled"}
          </button>
          {item.items && item.items.length > 0 ? (
            <div className="ml-3">
              <OutlineList items={item.items} onOpen={onOpen} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
