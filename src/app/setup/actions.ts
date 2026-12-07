"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { startSession } from "@/lib/auth/session";
import { BackendUnavailable, UserError } from "@/lib/data/errors";
import { bootstrapStaff } from "@/lib/data/staff";
import { setFlash } from "@/lib/flash";
import { newAccount, text } from "@/lib/forms";

export type SetupValues = { username: string };

export async function createFirstAccount(previous: FormState<SetupValues>, form: FormData): Promise<FormState<SetupValues>> {
  const account = newAccount(form);
  if (!account.ok) return failed(previous, account.error, { username: text(form, "username") });
  let staffId: number;
  try {
    await gate("setup");
    staffId = (await bootstrapStaff(account.value.username, account.value.password)).id;
  } catch (error) {
    // Someone else finished setup first.
    if (error instanceof UserError || error instanceof BackendUnavailable) return failed(previous, error.message, { username: account.value.username });
    throw error;
  }
  await startSession(staffId);
  await setFlash("ok", "Staff account created.");
  redirect("/onboarding");
}
