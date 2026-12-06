import { sql } from "drizzle-orm";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { gate } from "@/lib/auth/gate";
import { db } from "@/lib/db/client";
import { mediaStorage } from "@/lib/media-storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await gate("media");
  const { id } = await params;
  if (!/^\d{1,18}$/.test(id)) return new Response(null, { status: 404 });
  const row = (
    await db().execute<{ object_key: string; filename: string; mime: string }>(sql`
    SELECT object_key,filename,mime FROM archive_posts WHERE id=${id} AND NOT deleted AND object_key IS NOT NULL`)
  ).rows[0];
  if (!row) return new Response(null, { status: 404 });
  const { bucket, client } = mediaStorage();
  const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: row.object_key }));
  const inline = ["image/jpeg", "image/png", "video/mp4", "video/webm"].includes(row.mime);
  return new Response(Body?.transformToWebStream(), {
    headers: {
      "Content-Type": inline ? row.mime : "application/octet-stream",
      "Content-Disposition":
        (inline ? "inline" : "attachment") + "; filename*=UTF-8''" + encodeURIComponent(row.filename),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox",
    },
  });
}
