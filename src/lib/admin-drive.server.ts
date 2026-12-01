import { verifyDrivePreviewToken } from "./divhub.server";
import { readDriveFile } from "./drive.server";

const SAFE_INLINE_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

function safeContentType(header: string | null): string {
  const type = header?.split(";")[0]?.trim().toLowerCase() ?? "";
  return SAFE_INLINE_TYPES.has(type) ? type : "application/octet-stream";
}

/** Streams a private Drive file for an admin preview token. Returns null for other paths. */
export async function handleAdminDriveRequest(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/api/admin-drive") return null;
  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405 });
  }

  const fileId = url.searchParams.get("file") ?? "";
  const preview = url.searchParams.get("preview") ?? "";
  if (!verifyDrivePreviewToken(fileId, preview)) {
    return new Response("This preview has expired.", { status: 401 });
  }

  try {
    const driveResponse = await readDriveFile(fileId);
    if (!driveResponse.ok || !driveResponse.body) {
      return new Response("Could not open this file.", { status: 502 });
    }

    const download = url.searchParams.get("download") === "1";
    return new Response(driveResponse.body, {
      status: 200,
      headers: {
        "content-type": safeContentType(driveResponse.headers.get("content-type")),
        "content-disposition": download ? "attachment" : "inline",
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[admin-drive] Could not open file", error);
    return new Response("Could not open this file.", { status: 502 });
  }
}
