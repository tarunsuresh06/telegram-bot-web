"use server";

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { redirect } from "next/navigation";
import { gate } from "@/lib/auth/gate";
import { isMainAdmin, lockGroup } from "@/lib/archive";
import { db } from "@/lib/db/client";
import { UserError } from "@/lib/data/errors";
import { setFlash } from "@/lib/flash";
import { mediaStorage } from "@/lib/media-storage";

async function finish(group: number, operation: () => Promise<void>) {
  await gate("console");
  try {
    await operation();
    await setFlash("ok", "Changes saved.");
  } catch (error) {
    if (!(error instanceof UserError)) throw error;
    await setFlash("error", error.message);
  }
  redirect("/content?group=" + group);
}

export async function savePost(group: number, id: string | null, form: FormData) {
  await finish(group, async () => {
    const caption = String(form.get("caption") ?? "");
    const file = form.get("file");
    await db().transaction(async (tx) => {
      await lockGroup(tx, group);
      const old =
        id &&
        (
          await tx.execute<{ object_key: string | null; kind: string }>(sql`
        SELECT object_key,kind FROM archive_posts WHERE group_id=${group} AND id=${id} AND NOT deleted`)
        ).rows[0];
      if (id && !old) throw new UserError("Post no longer exists.");
      const upload = file instanceof File && file.size ? file : null;
      const kind = upload
        ? ["image/jpeg", "image/png"].includes(upload.type)
          ? "photo"
          : upload.type.startsWith("video/")
            ? "video"
            : "document"
        : old
          ? old.kind
          : "text";
      if ((kind === "text" && !caption.trim()) || caption.length > (kind === "text" ? 4096 : 1024))
        throw new UserError("Enter text up to 4096 characters or a media caption up to 1024 characters.");
      if (upload && upload.size > 7 * 1024 * 1024) throw new UserError("Panel uploads are limited to 7 MiB.");
      let key = null;
      if (upload) {
        key = "archive/" + randomUUID();
        const { client, bucket } = mediaStorage();
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: new Uint8Array(await upload.arrayBuffer()),
            ContentType: upload.type || "application/octet-stream",
          }),
        );
      }
      if (id) {
        await tx.execute(sql`UPDATE archive_posts SET caption=${caption},kind=${kind},
          video_attribute=CASE WHEN ${Boolean(upload)} THEN NULL ELSE video_attribute END,
          object_key=coalesce(${key},object_key), filename=coalesce(${upload?.name ?? null},filename),
          mime=coalesce(${upload ? upload.type || "application/octet-stream" : null},mime) WHERE id=${id}`);
        if (upload && old && old.object_key)
          await tx.execute(sql`INSERT INTO media_cleanup VALUES (${old.object_key}) ON CONFLICT DO NOTHING`);
      } else {
        await tx.execute(sql`INSERT INTO archive_posts(group_id,kind,caption,object_key,filename,mime)
          VALUES (${group},${kind},${caption},${key},${upload?.name ?? null},${upload?.type || "application/octet-stream"})`);
      }
    });
  });
}

export async function deletePost(group: number, id: string) {
  await finish(group, async () => {
    await db().transaction(async (tx) => {
      await lockGroup(tx, group);
      await tx.execute(sql`INSERT INTO media_cleanup SELECT object_key FROM archive_posts
        WHERE id=${id} AND group_id=${group} AND object_key IS NOT NULL ON CONFLICT DO NOTHING`);
      // Retain the source message identity so history reconciliation respects deletion.
      await tx.execute(sql`UPDATE archive_posts SET deleted=true,video_attribute=NULL,caption='',object_key=NULL,filename=NULL,mime=NULL
        WHERE id=${id} AND group_id=${group}`);
    });
  });
}

export async function restore(group: number, form: FormData) {
  const staff = await gate("console");
  if (!isMainAdmin(staff.id)) throw new Error("Main Admin required.");
  await finish(group, async () => {
    const dest = Number(form.get("destination"));
    if (!Number.isSafeInteger(dest) || dest <= 0 || group === dest)
      throw new UserError("Select a different replacement group.");
    await db().transaction(async (tx) => {
      for (const id of [group, dest].sort((a, b) => a - b)) await lockGroup(tx, id);
      const ready = await tx.execute(sql`SELECT 1 FROM archive_sources WHERE group_id=${group} AND scanned
        AND EXISTS (SELECT 1 FROM archive_posts WHERE group_id=${group} AND NOT deleted)
        AND EXISTS (SELECT 1 FROM archive_sources WHERE group_id=${dest} AND scanned)
        AND NOT EXISTS (SELECT 1 FROM plans WHERE group_chat_id=(SELECT chat_id FROM groups WHERE id=${dest}))
        AND NOT EXISTS (SELECT 1 FROM archive_posts WHERE group_id=${dest} AND NOT deleted)`);
      if (!ready.rowCount)
        throw new UserError("Wait for both history scans and select an empty, unassigned replacement group.");
      const job = (
        await tx.execute<{ id: number }>(sql`INSERT INTO archive_restores(source,destination)
        VALUES (${group},${dest}) RETURNING id`)
      ).rows[0];
      await tx.execute(sql`INSERT INTO archive_deliveries(job,post) SELECT ${job.id},id FROM archive_posts
        WHERE group_id=${group} AND NOT deleted ORDER BY posted_at,source_message,id`);
    });
  });
}

export async function retry(group: number, job: number) {
  const staff = await gate("console");
  if (!isMainAdmin(staff.id)) throw new Error("Main Admin required.");
  await db().execute(
    sql`UPDATE archive_restores SET status='queued',error=NULL WHERE id=${job} AND source=${group} AND status='failed'`,
  );
  redirect("/content?group=" + group);
}
