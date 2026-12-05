"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate, homePath } from "@/lib/auth/gate";
import { verifyPassword } from "@/lib/auth/passwords";
import { startSession } from "@/lib/auth/session";
import { findStaffLogin } from "@/lib/data/staff";
import { text } from "@/lib/forms";
import { pyStrip } from "@/lib/py";

export type LoginValues = { username: string };

export async function login(previous: FormState<LoginValues>, form: FormData): Promise<FormState<LoginValues>> {
  await gate("login");
  const username = pyStrip(text(form, "username"));
  const found = await findStaffLogin(username);
  if (!found || !(await verifyPassword(text(form, "password"), found.passwordHash))) {
    return failed(previous, "Those details do not match a staff account.", { username });
  }
  await startSession(found.staff.id);
  redirect(await homePath());
}
