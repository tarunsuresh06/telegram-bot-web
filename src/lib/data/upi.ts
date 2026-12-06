import "server-only";
import { and, count, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";

import { LIVE_PURCHASE_STATUSES } from "@/lib/constants";
import { db, type Conn, type Tx } from "@/lib/db/client";
import { purchases, settings, upiAccounts } from "@/lib/db/schema";
import { pyIso, pyIsoNow, pyStrip } from "@/lib/py";
import { NotFoundError, UserError } from "./errors";
import type { UpiAccount, UpiUsage } from "./types";

const ORDER = [upiAccounts.sortOrder, upiAccounts.id] as const;

function toUpi(row: typeof upiAccounts.$inferSelect): UpiAccount {
  return {
    id: row.id,
    upiId: row.upiId,
    qrPath: row.qrPath,
    dailyPaymentLimit: row.dailyPaymentLimit ?? null,
    isActive: Boolean(row.isActive),
    sortOrder: row.sortOrder,
  };
}

async function loadUpi(conn: Conn, accountId: number): Promise<UpiAccount | null> {
  const [row] = await conn.select().from(upiAccounts).where(eq(upiAccounts.id, accountId));
  return row ? toUpi(row) : null;
}

/** Copies the first active account into settings, which older bot code still reads. */
async function mirrorPrimaryUpi(tx: Tx): Promise<void> {
  const [row] = await tx
    .select({ upiId: upiAccounts.upiId, qrPath: upiAccounts.qrPath })
    .from(upiAccounts)
    .where(eq(upiAccounts.isActive, 1))
    .orderBy(...ORDER)
    .limit(1);
  await tx
    .update(settings)
    .set(row ? { upiId: row.upiId, upiQrPath: row.qrPath } : { upiId: "", upiQrPath: null })
    .where(eq(settings.id, 1));
}

function checkedUpiId(upiId: string): string {
  const text = pyStrip(upiId);
  if (!text) throw new UserError("Enter the UPI ID.");
  return text;
}

function checkLimit(limit: number | null): void {
  if (limit !== null && limit < 1) throw new UserError("Payments per 24 hours must be at least 1.");
}

async function usedIn24h(conn: Conn, accountId: number): Promise<number> {
  const cutoff = pyIso(new Date(Date.now() - 24 * 60 * 60 * 1000));
  const [row] = await conn
    .select({ total: count() })
    .from(purchases)
    .where(
      and(
        eq(purchases.upiAccountId, accountId),
        isNotNull(purchases.upiCountedAt),
        gte(purchases.upiCountedAt, cutoff),
        inArray(purchases.status, [...LIVE_PURCHASE_STATUSES]),
      ),
    );
  return Number(row?.total ?? 0);
}

export async function listUpiAccounts(): Promise<UpiAccount[]> {
  const rows = await db().select().from(upiAccounts).orderBy(...ORDER);
  return rows.map(toUpi);
}

/** Every account with the checkouts that counted against it in the last 24 hours. */
export async function listUpiUsage(): Promise<UpiUsage[]> {
  return db().transaction(async (tx) => {
    const rows = await tx.select().from(upiAccounts).orderBy(...ORDER);
    const result: UpiUsage[] = [];
    for (const row of rows) result.push({ account: toUpi(row), usedIn24h: await usedIn24h(tx, row.id) });
    return result;
  });
}

export async function getUpiAccount(accountId: number): Promise<UpiAccount | null> {
  return loadUpi(db(), accountId);
}

export async function createUpiAccount(
  upiId: string,
  qrPath: string | null,
  dailyPaymentLimit: number | null,
  { isActive = true }: { isActive?: boolean } = {},
): Promise<UpiAccount> {
  const text = checkedUpiId(upiId);
  checkLimit(dailyPaymentLimit);
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    const [top] = await tx
      .select({ highest: sql<number>`coalesce(max(${upiAccounts.sortOrder}), 0)`.mapWith(Number) })
      .from(upiAccounts);
    const [inserted] = await tx
      .insert(upiAccounts)
      .values({
        upiId: text,
        qrPath: qrPath || null,
        dailyPaymentLimit,
        isActive: isActive ? 1 : 0,
        sortOrder: (top?.highest ?? 0) + 1,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: upiAccounts.id });
    const account = await loadUpi(tx, inserted.id);
    await mirrorPrimaryUpi(tx);
    if (!account) throw new Error("The UPI account could not be saved.");
    return account;
  });
}

/** Pass undefined to preserve the QR, or null to remove it. */
export async function updateUpiAccount(
  accountId: number,
  upiId: string,
  qrPath: string | null | undefined,
  dailyPaymentLimit: number | null,
  { isActive }: { isActive: boolean },
): Promise<UpiAccount & { previousQrPath: string | null }> {
  const text = checkedUpiId(upiId);
  checkLimit(dailyPaymentLimit);
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    const [previous] = await tx.select({ qrPath: upiAccounts.qrPath }).from(upiAccounts)
      .where(eq(upiAccounts.id, accountId)).for("update");
    if (!previous) throw new NotFoundError(String(accountId));
    await tx
      .update(upiAccounts)
      .set({ upiId: text, qrPath, dailyPaymentLimit, isActive: isActive ? 1 : 0, updatedAt: now })
      .where(eq(upiAccounts.id, accountId));
    const account = await loadUpi(tx, accountId);
    await mirrorPrimaryUpi(tx);
    if (!account) throw new NotFoundError(String(accountId));
    return { ...account, previousQrPath: previous.qrPath };
  });
}

/** Deletes an account that was never assigned to a payment. Returns it as it was. */
export async function deleteUpiAccount(accountId: number): Promise<UpiAccount> {
  return db().transaction(async (tx) => {
    const [row] = await tx.select().from(upiAccounts).where(eq(upiAccounts.id, accountId)).for("update");
    if (!row) throw new NotFoundError(String(accountId));
    const account = toUpi(row);
    const [used] = await tx.select({ total: count() }).from(purchases).where(eq(purchases.upiAccountId, accountId));
    if (Number(used?.total ?? 0) > 0) {
      throw new UserError(`${account.upiId} has a payment, so it cannot be deleted. Turn off Active to hide it.`);
    }
    await tx.delete(upiAccounts).where(eq(upiAccounts.id, accountId));
    await mirrorPrimaryUpi(tx);
    return account;
  });
}
