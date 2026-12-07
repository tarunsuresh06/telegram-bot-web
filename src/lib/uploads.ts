import "server-only";

import { backendMedia } from "@/lib/backend-client";
import { IMAGE_TOO_LARGE, MAX_IMAGE_BYTES } from "@/lib/constants";
import { UserError } from "@/lib/data/errors";

export type ImageFolder = "qr" | "proofs";
/** The image type from its first bytes. The name and declared type are ignored. */
export function imageExtension(data: Uint8Array): string | null {
  const starts = (...bytes: number[]) => bytes.every((byte, index) => data[index] === byte);
  const ascii = (from: number, to: number) => String.fromCharCode(...data.subarray(from, to));
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return ".png";
  if (starts(0xff, 0xd8, 0xff)) return ".jpg";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return ".gif";
  if (data.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return ".webp";
  return null;
}


export async function uploadImage(data: Uint8Array, folder: ImageFolder, actor: number) {
  if (data.length > MAX_IMAGE_BYTES) throw new UserError(IMAGE_TOO_LARGE);
  const extension = imageExtension(data);
  if (!extension) throw new UserError("Upload a PNG, JPEG, GIF, or WebP image.");
  return backendMedia(folder, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", "X-Staff-Id": String(actor) },
    body: new Uint8Array(data),
  });
}

function mediaPath(stored: string, folder: ImageFolder) {
  return `${folder}?${new URLSearchParams({ reference: stored })}`;
}

export async function fileExists(stored: string | null | undefined, folder: ImageFolder): Promise<boolean> {
  if (!stored) return false;
  const path = mediaPath(stored, folder);
  // HEAD does not have an error body, so only use it to determine availability.
  try {
    return Boolean(await backendMedia(path, { method: "HEAD" }));
  } catch {
    return false;
  }
}

export async function loadImage(stored: string | null, folder: ImageFolder) {
  if (!stored) return null;
  const response = await backendMedia(mediaPath(stored, folder));
  return response ? {
    data: new Uint8Array(await response.arrayBuffer()),
    type: response.headers.get("Content-Type") ?? "application/octet-stream",
  } : null;
}

export async function readUpload(value: FormDataEntryValue | null): Promise<Uint8Array | null> {
  if (!(value instanceof File) || !value.name || value.size === 0) return null;
  return new Uint8Array(await value.arrayBuffer());
}
