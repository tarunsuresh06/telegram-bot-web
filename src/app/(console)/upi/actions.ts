"use server";

import { notFound, redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { NotFoundError, UserError } from "@/lib/data/errors";
import type { UpiAccount } from "@/lib/data/types";
import { createUpiAccount, deleteUpiAccount, getUpiAccount, updateUpiAccount } from "@/lib/data/upi";
import { setFlash } from "@/lib/flash";
import { parseUpiForm, postedUpi, type PostedUpi } from "@/lib/forms";
import { deleteStoredFile, qrDir, readUpload, saveImage } from "@/lib/uploads";

type State = FormState<PostedUpi>;

/** _create_upi_from_request: the account first, then its QR, so the file can be named after the id. */
async function createFromForm(form: FormData): Promise<UpiAccount> {
  const parsed = parseUpiForm(form);
  if (!parsed.ok) throw new UserError(parsed.error);
  const { upiId, dailyPaymentLimit, isActive } = parsed.value;
  const data = await readUpload(form.get("qr"));
  const account = await createUpiAccount(upiId, null, dailyPaymentLimit, { isActive });
  if (!data) return account;
  let qrPath: string;
  try {
    qrPath = await saveImage(data, qrDir(), `upi-${account.id}`);
  } catch (error) {
    await deleteUpiAccount(account.id);
    throw error;
  }
  return updateUpiAccount(account.id, upiId, qrPath, dailyPaymentLimit, { isActive });
}

export async function addUpi(previous: State, form: FormData): Promise<State> {
  await gate("console");
  let account: UpiAccount;
  try {
    account = await createFromForm(form);
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, postedUpi(form));
    throw error;
  }
  await setFlash("ok", `${account.upiId} saved.`);
  redirect("/upi");
}

export async function editUpi(accountId: number, previous: State, form: FormData): Promise<State> {
  await gate("console");
  const account = await getUpiAccount(accountId);
  if (!account) notFound();
  const parsed = parseUpiForm(form);
  if (!parsed.ok) return failed(previous, parsed.error, postedUpi(form));

  const data = await readUpload(form.get("qr"));
  let qrPath = account.qrPath;
  if (data) {
    try {
      qrPath = await saveImage(data, qrDir(), `upi-${account.id}`);
    } catch (error) {
      if (error instanceof UserError) return failed(previous, error.message, postedUpi(form));
      throw error;
    }
  }
  const replaced = qrPath !== account.qrPath;
  try {
    const { upiId, dailyPaymentLimit, isActive } = parsed.value;
    await updateUpiAccount(account.id, upiId, qrPath, dailyPaymentLimit, { isActive });
  } catch (error) {
    // The database still points at the old image, so drop the new one.
    if (replaced) await deleteStoredFile(qrPath, qrDir());
    if (error instanceof NotFoundError) notFound();
    if (error instanceof UserError) return failed(previous, error.message, postedUpi(form));
    throw error;
  }
  if (replaced) await deleteStoredFile(account.qrPath, qrDir());
  await setFlash("ok", "UPI account saved.");
  redirect("/upi");
}

export async function removeUpiQr(accountId: number): Promise<void> {
  await gate("console");
  const account = await getUpiAccount(accountId);
  if (!account) notFound();
  await updateUpiAccount(account.id, account.upiId, null, account.dailyPaymentLimit, { isActive: account.isActive });
  await deleteStoredFile(account.qrPath, qrDir());
  await setFlash("ok", "UPI QR removed.");
  redirect(`/upi/${accountId}`);
}

export async function removeUpi(accountId: number): Promise<void> {
  await gate("console");
  let account: UpiAccount;
  try {
    account = await deleteUpiAccount(accountId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (!(error instanceof UserError)) throw error;
    await setFlash("error", error.message);
    redirect(`/upi/${accountId}`);
  }
  await deleteStoredFile(account.qrPath, qrDir());
  await setFlash("ok", `${account.upiId} deleted.`);
  redirect("/upi");
}
