import "server-only";
import { count, eq } from "drizzle-orm";

import { BOT_IN_GROUP } from "@/lib/constants";
import { db, type Conn } from "@/lib/db/client";
import { groups, plans, purchases } from "@/lib/db/schema";
import { pyIsoNow } from "@/lib/py";
import { NotFoundError, UserError, isIntegrityError } from "./errors";
import { upsertGroup } from "./groups";
import type { Plan } from "./types";

export type PlanInput = {
  name: string;
  description: string;
  priceInr: number;
  groupChatId: number;
  groupTitle: string;
  sortOrder: number;
  isActive: boolean;
};

function toPlan(row: typeof plans.$inferSelect): Plan {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    priceInr: row.priceInr,
    groupChatId: row.groupChatId ?? null,
    isActive: Boolean(row.isActive),
    sortOrder: row.sortOrder,
  };
}

async function loadPlan(conn: Conn, planId: number): Promise<Plan | null> {
  const [row] = await conn.select().from(plans).where(eq(plans.id, planId));
  return row ? toPlan(row) : null;
}

const duplicateName = (name: string) => new UserError(`A plan named ${name} already exists.`);

export async function listAllPlans(): Promise<Plan[]> {
  const rows = await db().select().from(plans).orderBy(plans.sortOrder, plans.id);
  return rows.map(toPlan);
}

export async function getPlan(planId: number): Promise<Plan | null> {
  return loadPlan(db(), planId);
}

/** Also stores the group and its title, so plans that share a group share the title. */
export async function createPlan(input: PlanInput): Promise<Plan> {
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    await upsertGroup(tx, input.groupChatId, input.groupTitle, now);
    let id: number;
    try {
      const [row] = await tx
        .insert(plans)
        .values({
          name: input.name,
          description: input.description,
          priceInr: input.priceInr,
          groupChatId: input.groupChatId,
          isActive: input.isActive ? 1 : 0,
          sortOrder: input.sortOrder,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: plans.id });
      id = row.id;
    } catch (error) {
      if (isIntegrityError(error)) throw duplicateName(input.name);
      throw error;
    }
    const plan = await loadPlan(tx, id);
    if (!plan) throw new Error("The plan could not be saved.");
    return plan;
  });
}

export async function updatePlan(planId: number, input: PlanInput): Promise<Plan> {
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    if (!(await loadPlan(tx, planId))) throw new NotFoundError(String(planId));
    await upsertGroup(tx, input.groupChatId, input.groupTitle, now);
    try {
      await tx
        .update(plans)
        .set({
          name: input.name,
          description: input.description,
          priceInr: input.priceInr,
          groupChatId: input.groupChatId,
          isActive: input.isActive ? 1 : 0,
          sortOrder: input.sortOrder,
          updatedAt: now,
        })
        .where(eq(plans.id, planId));
    } catch (error) {
      if (isIntegrityError(error)) throw duplicateName(input.name);
      throw error;
    }
    const plan = await loadPlan(tx, planId);
    if (!plan) throw new NotFoundError(String(planId));
    return plan;
  });
}

/**
 * Deletes a plan with no payments and returns its name. Its group goes too when
 * no other plan uses it and the bot is no longer in it.
 */
export async function deletePlan(planId: number): Promise<string> {
  return db().transaction(async (tx) => {
    const plan = await loadPlan(tx, planId);
    if (!plan) throw new NotFoundError(String(planId));
    const [paid] = await tx.select({ total: count() }).from(purchases).where(eq(purchases.planId, planId));
    if (Number(paid?.total ?? 0) > 0) {
      throw new UserError(`${plan.name} has a payment, so it cannot be deleted. Turn off Active to hide it.`);
    }
    await tx.delete(plans).where(eq(plans.id, planId));
    if (plan.groupChatId !== null) {
      const [others] = await tx.select({ total: count() }).from(plans).where(eq(plans.groupChatId, plan.groupChatId));
      if (Number(others?.total ?? 0) === 0) {
        const [group] = await tx
          .select({ botStatus: groups.botStatus })
          .from(groups)
          .where(eq(groups.chatId, plan.groupChatId));
        if (!group || !BOT_IN_GROUP.has(group.botStatus ?? "")) {
          await tx.delete(groups).where(eq(groups.chatId, plan.groupChatId));
        }
      }
    }
    return plan.name;
  });
}
