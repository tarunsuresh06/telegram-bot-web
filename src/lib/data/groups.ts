import "server-only";
import { eq, inArray, sql } from "drizzle-orm";

import { BOT_IN_GROUP } from "@/lib/constants";
import { db, type Conn } from "@/lib/db/client";
import { groups } from "@/lib/db/schema";
import { pyIsoNow } from "@/lib/py";
import { NotFoundError } from "./errors";
import type { Group } from "./types";

function toGroup(row: typeof groups.$inferSelect): Group {
  return {
    id: row.id,
    chatId: row.chatId,
    title: row.title,
    lastInviteLink: row.lastInviteLink,
    lastInviteExpiresAt: row.lastInviteExpiresAt,
    botStatus: row.botStatus,
  };
}

export async function listGroups(): Promise<Group[]> {
  const rows = await db().select().from(groups).orderBy(groups.title, groups.chatId);
  return rows.map(toGroup);
}

/** Groups the bot is still in, for the plan form's group picker. */
export async function listJoinedGroups(): Promise<Group[]> {
  const rows = await db()
    .select()
    .from(groups)
    .where(inArray(groups.botStatus, [...BOT_IN_GROUP]))
    .orderBy(groups.title, groups.chatId);
  return rows.map(toGroup);
}

export async function getGroupByChatId(chatId: number, conn: Conn = db()): Promise<Group | null> {
  const [row] = await conn.select().from(groups).where(eq(groups.chatId, chatId));
  return row ? toGroup(row) : null;
}

export async function renameGroup(groupId: number, title: string): Promise<void> {
  const updated = await db()
    .update(groups)
    .set({ title, updatedAt: pyIsoNow() })
    .where(eq(groups.id, groupId))
    .returning({ id: groups.id });
  if (updated.length !== 1) throw new NotFoundError(String(groupId));
}

/**
 * _upsert_group: with no title, only make sure the row exists. With a title
 * (even an empty one), store it.
 */
export async function upsertGroup(conn: Conn, chatId: number, title: string | null, now: string): Promise<void> {
  if (title === null) {
    await conn
      .insert(groups)
      .values({ chatId, title: "", createdAt: now, updatedAt: now })
      .onConflictDoNothing({ target: groups.chatId });
    return;
  }
  await conn
    .insert(groups)
    .values({ chatId, title, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: groups.chatId,
      set: { title: sql`excluded.title`, updatedAt: sql`excluded.updated_at` },
    });
}
