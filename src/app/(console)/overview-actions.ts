"use server";

import { notFound, redirect } from "next/navigation";

import { LIMITS } from "@/lib/constants";
import { gate } from "@/lib/auth/gate";
import { NotFoundError } from "@/lib/data/errors";
import { renameGroup } from "@/lib/data/groups";
import { setFlash } from "@/lib/flash";
import { field, limitedText } from "@/lib/forms";
import { pyStrip } from "@/lib/py";

export async function saveGroupTitle(groupId: number, form: FormData): Promise<void> {
  const { id: actor } = await gate("console");
  const title = limitedText(field(form, "title"), LIMITS.groupTitle, "Group title");
  if (!title.ok) {
    await setFlash("error", title.error);
    redirect("/");
  }
  try {
    await renameGroup(groupId, pyStrip(title.value), actor);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
  await setFlash("ok", "Group title saved.");
  redirect("/");
}
