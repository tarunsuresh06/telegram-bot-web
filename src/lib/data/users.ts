import "server-only";
import { eq } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { users } from "@/lib/db/schema";
import type { User } from "./types";

export async function getUser(telegramId: number): Promise<User | null> {
  const [row] = await db().select().from(users).where(eq(users.telegramId, telegramId));
  if (!row) return null;
  return { telegramId: row.telegramId, username: row.username, firstName: row.firstName, lastName: row.lastName };
}
