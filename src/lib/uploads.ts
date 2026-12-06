import "server-only";
import { randomUUID } from "node:crypto";
import { readFile, realpath, stat } from "node:fs/promises";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import path from "node:path";

import { IMAGE_TOO_LARGE, MAX_IMAGE_BYTES } from "@/lib/constants";
import { UserError } from "@/lib/data/errors";
import { env } from "@/lib/env";

import { mediaStorage } from "@/lib/media-storage";

export type ImageFolder = "qr" | "proofs";

const OBJECT_REFERENCE = /^s3:((qr|proofs)\/[a-zA-Z0-9_-]+\.(?:png|jpe?g|gif|webp))$/;
const TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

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

function objectKey(stored: string, folder?: ImageFolder): string | null {
  const match = OBJECT_REFERENCE.exec(stored);
  return match && (!folder || match[2] === folder) ? match[1] : null;
}

/** Each replacement gets a new key, so the old image survives until the database update. */
export async function saveImage(data: Uint8Array, folder: ImageFolder): Promise<string> {
  if (data.length > MAX_IMAGE_BYTES) throw new UserError(IMAGE_TOO_LARGE);
  const extension = imageExtension(data);
  if (!extension) throw new UserError("Upload a PNG, JPEG, GIF, or WebP image.");
  const key = `${folder}/${randomUUID()}${extension}`;
  try {
    const { client, bucket } = mediaStorage();
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: data, ContentType: TYPES[extension] }));
  } catch (error) {
    console.error("Could not upload media to object storage.", error);
    throw new UserError("The server could not store that image. Check the object storage configuration, then try again.");
  }
  return `s3:${key}`;
}

export async function fileExists(stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const key = objectKey(stored);
  if (!key) return Boolean(await legacyFile(stored));
  try {
    const { client, bucket } = mediaStorage();
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

async function legacyFile(stored: string, folder?: ImageFolder): Promise<string | null> {
  if (stored.startsWith("s3:")) return null;
  const { filesRoot, dataDir } = env();
  const file = path.resolve(filesRoot, stored);
  try {
    const [real, root] = await Promise.all([realpath(file), realpath(folder ? path.join(dataDir, folder) : dataDir)]);
    return isInside(real, root) && (await stat(real)).isFile() ? real : null;
  } catch {
    return null;
  }
}

export async function loadImage(stored: string | null, folder: ImageFolder) {
  if (!stored) return null;
  const key = objectKey(stored, folder);
  try {
    if (key) {
      const { client, bucket } = mediaStorage();
      const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      if (!Body) return null;
      return { data: await Body.transformToByteArray(), type: TYPES[path.extname(key)] };
    }
    const file = await legacyFile(stored, folder);
    if (!file) return null;
    return { data: await readFile(file), type: TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream" };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (key && status !== 404) console.error("Could not read media from object storage.", error);
    return null;
  }
}

export async function deleteStoredFile(stored: string | null, folder: ImageFolder): Promise<void> {
  const key = stored && objectKey(stored, folder);
  if (!key) return;
  try {
    const { client, bucket } = mediaStorage();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  } catch (error) {
    console.warn("Could not delete unreferenced media.", key, error);
  }
}

export async function readUpload(value: FormDataEntryValue | null): Promise<Uint8Array | null> {
  if (!(value instanceof File) || !value.name || value.size === 0) return null;
  return new Uint8Array(await value.arrayBuffer());
}
