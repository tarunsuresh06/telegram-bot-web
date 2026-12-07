import "server-only";

import { gate } from "@/lib/auth/gate";
import { BackendUnavailable } from "@/lib/data/errors";

export async function mediaRoute(load: () => Promise<Response>): Promise<Response> {
  try {
    await gate("media");
    return await load();
  } catch (error) {
    if (!(error instanceof BackendUnavailable)) throw error;
    return new Response(error.message, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export function notFoundResponse(): Response {
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export function sendImage(image: { data: Uint8Array; type: string } | null): Response {
  if (!image) return notFoundResponse();
  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.type,
      "Content-Length": String(image.data.length),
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
