import "server-only";
import { lstat, readdir, unlink } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectsCommand, ListObjectVersionsCommand } from "@aws-sdk/client-s3";
import { sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db/client";
import { env } from "@/lib/env";
import { mediaStorage } from "@/lib/media-storage";

const folders = ["qr", "proofs", "screenshots"];
const legacyDatabase = ["bot.db", "bot.db-wal", "bot.db-shm", "bot.db-journal"];

function ignoreMissing(error: NodeJS.ErrnoException) {
  if (error.code !== "ENOENT") throw error;
}

async function legacyDirectory(folder: string) {
  const dir = path.join(env().dataDir, folder);
  const info = await lstat(dir).catch(ignoreMissing);
  if (info && !info.isDirectory()) throw new Error("Unexpected legacy media directory.");
  return info ? dir : null;
}

// Record the exact files in the same transaction as the reset. New uploads use fresh keys.
export async function stageResetMedia(tx: Tx) {
  const { client, bucket } = mediaStorage();
  for (const Prefix of ["archive/", ...folders.map((f) => f + "/")]) {
    let KeyMarker: string | undefined;
    let VersionIdMarker: string | undefined;
    do {
      const page = await client.send(
        new ListObjectVersionsCommand({ Bucket: bucket, Prefix, KeyMarker, VersionIdMarker }),
      );
      KeyMarker = page.IsTruncated ? page.NextKeyMarker : undefined;
      VersionIdMarker = page.NextVersionIdMarker;
      const versions = [...(page.Versions ?? []), ...(page.DeleteMarkers ?? [])];
      if (!versions.length) continue;
      const values = versions.map((v) => sql`('s3',${v.Key},${v.VersionId ?? null})`);
      await tx.execute(
        sql`INSERT INTO reset_media(location,name,version) VALUES ${sql.join(values, sql`,`)}`,
      );
    } while (KeyMarker !== undefined);
  }
  const names: string[] = [];
  for (const folder of folders) {
    const dir = await legacyDirectory(folder);
    if (!dir) continue;
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name !== ".gitkeep") names.push(folder + "/" + entry.name);
    }
  }
  for (const name of legacyDatabase) {
    if (await lstat(path.join(env().dataDir, name)).catch(ignoreMissing)) names.push(name);
  }
  for (const name of names)
    await tx.execute(sql`INSERT INTO reset_media(location,name) VALUES('local',${name})`);
}

async function deleteLegacy(name: string) {
  const [folder, file, ...rest] = name.split("/");
  if (legacyDatabase.includes(name)) {
    await unlink(path.join(env().dataDir, name)).catch(ignoreMissing);
    return;
  }
  if (
    !folders.includes(folder) ||
    !file ||
    rest.length ||
    path.basename(file) !== file ||
    file === ".." ||
    file === "."
  ) {
    throw new Error("Invalid cleanup path.");
  }
  const dir = await legacyDirectory(folder);
  if (dir) await unlink(path.join(dir, file)).catch(ignoreMissing);
}

// Each completed batch is durable. Setup resumes cleanup if the panel restarted mid-reset.
export async function finishResetMedia() {
  while (
    await db().transaction(async (tx) => {
      const rows = (
        await tx.execute<{ id: string; location: string; name: string; version: string | null }>(sql`
      SELECT * FROM reset_media ORDER BY id LIMIT 500 FOR UPDATE`)
      ).rows;
      if (!rows.length) return false;
      const Objects = rows
        .filter((r) => r.location === "s3")
        .map((r) => ({ Key: r.name, VersionId: r.version ?? undefined }));
      if (Objects.length) {
        const { client, bucket } = mediaStorage();
        const result = await client.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects } }));
        if (result.Errors?.length)
          throw new Error("MinIO could not delete all media. Retry setup to resume cleanup.");
      }
      for (const row of rows) if (row.location === "local") await deleteLegacy(row.name);
      await tx.execute(
        sql`DELETE FROM reset_media WHERE id IN (${sql.join(
          rows.map((r) => sql`${r.id}`),
          sql`,`,
        )})`,
      );
      return true;
    })
  ) {
    /* Continue until every staged file has been removed. */
  }
}
