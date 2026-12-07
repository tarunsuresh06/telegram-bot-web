"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { changeStaffPassword } from "@/lib/data/staff";
import { setFlash } from "@/lib/flash";
import { passwordPair, text } from "@/lib/forms";

export async function changePassword(previous: FormState, form: FormData): Promise<FormState> {
  const staff = await gate("console");
  const pair = passwordPair(form);
  if (!(await changeStaffPassword(staff.id, text(form, "current_password"), pair.ok ? pair.value : null))) {
    return failed(previous, "The current password does not match.");
  }
  if (!pair.ok) return failed(previous, pair.error || "Check the new password.");
  await setFlash("ok", "Password changed.");
  redirect("/account");
}
