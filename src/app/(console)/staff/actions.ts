"use server";

import { notFound, redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { hashPassword } from "@/lib/auth/passwords";
import { NotFoundError, UserError } from "@/lib/data/errors";
import { createStaff, deleteStaff } from "@/lib/data/staff";
import { setFlash } from "@/lib/flash";
import { newAccount, text } from "@/lib/forms";

export type StaffValues = { username: string };

export async function addStaff(previous: FormState<StaffValues>, form: FormData): Promise<FormState<StaffValues>> {
  await gate("console");
  const account = newAccount(form);
  if (!account.ok) return failed(previous, account.error, { username: text(form, "username") });
  const { username, password } = account.value;
  try {
    await createStaff(username, await hashPassword(password));
  } catch (error) {
    if (error instanceof UserError) return failed(previous, error.message, { username });
    throw error;
  }
  await setFlash("ok", `${username} can now log in.`);
  redirect("/staff");
}

export async function removeStaff(staffId: number): Promise<void> {
  const staff = await gate("console");
  if (staff.id === staffId) {
    await setFlash("error", "You cannot remove the account you are using.");
    redirect("/staff");
  }
  try {
    await deleteStaff(staffId);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    if (!(error instanceof UserError)) throw error;
    await setFlash("error", error.message);
    redirect("/staff");
  }
  await setFlash("ok", "Staff account removed.");
  redirect("/staff");
}
