import { useEffect, useRef, useState } from "react";
import { Check, Copy, Link2, QrCode, Share2 } from "lucide-react";
import { toast } from "sonner";
import { resourceAbsoluteUrl } from "@/lib/library";

export function ShareActions({ resourceId, title }: { resourceId: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const url = resourceAbsoluteUrl(resourceId);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let cancelled = false;
    void import("qrcode").then((QR) => {
      if (cancelled || !canvasRef.current) return;
      void QR.toCanvas(canvasRef.current, url, {
        margin: 1,
        width: 196,
        color: { dark: "#171717", light: "#ffffff" },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, url]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied");
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy the link.");
    }
  }

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text: title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  function downloadQr() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `${title.replace(/[^\w.-]+/g, "_").slice(0, 80) || "resource"}-qr.png`;
    link.click();
  }

  return (
    <div className="relative">
      <button
        type="button"
        className="inline-flex size-8 items-center justify-center rounded-lg border border-hairline bg-card text-ink hover:bg-hairline-soft sm:size-9"
        aria-expanded={open}
        aria-label="Share this resource"
        title="Share"
        onClick={() => setOpen((value) => !value)}
      >
        <Share2 className="size-4" aria-hidden="true" />
      </button>
      {open ? (
        <div className="absolute right-0 z-20 mt-2 w-[240px] rounded-xl border border-hairline bg-card p-3 shadow-float">
          <p className="text-xs font-medium text-ink">Share this file</p>
          <p className="mt-1 truncate text-[11px] text-mute">{url}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn-primary-sm flex-1 justify-center"
              onClick={() => void share()}
            >
              <Link2 className="size-3.5" aria-hidden="true" />
              Share
            </button>
            <button
              type="button"
              className="btn-ghost-sm justify-center"
              onClick={() => void copyLink()}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              Copy
            </button>
          </div>
          <div className="mt-3 flex flex-col items-center gap-2 border-t border-hairline pt-3">
            <canvas ref={canvasRef} aria-label="QR code for this resource" className="rounded-md" />
            <button type="button" className="btn-ghost-sm" onClick={downloadQr}>
              <QrCode className="size-3.5" aria-hidden="true" />
              Download QR
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
