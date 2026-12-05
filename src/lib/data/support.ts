import "server-only";
import { eq, sql } from "drizzle-orm";

import { BUTTON_LABEL_BYTES, CATEGORY_NAME_LIMIT } from "@/lib/constants";
import { db, type Conn } from "@/lib/db/client";
import { supportCategories, ticketDrafts, tickets } from "@/lib/db/schema";
import { cpLen, pyIsoNow, pyStrip, utf8Bytes } from "@/lib/py";
import { UserError, isIntegrityError } from "./errors";
import type { SupportCategory } from "./types";

// Drizzle leaves column names unqualified in a single-table select, so the
// correlated subquery spells out both tables to avoid matching tickets.id.
const ticketCount = sql<number>`(select count(*) from ${tickets} as t where t.category_id = ${supportCategories}.id)`.mapWith(
  Number,
);

const COLUMNS = {
  id: supportCategories.id,
  name: supportCategories.name,
  sortOrder: supportCategories.sortOrder,
  isActive: supportCategories.isActive,
  ticketCount,
};

type Row = { id: number; name: string; sortOrder: number; isActive: number; ticketCount: number };

function toCategory(row: Row): SupportCategory {
  return { ...row, isActive: Boolean(row.isActive), ticketCount: Number(row.ticketCount ?? 0) };
}

const notFound = () => new UserError("That category was not found.");
const duplicate = () => new UserError("That category already exists.");

/** Category names become Telegram buttons, so they are short. */
export function cleanCategoryName(name: string): string {
  const text = pyStrip(name);
  if (!text) throw new UserError("Enter a category name.");
  if (cpLen(text) > CATEGORY_NAME_LIMIT || utf8Bytes(text) > BUTTON_LABEL_BYTES) {
    throw new UserError(`Use a category name of ${CATEGORY_NAME_LIMIT} characters or fewer that fits on a button.`);
  }
  return text;
}

async function loadCategory(conn: Conn, categoryId: number): Promise<SupportCategory | null> {
  const [row] = await conn.select(COLUMNS).from(supportCategories).where(eq(supportCategories.id, categoryId));
  return row ? toCategory(row) : null;
}

export async function listSupportCategories({ activeOnly = false } = {}): Promise<SupportCategory[]> {
  const query = db().select(COLUMNS).from(supportCategories);
  const rows = await (activeOnly ? query.where(eq(supportCategories.isActive, 1)) : query).orderBy(
    supportCategories.sortOrder,
    supportCategories.id,
  );
  return rows.map(toCategory);
}

export async function createSupportCategory(name: string): Promise<SupportCategory> {
  const text = cleanCategoryName(name);
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    const [top] = await tx
      .select({ highest: sql<number>`coalesce(max(${supportCategories.sortOrder}), 0)`.mapWith(Number) })
      .from(supportCategories);
    let id: number;
    try {
      const [row] = await tx
        .insert(supportCategories)
        .values({ name: text, sortOrder: (top?.highest ?? 0) + 1, isActive: 1, createdAt: now })
        .returning({ id: supportCategories.id });
      id = row.id;
    } catch (error) {
      if (isIntegrityError(error)) throw duplicate();
      throw error;
    }
    const category = await loadCategory(tx, id);
    if (!category) throw new Error("Category was not saved.");
    return category;
  });
}

/** Renames or turns a category on or off. Old tickets keep the name they were opened with. */
export async function updateSupportCategory(
  categoryId: number,
  name: string,
  { isActive }: { isActive: boolean },
): Promise<SupportCategory> {
  const text = cleanCategoryName(name);
  return db().transaction(async (tx) => {
    let updated: { id: number }[];
    try {
      updated = await tx
        .update(supportCategories)
        .set({ name: text, isActive: isActive ? 1 : 0 })
        .where(eq(supportCategories.id, categoryId))
        .returning({ id: supportCategories.id });
    } catch (error) {
      if (isIntegrityError(error)) throw duplicate();
      throw error;
    }
    if (updated.length !== 1) throw notFound();
    const category = await loadCategory(tx, categoryId);
    if (!category) throw notFound();
    return category;
  });
}

/** Deletes a category no ticket has used, along with any half-started tickets for it. */
export async function deleteSupportCategory(categoryId: number): Promise<void> {
  await db().transaction(async (tx) => {
    const category = await loadCategory(tx, categoryId);
    if (!category) throw notFound();
    if (category.ticketCount > 0) throw new UserError("This category is used by tickets. Turn it off instead.");
    await tx.delete(ticketDrafts).where(eq(ticketDrafts.categoryId, categoryId));
    const deleted = await tx
      .delete(supportCategories)
      .where(eq(supportCategories.id, categoryId))
      .returning({ id: supportCategories.id });
    if (deleted.length !== 1) throw notFound();
  });
}
