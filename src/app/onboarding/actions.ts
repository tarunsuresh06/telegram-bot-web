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
import { createUpiAccount, deleteUpiAccount, listUpiAccounts, updateUpiAccount } from "@/lib/data/upi";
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
import { adjacentStep, currentStep, onboardingGap } from "@/lib/onboarding";
import { removeProofAndFile, saveProofUpload } from "@/lib/proof-upload";
import { pyStrip } from "@/lib/py";
import { deleteStoredFile, qrDir, readUpload, saveImage } from "@/lib/uploads";

/** Runs only when the wizard is on `step`; a form from an older page just reloads the wizard. */
async function onStep(step: OnboardingStep): Promise<void> {
  await gate("onboarding");
  if ((await currentStep()) !== step) redirect("/onboarding");
}

async function advance(step: OnboardingStep): Promise<never> {
  await setOnboardingStep(step);
  redirect("/onboarding");
}

export async function onboardingBack(): Promise<void> {
  await gate("onboarding");
  await advance(adjacentStep(await currentStep(), -1));
}

export async function saveMessagesStep(previous: FormState<MessageBodies>, form: FormData): Promise<FormState<MessageBodies>> {
  await onStep("messages");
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
  });
  return advance("upi");
}

export type UpiStepValues = { upiId: string; dailyPaymentLimit: string };

/** _save_onboarding_upi: the wizard edits the first account, or creates it. */
async function saveFirstUpi(upiId: string, limit: number | null, data: Uint8Array | null): Promise<void> {
  const [account] = await listUpiAccounts();
  if (account) {
    const qrPath = data ? await saveImage(data, qrDir(), `upi-${account.id}`) : account.qrPath;
    const replaced = qrPath !== account.qrPath;
    try {
      await updateUpiAccount(account.id, upiId, qrPath, limit, { isActive: true });
    } catch (error) {
      if (replaced) await deleteStoredFile(qrPath, qrDir());
      throw error;
    }
    if (replaced) await deleteStoredFile(account.qrPath, qrDir());
    return;
  }
  const created = await createUpiAccount(upiId, null, limit, { isActive: true });
  if (!data) return;
  let qrPath: string;
  try {
    qrPath = await saveImage(data, qrDir(), `upi-${created.id}`);
  } catch (error) {
    await deleteUpiAccount(created.id);
    throw error;
  }
  await updateUpiAccount(created.id, upiId, qrPath, limit, { isActive: true });
}

export async function saveUpiStep(previous: FormState<UpiStepValues>, form: FormData): Promise<FormState<UpiStepValues>> {
  await onStep("upi");
  const posted = { upiId: text(form, "upi_id"), dailyPaymentLimit: text(form, "daily_payment_limit") };
  const upiId = limitedText(field(form, "upi_id"), LIMITS.upiId, "UPI ID");
  if (!upiId.ok || !pyStrip(upiId.value)) return failed(previous, upiId.ok ? "Enter the UPI ID." : upiId.error, posted);
  const limit = optionalPaymentLimit(field(form, "daily_payment_limit"));
  if (!limit.ok) return failed(previous, limit.error, { ...posted, upiId: upiId.value });
  try {
    await saveFirstUpi(pyStrip(upiId.value), limit.value, await readUpload(form.get("qr")));
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, { ...posted, upiId: upiId.value });
    throw error;
  }
  return advance("plan");
}

export async function savePlanStep(previous: FormState<PostedPlan>, form: FormData): Promise<FormState<PostedPlan>> {
  await onStep("plan");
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
    if (existing) await updatePlan(existing.id, { ...parsed.value, isActive: true });
    else await createPlan({ ...parsed.value, isActive: true });
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, postedPlan(form));
    throw error;
  }
  return advance("proofs");
}

export async function uploadProofStep(form: FormData): Promise<void> {
  await onStep("proofs");
  const error = await saveProofUpload(form);
  await setFlash(error ? "error" : "ok", error ?? "Proof image added.");
  redirect("/onboarding");
}

export async function removeProofStep(proofId: number): Promise<void> {
  await onStep("proofs");
  if (await removeProofAndFile(proofId)) await setFlash("ok", "Proof image removed.");
  redirect("/onboarding");
}

export async function proofsNext(): Promise<void> {
  await onStep("proofs");
  await advance("review");
}

export async function openShop(): Promise<void> {
  await onStep("review");
  const gap = await onboardingGap();
  if (gap) {
    await setOnboardingStep(gap);
    await setFlash("error", "Finish the earlier step before opening the shop.");
    redirect("/onboarding");
  }
  await completeOnboarding();
  await setFlash("ok", "The shop is open. Buyers see this on their next message.");
  redirect("/");
}
