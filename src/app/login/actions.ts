"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate, homePath } from "@/lib/auth/gate";
import { startSession } from "@/lib/auth/session";
import { BackendUnavailable } from "@/lib/data/errors";
import { authenticateStaff } from "@/lib/data/staff";
import { text } from "@/lib/forms";
import { pyStrip } from "@/lib/py";

export type LoginValues = { username: string };

export async function login(previous: FormState<LoginValues>, form: FormData): Promise<FormState<LoginValues>> {
  const username = pyStrip(text(form, "username"));
  let destination: string;
  try {
    await gate("login");
    const found = await authenticateStaff(username, text(form, "password"));
    if (!found) return failed(previous, "Those details do not match a staff account.", { username });
    destination = await homePath();
    await startSession(found.id);
  } catch (error) {
    if (error instanceof BackendUnavailable) return failed(previous, error.message, { username });
    throw error;
  }
  redirect(destination);
}
