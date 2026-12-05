import "server-only";
import { eq, sql } from "drizzle-orm";

import { MESSAGE_KEYS, type MessageKey } from "@/lib/constants";
import { db, type Conn } from "@/lib/db/client";
import { messages, settings } from "@/lib/db/schema";
import { pyIsoNow } from "@/lib/py";
import { UserError } from "./errors";

export async function listMessages(): Promise<Record<MessageKey, string>> {
  const rows = await db().select({ key: messages.key, body: messages.body }).from(messages);
  const found = new Map(rows.map((row) => [row.key, row.body]));
  const result = {} as Record<MessageKey, string>;
  for (const key of MESSAGE_KEYS) result[key] = found.get(key) ?? "";
  return result;
}

export async function upsertMessage(conn: Conn, key: string, body: string, now: string): Promise<void> {
  await conn
    .insert(messages)
    .values({ key, body, updatedAt: now })
    .onConflictDoUpdate({
      target: messages.key,
      set: { body: sql`excluded.body`, updatedAt: sql`excluded.updated_at` },
    });
}

/** Saves the given messages. Welcome and short info are mirrored into settings for the bot. */
export async function saveMessages(bodies: Partial<Record<MessageKey, string>>): Promise<void> {
  const unknown = Object.keys(bodies)
    .filter((key) => !(MESSAGE_KEYS as readonly string[]).includes(key))
    .sort();
  if (unknown.length) throw new UserError(`Unknown message: ${unknown[0]}`);
  const now = pyIsoNow();
  await db().transaction(async (tx) => {
    for (const [key, body] of Object.entries(bodies)) await upsertMessage(tx, key, body ?? "", now);
    if ("welcome" in bodies || "short_info" in bodies) {
      const [current] = await tx.select().from(settings).where(eq(settings.id, 1));
      const welcome = bodies.welcome ?? current?.welcomeMessage ?? "";
      const shortInfo = bodies.short_info ?? current?.shortInfo ?? "";
      await tx.update(settings).set({ welcomeMessage: welcome, shortInfo }).where(eq(settings.id, 1));
    }
  });
}
