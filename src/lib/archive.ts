import "server-only";
import { sql } from "drizzle-orm";
import { db, type Tx } from "@/lib/db/client";
import { UserError } from "@/lib/data/errors";

export function isMainAdmin(id: number) {
  return String(id) === process.env.MAIN_ADMIN_STAFF_ID?.trim();
}

export type Group = {
  id: number;
  title: string;
  chat_id: string;
  plans: string | null;
  scanned: boolean;
  retired: boolean;
};
export type Post = {
  id: string;
  caption: string;
  kind: string;
  filename: string | null;
  posted_at: Date;
};
export type Job = {
  id: number;
  source: number;
  destination: number;
  status: string;
  delivered: string;
  total: string;
  error: string | null;
};

export async function archiveGroups() {
  return (
    await db().execute<Group>(sql`SELECT g.id,g.title,g.chat_id,s.scanned,s.retired,
      (SELECT string_agg(name, ', ' ORDER BY name) FROM plans WHERE group_chat_id=g.chat_id) AS plans FROM groups g
    LEFT JOIN archive_sources s ON s.group_id=g.id ORDER BY g.title,g.id`)
  ).rows;
}

export async function lockGroup(tx: Tx, id: number) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock_shared(620031)`);
  await tx.execute(sql`SELECT pg_advisory_xact_lock(620032,${id}::int)`);
  const available = await tx.execute(sql`SELECT 1 FROM groups g WHERE g.id=${id}
    AND NOT EXISTS (SELECT 1 FROM archive_sources WHERE group_id=g.id AND retired)
    AND NOT EXISTS (SELECT 1 FROM archive_restores WHERE status<>'complete' AND g.id IN (source,destination))`);
  if (!available.rowCount) throw new UserError("This group is unavailable or has a restore in progress.");
}
