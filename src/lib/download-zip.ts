import { zip } from "fflate";
import { getDriveDownloadUrl, resolveResourceUrl } from "@/lib/divhub";

export type ZipResource = {
  title: string;
  file_path?: string | null;
  file_url?: string | null;
  drive_file_id?: string | null;
};

function isDownloadable(resource: ZipResource): boolean {
  return Boolean(resource.file_path || resource.file_url || resource.drive_file_id);
}

async function resolveDownloadUrl(resource: ZipResource): Promise<string> {
  if (resource.drive_file_id) {
    return getDriveDownloadUrl(resource.drive_file_id);
  }
  return resolveResourceUrl(resource);
}

function extensionOf(filePath: string | null | undefined): string {
  const ext =
    filePath
      ?.split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") ?? "";
  return ext && ext.length <= 5 ? ext : "pdf";
}

function uniqueName(title: string, filePath: string | null | undefined, used: Set<string>): string {
  const ext = extensionOf(filePath);
  const cleaned =
    title
      .replace(/[\\/:*?"<>|]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() || "file";
  const base = cleaned.toLowerCase().endsWith(`.${ext}`) ? cleaned : `${cleaned}.${ext}`;
  let name = base;
  let copy = 2;
  while (used.has(name.toLowerCase())) {
    name = base.replace(new RegExp(`\\.${ext}$`, "i"), ` (${copy}).${ext}`);
    copy += 1;
  }
  used.add(name.toLowerCase());
  return name;
}

export function categoryZipName(code: string | null | undefined, label: string): string {
  const raw = [code, label].filter(Boolean).join("-") || "files";
  return `${raw.replace(/[^\w.-]+/g, "-").replace(/-+/g, "-")}.zip`;
}

/** Packs section files into one zip. PDFs and decks are stored as-is, not recompressed. */
export async function downloadCategoryZip(
  resources: ZipResource[],
  fileName: string,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<{ saved: number; failed: number }> {
  const downloadable = resources.filter(isDownloadable);
  const used = new Set<string>();
  const names = downloadable.map((resource) => uniqueName(resource.title, resource.file_path, used));
  const files: Record<string, Uint8Array> = {};
  let failed = 0;
  let cursor = 0;
  let done = 0;

  async function takeNext(): Promise<void> {
    while (cursor < downloadable.length) {
      if (signal?.aborted) throw new DOMException("Download cancelled", "AbortError");
      const index = cursor;
      cursor += 1;
      const resource = downloadable[index];
      const name = names[index];
      if (!resource || !name) continue;
      try {
        const url = await resolveDownloadUrl(resource);
        const response = await fetch(url, { signal });
        if (!response.ok) throw new Error("Could not fetch file");
        files[name] = new Uint8Array(await response.arrayBuffer());
      } catch (error) {
        if (signal?.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          throw error;
        }
        failed += 1;
      }
      done += 1;
      onProgress(done, downloadable.length);
    }
  }

  const workers = Math.min(4, downloadable.length);
  await Promise.all(Array.from({ length: workers }, () => takeNext()));

  const saved = Object.keys(files).length;
  if (saved === 0) {
    throw new Error("None of these files could be downloaded.");
  }

  const zipped = await new Promise<Uint8Array>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Download cancelled", "AbortError"));
      return;
    }
    zip(files, { level: 0 }, (error, data) => {
      if (error || !data) reject(error ?? new Error("Could not create the zip."));
      else resolve(data);
    });
  });

  const blob = new Blob([zipped], { type: "application/zip" });
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(href);
  return { saved, failed };
}
