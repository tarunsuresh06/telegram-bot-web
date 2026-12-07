"use server";

import { redirect } from "next/navigation";

import { failed, type FormState } from "@/lib/action-state";
import { gate } from "@/lib/auth/gate";
import { saveMessages } from "@/lib/data/messages";
import { setFlash } from "@/lib/flash";
import { messageBodies, postedMessages, type MessageBodies } from "@/lib/forms";

export async function updateMessages(previous: FormState<MessageBodies>, form: FormData): Promise<FormState<MessageBodies>> {
  const { id: actor } = await gate("console");
  const bodies = messageBodies(form);
  if (!bodies.ok) return failed(previous, bodies.error, postedMessages(form));
  await saveMessages(bodies.value, actor);
  await setFlash("ok", "Messages saved. Buyers see them on the next message.");
  redirect("/messages");
}
