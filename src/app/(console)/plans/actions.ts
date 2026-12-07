"use server";

import { notFound, redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { NotFoundError, UserError } from "@/lib/data/errors";
import { getGroupByChatId } from "@/lib/data/groups";
import { createPlan, deletePlan, getPlan, updatePlan } from "@/lib/data/plans";
import type { Plan } from "@/lib/data/types";
import { setFlash } from "@/lib/flash";
import { planForm, postedPlan, type PostedPlan } from "@/lib/forms";

const storedTitle = async (chatId: number) => (await getGroupByChatId(chatId))?.title ?? null;

export async function addPlan(previous: FormState<PostedPlan>, form: FormData): Promise<FormState<PostedPlan>> {
  const { id: actor } = await gate("console");
  const parsed = await planForm(form, storedTitle);
  if (!parsed.ok) return failed(previous, parsed.error, postedPlan(form));
  let plan: Plan;
  try {
    plan = await createPlan(parsed.value, actor);
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, postedPlan(form));
    throw error;
  }
  await setFlash("ok", `${plan.name} saved.`);
  redirect(`/plans/${plan.id}`);
}

export async function editPlan(planId: number, previous: FormState<PostedPlan>, form: FormData): Promise<FormState<PostedPlan>> {
  const { id: actor } = await gate("console");
  if (!(await getPlan(planId))) notFound();
  const parsed = await planForm(form, storedTitle);
  if (!parsed.ok) return failed(previous, parsed.error, postedPlan(form));
  let plan: Plan;
  try {
    plan = await updatePlan(planId, parsed.value, actor);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof UserError) return failed(previous, error.message, postedPlan(form));
    throw error;
  }
  await setFlash("ok", `${plan.name} saved. The new price and group are used immediately.`);
  redirect(`/plans/${plan.id}`);
}

export async function removePlan(planId: number): Promise<void> {
  const { id: actor } = await gate("console");
  let name: string;
  try {
    name = await deletePlan(planId, actor);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (!(error instanceof UserError)) throw error;
    await setFlash("error", error.message);
    redirect(`/plans/${planId}`);
  }
  await setFlash("ok", `${name} deleted.`);
  redirect("/plans");
}
