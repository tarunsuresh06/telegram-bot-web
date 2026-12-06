import "server-only";
import { isMainAdmin } from "@/lib/archive";
import { count, eq, sql } from "drizzle-orm";

import { db } from "@/lib/db/client";
import { staff } from "@/lib/db/schema";
import { pyIsoNow, pyStrip } from "@/lib/py";
import { NotFoundError, UserError, isIntegrityError } from "./errors";
import type { StaffAccount } from "./types";

function toStaff(row: typeof staff.$inferSelect): StaffAccount {
  return { id: row.id, username: row.username, createdAt: row.createdAt };
}

export async function countStaff(): Promise<number> {
  const [row] = await db().select({ total: count() }).from(staff);
  return Number(row?.total ?? 0);
}

export async function listStaff(): Promise<StaffAccount[]> {
  const rows = await db().select().from(staff).orderBy(staff.username);
  return rows.map(toStaff);
}

export async function getStaff(staffId: number): Promise<StaffAccount | null> {
  const [row] = await db().select().from(staff).where(eq(staff.id, staffId));
  return row ? toStaff(row) : null;
}

/** Case-insensitive lookup by username. Returns the account and its password hash. */
export async function findStaffLogin(username: string): Promise<{ staff: StaffAccount; passwordHash: string } | null> {
  const [row] = await db()
    .select()
    .from(staff)
    .where(sql`lower(${staff.username}) = lower(${pyStrip(username)})`);
  return row ? { staff: toStaff(row), passwordHash: row.passwordHash } : null;
}

/** With firstOnly, refuses when any account exists (the first-run setup page). */
export async function createStaff(
  username: string,
  passwordHash: string,
  { firstOnly = false }: { firstOnly?: boolean } = {},
): Promise<StaffAccount> {
  const cleaned = pyStrip(username);
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    if (firstOnly) {
      const [existing] = await tx.select({ total: count() }).from(staff);
      if (Number(existing?.total ?? 0) !== 0) throw new UserError("A staff account already exists.");
    }
    let id: number;
    try {
      const [row] = await tx
        .insert(staff)
        .values({ username: cleaned, passwordHash, createdAt: now, updatedAt: now })
        .returning({ id: staff.id });
      id = row.id;
    } catch (error) {
      if (isIntegrityError(error)) throw new UserError(`The username ${cleaned} is already in use.`);
      throw error;
    }
    const [row] = await tx.select().from(staff).where(eq(staff.id, id));
    return toStaff(row);
  });
}

export async function setStaffPassword(staffId: number, passwordHash: string): Promise<void> {
  const updated = await db()
    .update(staff)
    .set({ passwordHash, updatedAt: pyIsoNow() })
    .where(eq(staff.id, staffId))
    .returning({ id: staff.id });
  if (updated.length !== 1) throw new NotFoundError(String(staffId));
}

export async function deleteStaff(staffId: number): Promise<void> {
  if (isMainAdmin(staffId)) throw new UserError("The Main Admin account cannot be removed.");
  await db().transaction(async (tx) => {
    const [all] = await tx.select({ total: count() }).from(staff);
    if (Number(all?.total ?? 0) <= 1) throw new UserError("The last staff account cannot be removed.");
    const deleted = await tx.delete(staff).where(eq(staff.id, staffId)).returning({ id: staff.id });
    if (deleted.length !== 1) throw new NotFoundError(String(staffId));
  });
}
