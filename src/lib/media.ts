import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";

const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

export function notFoundResponse(): Response {
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/** Sends an image the caller has already resolved inside an allowed folder, or a 404. */
export async function sendImage(file: string | null): Promise<Response> {
  if (!file) return notFoundResponse();
  let data: Buffer;
  try {
    data = await readFile(file);
  } catch {
    return notFoundResponse();
  }
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream",
      "Content-Length": String(data.length),
      // Staff-only, and the same URL shows a new image after a replace.
      "Cache-Control": "private, no-cache",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** An id from the URL, or null when it is not a whole number. */
export function mediaId(value: string): number | null {
  if (!/^[0-9]+$/.test(value)) return null;
  const id = Number(value);
  return id <= 2_147_483_647 ? id : null;
}
