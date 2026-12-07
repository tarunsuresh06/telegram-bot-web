"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { LIMITS, PLACEHOLDER_GROUP_IDS, type OnboardingStep } from "@/lib/constants";
import { UserError } from "@/lib/data/errors";
import { getGroupByChatId } from "@/lib/data/groups";
import { saveMessages } from "@/lib/data/messages";
import { createPlan, listAllPlans, updatePlan } from "@/lib/data/plans";
import { completeOnboarding, setOnboardingStep } from "@/lib/data/settings";
import { listUpiAccounts } from "@/lib/data/upi";
import { env } from "@/lib/env";
import { setFlash } from "@/lib/flash";
import {
  field,
  limitedText,
  messageBodies,
  optionalPaymentLimit,
  planForm,
  postedMessages,
  postedPlan,
  text,
  type MessageBodies,
  type PostedPlan,
} from "@/lib/forms";
import { adjacentStep, currentStep } from "@/lib/onboarding";
import { removeProofImage, saveProofUpload } from "@/lib/proof-upload";
import { pyStrip } from "@/lib/py";
import { saveUpiWithQr } from "@/lib/upi-upload";
import { readUpload } from "@/lib/uploads";

/** Runs only when the wizard is on `step`; a form from an older page just reloads the wizard. */
async function onStep(step: OnboardingStep): Promise<number> {
  const { id: actor } = await gate("onboarding");
  if ((await currentStep(actor)) !== step) redirect("/onboarding");
  return actor;
}

async function advance(step: OnboardingStep, actor: number): Promise<never> {
  await setOnboardingStep(step, actor);
  redirect("/onboarding");
}

export async function onboardingBack(): Promise<void> {
  const { id: actor } = await gate("onboarding");
  await advance(adjacentStep(await currentStep(actor), -1), actor);
}

export async function saveMessagesStep(previous: FormState<MessageBodies>, form: FormData): Promise<FormState<MessageBodies>> {
  const actor = await onStep("messages");
  const bodies = messageBodies(form);
  if (!bodies.ok) return failed(previous, bodies.error, postedMessages(form));
  const welcome = pyStrip(bodies.value.welcome);
  const shortInfo = pyStrip(bodies.value.short_info);
  if (!welcome) return failed(previous, "Enter a welcome message.", postedMessages(form));
  if (!shortInfo) return failed(previous, "Enter the short info.", postedMessages(form));
  await saveMessages({
    welcome,
    short_info: shortInfo,
    approved: pyStrip(bodies.value.approved),
    rejected: pyStrip(bodies.value.rejected),
  }, actor);
  return advance("upi", actor);
}

export type UpiStepValues = { upiId: string; dailyPaymentLimit: string };

/** _save_onboarding_upi: the wizard edits the first account, or creates it. */
export async function saveUpiStep(previous: FormState<UpiStepValues>, form: FormData): Promise<FormState<UpiStepValues>> {
  const actor = await onStep("upi");
  const posted = { upiId: text(form, "upi_id"), dailyPaymentLimit: text(form, "daily_payment_limit") };
  const upiId = limitedText(field(form, "upi_id"), LIMITS.upiId, "UPI ID");
  if (!upiId.ok || !pyStrip(upiId.value)) return failed(previous, upiId.ok ? "Enter the UPI ID." : upiId.error, posted);
  const limit = optionalPaymentLimit(field(form, "daily_payment_limit"));
  if (!limit.ok) return failed(previous, limit.error, { ...posted, upiId: upiId.value });
  try {
    const [account] = await listUpiAccounts();
    await saveUpiWithQr(pyStrip(upiId.value), limit.value, true, await readUpload(form.get("qr")), actor, account?.id);
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, { ...posted, upiId: upiId.value });
    throw error;
  }
  return advance("plan", actor);
}

export async function savePlanStep(previous: FormState<PostedPlan>, form: FormData): Promise<FormState<PostedPlan>> {
  const actor = await onStep("plan");
  // The wizard sets up one active plan, first in the list.
  const posted = new FormData();
  for (const key of ["name", "description", "price_inr", "known_group", "group_chat_id", "group_title"]) {
    posted.set(key, text(form, key));
  }
  posted.set("sort_order", "1");
  posted.set("is_active", "1");
  const parsed = await planForm(posted, async (chatId) => (await getGroupByChatId(chatId))?.title ?? null);
  if (!parsed.ok) return failed(previous, parsed.error, postedPlan(form));
  if (PLACEHOLDER_GROUP_IDS.has(parsed.value.groupChatId)) {
    return failed(
      previous,
      `That group id is a placeholder. Send /groupid@${env().botUsername} in the real group and use that id.`,
      postedPlan(form),
    );
  }
  const [existing] = await listAllPlans();
  try {
    if (existing) await updatePlan(existing.id, { ...parsed.value, isActive: true }, actor);
    else await createPlan({ ...parsed.value, isActive: true }, actor);
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, postedPlan(form));
    throw error;
  }
  return advance("proofs", actor);
}

export async function uploadProofStep(form: FormData): Promise<void> {
  const actor = await onStep("proofs");
  const error = await saveProofUpload(form, actor);
  await setFlash(error ? "error" : "ok", error ?? "Proof image added.");
  redirect("/onboarding");
}

export async function removeProofStep(proofId: number): Promise<void> {
  const actor = await onStep("proofs");
  if (await removeProofImage(proofId, actor)) await setFlash("ok", "Proof image removed.");
  redirect("/onboarding");
}

export async function proofsNext(): Promise<void> {
  const actor = await onStep("proofs");
  await advance("review", actor);
}

export async function openShop(): Promise<void> {
  const actor = await onStep("review");
  const gap = await completeOnboarding(actor);
  if (gap) {
    await setFlash("error", "Finish the earlier step before opening the shop.");
    redirect("/onboarding");
  }
  await setFlash("ok", "The shop is open. Buyers see this on their next message.");
  redirect("/");
}
