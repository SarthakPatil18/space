import { getRequestHeaders, getRequestIP } from "@tanstack/react-start/server";

const buckets = new Map<string, number[]>();

/** Address Vercel sets itself. The client-supplied forwarded-for header is not used. */
export function clientAddress(): string {
  try {
    const headers = getRequestHeaders();
    const vercel = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
    if (vercel) return vercel.slice(0, 80);
    const real = headers.get("x-real-ip")?.trim();
    if (real) return real.slice(0, 80);
  } catch {
    // Header helpers throw outside a request.
  }

  try {
    return getRequestIP() || "unknown";
  } catch {
    return "unknown";
  }
}

/** Fixed-window limit. Returns true when the call is allowed. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const windowStart = now - windowMs;
  const recent = (buckets.get(key) ?? []).filter((ts) => ts > windowStart);

  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > 5000) {
    for (const [entry, timestamps] of buckets) {
      if (timestamps.every((ts) => ts <= windowStart)) buckets.delete(entry);
    }
  }

  return true;
}
