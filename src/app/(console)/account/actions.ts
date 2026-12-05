"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { hashPassword, verifyPassword } from "@/lib/auth/passwords";
import { findStaffLogin, setStaffPassword } from "@/lib/data/staff";
import { setFlash } from "@/lib/flash";
import { passwordPair, text } from "@/lib/forms";

export async function changePassword(previous: FormState, form: FormData): Promise<FormState> {
  const staff = await gate("console");
  const pair = passwordPair(form);
  const found = await findStaffLogin(staff.username);
  if (!found || !(await verifyPassword(text(form, "current_password"), found.passwordHash))) {
    return failed(previous, "The current password does not match.");
  }
  if (!pair.ok) return failed(previous, pair.error || "Check the new password.");
  await setStaffPassword(staff.id, await hashPassword(pair.value));
  await setFlash("ok", "Password changed.");
  redirect("/account");
}
