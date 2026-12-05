import "server-only";
import { mkdir, realpath, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { IMAGE_TOO_LARGE, MAX_IMAGE_BYTES } from "@/lib/constants";
import { UserError } from "@/lib/data/errors";
import { env } from "@/lib/env";

// Port of bot/web/uploads.py. Files live in the bot's data folder, and the
// database stores their paths relative to the bot's project root (FILES_ROOT),
// e.g. data/qr/upi-3.png, which is how the bot resolves them.

export const qrDir = () => path.join(env().dataDir, "qr");
export const proofsDir = () => path.join(env().dataDir, "proofs");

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

function isInside(child: string, parent: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

/** The value stored in the database for a file on disk. */
export function toStoredPath(file: string): string {
  const { filesRoot } = env();
  const resolved = path.resolve(file);
  if (!isInside(resolved, filesRoot)) return resolved;
  return path.relative(filesRoot, resolved).split(path.sep).join("/");
}

/** The file a stored value points at. */
export function resolveStored(stored: string | null | undefined): string | null {
  const value = stored?.trim();
  if (!value) return null;
  return path.isAbsolute(value) ? value : path.join(env().filesRoot, value);
}

function asStorageError(error: unknown): UserError | null {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  if (code === "EACCES" || code === "EPERM" || code === "EROFS" || code === "ENOSPC") {
    return new UserError("The server could not store that image. Check that the data folder is writable, then try again.");
  }
  return null;
}

/** Validates and writes an upload as `<dir>/<stem><ext>`. Returns the stored path. */
export async function saveImage(data: Uint8Array, dir: string, stem: string): Promise<string> {
  if (data.length > MAX_IMAGE_BYTES) throw new UserError(IMAGE_TOO_LARGE);
  const extension = imageExtension(data);
  if (!extension) throw new UserError("Upload a PNG, JPEG, GIF, or WebP image.");
  const file = path.join(dir, `${stem}${extension}`);
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, data);
  } catch (error) {
    const storage = asStorageError(error);
    if (storage) throw storage;
    throw error;
  }
  return toStoredPath(file);
}

export async function fileExists(stored: string | null | undefined): Promise<boolean> {
  const file = resolveStored(stored);
  if (!file) return false;
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

/** The real path of a stored file, only when it is a file inside `allowedDir`. */
export async function resolvedFile(stored: string | null | undefined, allowedDir: string): Promise<string | null> {
  const file = resolveStored(stored);
  if (!file) return null;
  try {
    const [real, root] = await Promise.all([realpath(file), realpath(allowedDir)]);
    if (!isInside(real, root) || !(await stat(real)).isFile()) return null;
    return real;
  } catch {
    return null;
  }
}

/** Deletes a stored file, but only inside `allowedDir`. Missing files are ignored. */
export async function deleteStoredFile(stored: string | null | undefined, allowedDir: string): Promise<void> {
  const file = await resolvedFile(stored, allowedDir);
  if (!file) return;
  try {
    await unlink(file);
  } catch {
    // Already gone.
  }
}

export async function readUpload(value: FormDataEntryValue | null): Promise<Uint8Array | null> {
  if (!(value instanceof File) || !value.name || value.size === 0) return null;
  return new Uint8Array(await value.arrayBuffer());
}
