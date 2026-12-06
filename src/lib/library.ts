const SAVED_KEY = "space_saved_resources";
const RECENT_KEY = "space_recent_resources";
const PAGE_KEY = "space_pdf_pages";
export const LIBRARY_EVENT = "space-library-change";

const MAX_SAVED = 200;
const MAX_RECENT = 24;
const MAX_PAGES = 100;

export type RecentEntry = { id: string; viewedAt: number };

function canStore(): boolean {
  return typeof window !== "undefined" && typeof localStorage !== "undefined";
}

function readJson<T>(key: string, fallback: T): T {
  if (!canStore()) return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (!canStore()) return;
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}

function cleanIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === "string" && id.length > 0);
}

export function readSaved(): string[] {
  return cleanIds(readJson<unknown>(SAVED_KEY, [])).slice(0, MAX_SAVED);
}

export function readRecent(): RecentEntry[] {
  const value = readJson<unknown>(RECENT_KEY, []);
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (entry): entry is RecentEntry =>
        !!entry &&
        typeof entry === "object" &&
        typeof (entry as RecentEntry).id === "string" &&
        typeof (entry as RecentEntry).viewedAt === "number",
    )
    .slice(0, MAX_RECENT);
}

export function isSaved(id: string): boolean {
  return readSaved().includes(id);
}

export function toggleSaved(id: string): boolean {
  const current = readSaved();
  const next = current.includes(id)
    ? current.filter((item) => item !== id)
    : [id, ...current].slice(0, MAX_SAVED);
  writeJson(SAVED_KEY, next);
  return next.includes(id);
}

export function removeSaved(id: string) {
  writeJson(
    SAVED_KEY,
    readSaved().filter((item) => item !== id),
  );
}

export function recordView(id: string) {
  if (!id) return;
  const next = [
    { id, viewedAt: Date.now() },
    ...readRecent().filter((entry) => entry.id !== id),
  ].slice(0, MAX_RECENT);
  writeJson(RECENT_KEY, next);
}

export function readPdfPage(id: string): number | null {
  const pages = readJson<Record<string, number>>(PAGE_KEY, {});
  const page = pages[id];
  return typeof page === "number" && page >= 1 ? page : null;
}

export function writePdfPage(id: string, page: number) {
  if (!id || page < 1 || !canStore()) return;
  const pages = readJson<Record<string, number>>(PAGE_KEY, {});
  pages[id] = page;
  const entries = Object.entries(pages).slice(-MAX_PAGES);
  localStorage.setItem(PAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
}

export function resourcePath(id: string): string {
  return `/resources/${id}`;
}

export function resourceAbsoluteUrl(id: string): string {
  if (typeof window === "undefined") return resourcePath(id);
  return `${window.location.origin}${resourcePath(id)}`;
}
