"use server";

import { notFound, redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { NotFoundError, UserError } from "@/lib/data/errors";
import type { UpiAccount } from "@/lib/data/types";
import { clearUpiQr, deleteUpiAccount } from "@/lib/data/upi";
import { setFlash } from "@/lib/flash";
import { parseUpiForm, postedUpi, type PostedUpi } from "@/lib/forms";
import { saveUpiWithQr } from "@/lib/upi-upload";
import { readUpload } from "@/lib/uploads";

type State = FormState<PostedUpi>;

async function createFromForm(form: FormData, actor: number): Promise<UpiAccount> {
  const parsed = parseUpiForm(form);
  if (!parsed.ok) throw new UserError(parsed.error);
  const { upiId, dailyPaymentLimit, isActive } = parsed.value;
  return saveUpiWithQr(upiId, dailyPaymentLimit, isActive, await readUpload(form.get("qr")), actor);
}

export async function addUpi(previous: State, form: FormData): Promise<State> {
  const { id: actor } = await gate("console");
  let account: UpiAccount;
  try {
    account = await createFromForm(form, actor);
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, postedUpi(form));
    throw error;
  }
  await setFlash("ok", `${account.upiId} saved.`);
  redirect("/upi");
}

export async function editUpi(accountId: number, previous: State, form: FormData): Promise<State> {
  const { id: actor } = await gate("console");
  const parsed = parseUpiForm(form);
  if (!parsed.ok) return failed(previous, parsed.error, postedUpi(form));

  try {
    const { upiId, dailyPaymentLimit, isActive } = parsed.value;
    await saveUpiWithQr(upiId, dailyPaymentLimit, isActive, await readUpload(form.get("qr")), actor, accountId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (error instanceof UserError) return failed(previous, error.message, postedUpi(form));
    throw error;
  }
  await setFlash("ok", "UPI account saved.");
  redirect("/upi");
}

export async function removeUpiQr(accountId: number): Promise<void> {
  const { id: actor } = await gate("console");
  try {
    await clearUpiQr(accountId, actor);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  await setFlash("ok", "UPI QR removed.");
  redirect(`/upi/${accountId}`);
}

export async function removeUpi(accountId: number): Promise<void> {
  const { id: actor } = await gate("console");
  let account: UpiAccount;
  try {
    account = await deleteUpiAccount(accountId, actor);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (!(error instanceof UserError)) throw error;
    await setFlash("error", error.message);
    redirect(`/upi/${accountId}`);
  }
  await setFlash("ok", `${account.upiId} deleted.`);
  redirect("/upi");
}
