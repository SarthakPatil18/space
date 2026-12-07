import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Download,
  FileText,
  Focus,
  Image as ImageIcon,
  Loader2,
  Presentation,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getDriveDownloadUrl,
  getDrivePreviewUrl,
  getSlidesEmbedUrl,
  getSlidesPresentationId,
  getSlidesViewUrl,
  resolveResourceUrl,
} from "@/lib/divhub";
import { recordView } from "@/lib/library";
import { PdfDocument, prefetchPdfJs } from "./pdf-document";
import { SaveButton } from "./save-button";
import { ShareActions } from "./share-panel";

export type ModalResource = {
  id: string;
  title: string;
  file_path?: string | null;
  file_url?: string | null;
  file_size?: number | null;
  exam_type?: string | null;
  year?: number | null;
  drive_file_id?: string | null;
  previewUrl?: string | null;
} | null;

function getFileType(fileOrPath: string): "image" | "ppt" | "pdf" {
  const ext = fileOrPath.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(ext)) return "image";
  if (["ppt", "pptx", "key"].includes(ext)) return "ppt";
  return "pdf";
}

const GOOGLE_PREVIEW_LIMIT = 20 * 1024 * 1024;

async function readContentLength(fileUrl: string): Promise<number | null> {
  try {
    const head = await fetch(fileUrl, { method: "HEAD" });
    const length = Number(head.headers.get("content-length"));
    if (head.ok && Number.isFinite(length) && length > 0) return length;
  } catch {
    return null;
  }
  return null;
}

function isMobileUser(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.innerWidth <= 768 ||
    /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|WPDesktop/i.test(navigator.userAgent)
  );
}

