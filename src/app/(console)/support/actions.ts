"use server";

import { notFound, redirect } from "next/navigation";

import { gate } from "@/lib/auth/gate";
import { MAX_TICKET_AUTO_CLOSE_DAYS, TICKET_MESSAGE_LIMIT } from "@/lib/constants";
import { UserError } from "@/lib/data/errors";
import { setTicketAutoCloseDays } from "@/lib/data/settings";
import { createSupportCategory, deleteSupportCategory, updateSupportCategory } from "@/lib/data/support";
import { addStaffMessage, closeTicket, getTicket } from "@/lib/data/tickets";
import type { SupportCategory, TicketMessage } from "@/lib/data/types";
import { setFlash } from "@/lib/flash";
import { field, limitedText, text, wholeNumber } from "@/lib/forms";
import { pyStrip } from "@/lib/py";

/** Shows `message` on /support and stops. */
async function backToSupport(kind: "ok" | "error", message: string): Promise<never> {
  await setFlash(kind, message);
  redirect("/support");
}

export async function saveAutoClose(form: FormData): Promise<void> {
  const { id: actor } = await gate("console");
  const days = wholeNumber(field(form, "days"), "Auto-close days", { min: 0, max: MAX_TICKET_AUTO_CLOSE_DAYS });
  if (!days.ok) return backToSupport("error", days.error);
  await setTicketAutoCloseDays(days.value, actor);
  if (days.value === 0) return backToSupport("ok", "Auto-close is off. Tickets stay open until a staff member closes them.");
  return backToSupport("ok", `Tickets close after ${days.value} ${days.value === 1 ? "day" : "days"} with no reply from the user.`);
}

export async function addCategory(form: FormData): Promise<void> {
  const { id: actor } = await gate("console");
  let category: SupportCategory;
  try {
    category = await createSupportCategory(text(form, "name"), actor);
  } catch (error) {
    if (error instanceof UserError) return backToSupport("error", error.message);
    throw error;
  }
  return backToSupport("ok", `${category.name} added.`);
}

export async function saveCategory(categoryId: number, form: FormData): Promise<void> {
  const { id: actor } = await gate("console");
  let category: SupportCategory;
  try {
    category = await updateSupportCategory(categoryId, text(form, "name"), form.get("is_active") === "1", actor);
  } catch (error) {
    if (error instanceof UserError) return backToSupport("error", error.message);
    throw error;
  }
  return backToSupport("ok", `${category.name} saved.`);
}

export async function deleteCategory(categoryId: number): Promise<void> {
  const { id: actor } = await gate("console");
  try {
    await deleteSupportCategory(categoryId, actor);
  } catch (error) {
    if (error instanceof UserError) return backToSupport("error", error.message);
    throw error;
  }
  return backToSupport("ok", "Category removed.");
}

/** Shows `message` on the ticket page and stops. */
async function backToTicket(ticketId: number, kind: "ok" | "error", message: string): Promise<never> {
  await setFlash(kind, message);
  redirect(`/support/${ticketId}`);
}

export async function replyToTicket(ticketId: number, form: FormData): Promise<void> {
  const { id: actor } = await gate("console");
  const ticket = await getTicket(ticketId, actor);
  if (!ticket) notFound();
  if (ticket.status !== "open") return backToTicket(ticketId, "error", "That ticket is closed.");
  const body = limitedText(field(form, "message"), TICKET_MESSAGE_LIMIT, "Reply");
  if (!body.ok) return backToTicket(ticketId, "error", body.error);
  if (!pyStrip(body.value)) return backToTicket(ticketId, "error", "Enter a reply.");
  let saved: TicketMessage | null;
  try {
    saved = await addStaffMessage(ticketId, body.value, actor);
  } catch (error) {
    if (error instanceof UserError) return backToTicket(ticketId, "error", error.message);
    throw error;
  }
  if (!saved) return backToTicket(ticketId, "error", "That ticket is closed.");
  return backToTicket(ticketId, "ok", "Reply saved. The bot will send it to the user.");
}

export async function closeTicketNow(ticketId: number): Promise<void> {
  const { id: actor } = await gate("console");
  const ticket = await getTicket(ticketId, actor);
  if (!ticket) notFound();
  if (ticket.status !== "open") return backToTicket(ticketId, "error", "That ticket is already closed.");
  const closed = await closeTicket(ticketId, actor);
  if (!closed) return backToTicket(ticketId, "error", "That ticket is already closed.");
  return backToTicket(ticketId, "ok", `Ticket #${ticketId} is closed. The bot will tell the user.`);
}
