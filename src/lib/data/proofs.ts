import "server-only";
import { and, count, eq, sql } from "drizzle-orm";

import { MAX_PROOF_IMAGES } from "@/lib/constants";
import { db, type Tx } from "@/lib/db/client";
import { proofImages } from "@/lib/db/schema";
import { NotFoundError, UserError } from "./errors";
import type { ProofImage } from "./types";

const ACTIVE = eq(proofImages.isActive, 1);
const ORDER = [proofImages.sortOrder, proofImages.id] as const;
const COLUMNS = { id: proofImages.id, filePath: proofImages.filePath, sortOrder: proofImages.sortOrder };

export async function listProofImages(): Promise<ProofImage[]> {
  return db().select(COLUMNS).from(proofImages).where(ACTIVE).orderBy(...ORDER);
}

/** Sets sort_order to 0..n-1, in the given order or the current one. */
async function renumber(tx: Tx, ids?: number[]): Promise<void> {
  const ordered = ids ?? (await tx.select({ id: proofImages.id }).from(proofImages).where(ACTIVE).orderBy(...ORDER)).map((row) => row.id);
  for (const [index, id] of ordered.entries()) {
    await tx.update(proofImages).set({ sortOrder: index }).where(eq(proofImages.id, id));
  }
}

export async function addProof(filePath: string): Promise<ProofImage> {
  return db().transaction(async (tx) => {
    const [active] = await tx.select({ total: count() }).from(proofImages).where(ACTIVE);
    if (Number(active?.total ?? 0) >= MAX_PROOF_IMAGES) {
      throw new UserError(`At most ${MAX_PROOF_IMAGES} proof images are allowed.`);
    }
    const [top] = await tx
      .select({ highest: sql<number>`coalesce(max(${proofImages.sortOrder}), -1)`.mapWith(Number) })
      .from(proofImages)
      .where(ACTIVE);
    const [inserted] = await tx
      .insert(proofImages)
      .values({ filePath, sortOrder: (top?.highest ?? -1) + 1, isActive: 1 })
      .returning(COLUMNS);
    return inserted;
  });
}

/** Deletes an active proof and returns its file path, or null when there is none. */
export async function removeProof(proofId: number): Promise<string | null> {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .select({ filePath: proofImages.filePath })
      .from(proofImages)
      .where(and(eq(proofImages.id, proofId), ACTIVE));
    if (!row) return null;
    await tx.delete(proofImages).where(eq(proofImages.id, proofId));
    await renumber(tx);
    return row.filePath;
  });
}

export async function moveProof(proofId: number, direction: -1 | 1): Promise<void> {
  if (direction !== -1 && direction !== 1) throw new UserError("Proofs can only move up or down by one place.");
  await db().transaction(async (tx) => {
    const ids = (await tx.select({ id: proofImages.id }).from(proofImages).where(ACTIVE).orderBy(...ORDER)).map(
      (row) => row.id,
    );
    const index = ids.indexOf(proofId);
    if (index === -1) throw new NotFoundError(String(proofId));
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    await renumber(tx, ids);
  });
}