export function PdfViewerModal({
  resource,
  onClose,
  initialFocus = false,
}: {
  resource: ModalResource;
  onClose: () => void;
  initialFocus?: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [isMobile, setIsMobile] = useState<boolean>(() => isMobileUser());
  const [focus, setFocus] = useState(initialFocus);
  const [pdfFallback, setPdfFallback] = useState(false);
  const [tooLarge, setTooLarge] = useState(false);

  const fileType = resource ? getFileType(resource.file_path || resource.title) : "pdf";
  const usePdfReader =
    fileType === "pdf" && !resource?.drive_file_id && Boolean(url) && !pdfFallback;

  const handlePdfFallback = useCallback((message: string) => {
    console.error(message);
    setPdfFallback(true);
  }, []);

  async function handleDownload() {
    if (!resource) return;
    const slidesId = getSlidesPresentationId(resource.id);
    if (slidesId) {
      window.open(getSlidesViewUrl(slidesId), "_blank", "noopener,noreferrer");
      return;
    }
    if (!url) return;
    if (resource.previewUrl) {
      const downloadUrl = resource.previewUrl.includes("download=1")
        ? resource.previewUrl
        : `${resource.previewUrl}${resource.previewUrl.includes("?") ? "&" : "?"}download=1`;
      window.open(downloadUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (resource.drive_file_id) {
      window.open(getDriveDownloadUrl(resource.drive_file_id), "_blank", "noopener,noreferrer");
      return;
    }
    try {
      setDownloading(true);
      const response = await fetch(url);
      if (!response.ok) throw new Error("Failed to fetch file");
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const ext = resource.file_path?.split(".").pop() || "pdf";
      a.download = resource.title.toLowerCase().endsWith(`.${ext}`)
        ? resource.title
        : `${resource.title}.${ext}`;
      a.click();
      URL.revokeObjectURL(blobUrl);
    } catch (downloadError) {
      toast.error(
        downloadError instanceof Error ? downloadError.message : "Could not download this file.",
      );
    } finally {
      setDownloading(false);
    }
  }

  useEffect(() => {
    if (!resource) return;
    recordView(resource.id);
    setFocus(initialFocus);
    setPdfFallback(false);
  }, [initialFocus, resource]);

  useEffect(() => {
    if (!resource) return;

    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA")
      ) {
        return;
      }
      if (focus) {
        setFocus(false);
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [focus, onClose, resource]);

  useEffect(() => {
    if (!resource) {
      setUrl(null);
      setError(null);
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError(null);
    setUrl(null);
    setTooLarge(false);
    setIsMobile(isMobileUser());
    prefetchPdfJs();

    const finish = (resolvedUrl: string, oversized: boolean) => {
      if (!isMounted) return;
      setUrl(resolvedUrl);
      setTooLarge(oversized);
      setLoading(false);
    };

    if (resource.previewUrl) {
      finish(resource.previewUrl, false);
      return () => {
        isMounted = false;
      };
    }

    if (resource.drive_file_id) {
      finish(getDrivePreviewUrl(resource.drive_file_id), false);
      return () => {
        isMounted = false;
      };
    }

    const slidesId = getSlidesPresentationId(resource.id);
    if (slidesId) {
      finish(getSlidesEmbedUrl(slidesId), false);
      return () => {
        isMounted = false;
      };
    }

    resolveResourceUrl(resource)
      .then(async (resolvedUrl) => {
        if (!isMounted) return;
        const known = resource.file_size;
        const ppt = getFileType(resource.file_path || resource.title) === "ppt";
        if (!ppt) {
          finish(resolvedUrl, false);
          return;
        }
        if (typeof known === "number" && known > GOOGLE_PREVIEW_LIMIT) {
          finish(resolvedUrl, true);
          return;
        }
        if (typeof known === "number" && known > 0) {
          finish(resolvedUrl, false);
          return;
        }
        const measured = await readContentLength(resolvedUrl);
        finish(resolvedUrl, measured == null || measured > GOOGLE_PREVIEW_LIMIT);
      })
      .catch((err) => {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to load document preview.");
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [resource]);

  if (!resource) return null;

  const googleDocsViewerUrl = url
    ? `https://docs.google.com/gview?url=${encodeURIComponent(url)}&embedded=true`
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative flex h-[100dvh] w-screen flex-col overflow-hidden bg-card pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-hairline bg-background px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="min-w-0 flex-1 pr-1">
            <h2 className="flex items-center gap-2 truncate text-sm font-semibold text-ink sm:text-base">
              {focus ? null : fileType === "image" ? (
                <ImageIcon className="size-4 shrink-0 text-primary sm:size-5" />
              ) : fileType === "ppt" ? (
                <Presentation className="size-4 shrink-0 text-primary sm:size-5" />
              ) : (
                <FileText className="size-4 shrink-0 text-primary sm:size-5" />
              )}
              <span className="truncate">{resource.title}</span>
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {focus ? (
              <button
                type="button"
                className="btn-ghost-sm h-8 sm:h-9"
                onClick={() => setFocus(false)}
              >
                Exit focus
              </button>
            ) : (
              <>
                <SaveButton resourceId={resource.id} />
                <ShareActions resourceId={resource.id} title={resource.title} />
                {!usePdfReader ? (
                  <button
                    type="button"
                    onClick={() => setFocus(true)}
                    className="inline-flex size-8 items-center justify-center rounded-lg border border-hairline bg-card text-ink hover:bg-hairline-soft sm:size-9"
                    aria-pressed={false}
                    aria-label="Focus mode"
                    title="Focus mode"
                  >
                    <Focus className="size-4" />
                  </button>
                ) : null}
                {url ? (
                  <button
                    type="button"
                    onClick={() => void handleDownload()}
                    disabled={downloading}
                    className="btn-primary-sm inline-flex h-8 items-center gap-1.5 px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
                    title="Download file"
                    aria-label="Download file"
                  >
                    {downloading ? (
                      <Loader2 className="size-3.5 animate-spin sm:size-4" />
                    ) : (
                      <Download className="size-3.5 sm:size-4" />
                    )}
                    <span className="hidden sm:inline">
                      {downloading ? "Downloading..." : "Download"}
                    </span>
                  </button>
                ) : null}
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-mute transition-colors hover:bg-hairline-soft hover:text-ink sm:size-9"
              aria-label="Close preview"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="relative flex h-full w-full flex-1 flex-col items-center justify-center overflow-hidden bg-black/5 p-0 dark:bg-black/40 sm:p-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center space-y-3 p-8 text-center">
              <Loader2 className="size-8 animate-spin text-primary" />
              <p className="text-sm font-medium text-mute">Generating secure preview link...</p>
            </div>
          ) : error ? (
            <div className="flex max-w-md flex-col items-center justify-center space-y-3 p-8 text-center">
              <AlertCircle className="size-10 text-destructive" />
              <h3 className="text-base font-semibold text-ink">Failed to load preview</h3>
              <p className="text-sm text-mute">{error}</p>
              <button type="button" onClick={onClose} className="btn-ghost-sm mt-2">
                Close preview
              </button>
            </div>
          ) : url && tooLarge ? (
            <div className="flex max-w-md flex-col items-center justify-center space-y-3 p-8 text-center">
              <Presentation className="size-10 text-mute" />
              <h3 className="text-base font-semibold text-ink">
                This deck is too large to preview
              </h3>
              <p className="text-sm text-mute">
                The in-page viewer stops at 20 MB. Download the file and open it in PowerPoint.
              </p>
              <button
                type="button"
                onClick={() => void handleDownload()}
                disabled={downloading}
                className="btn-primary-sm mt-2"
              >
                {downloading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                {downloading ? "Downloading..." : "Download"}
              </button>
            </div>
          ) : url && usePdfReader ? (
            <PdfDocument
              url={url}
              resourceId={resource.id}
              focus={focus}
              onToggleFocus={() => setFocus((value) => !value)}
              onFallback={handlePdfFallback}
            />
          ) : url ? (
            resource.drive_file_id || getSlidesPresentationId(resource.id) ? (
              <iframe
                src={url}
                title={resource.title}
                className="h-full w-full border-0"
                allow="autoplay"
              />
            ) : fileType === "image" ? (
              <div className="flex h-full w-full items-center justify-center overflow-auto p-2">
                <img
                  src={url}
                  alt={resource.title}
                  className="max-h-full max-w-full rounded-lg border border-hairline object-contain shadow-2xl"
                />
              </div>
            ) : fileType === "ppt" ? (
              <iframe
                src={googleDocsViewerUrl}
                title={resource.title}
                className="h-full w-full border-0"
              />
            ) : (
              <iframe
                src={isMobile ? googleDocsViewerUrl : `${url}#toolbar=1&navpanes=0&zoom=page-fit`}
                title={resource.title}
                className="h-full w-full border-0"
              />
            )
          ) : null}
        </div>
      </div>
    </div>
  );
}
