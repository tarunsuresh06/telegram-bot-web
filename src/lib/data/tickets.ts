import "server-only";

import { backendShop } from "@/lib/backend-client";
import type { Ticket, TicketMessage, User } from "./types";

export type TicketStatus = "open" | "closed" | "all";

export const getTicket = (id: number, actor: number) => backendShop<Ticket | null>(`support/tickets/${id}`, "GET", actor);
export const getTicketBuyer = (id: number, actor: number) => backendShop<User | null>(`support/tickets/${id}/buyer`, "GET", actor);
export const countOpenTickets = (actor: number) => backendShop<number>("support/tickets/count", "GET", actor);
export const listTicketMessages = (id: number, actor: number) => backendShop<TicketMessage[]>(`support/tickets/${id}/messages`, "GET", actor);

export function listTickets(status: TicketStatus, actor: number) {
  return backendShop<{ticket: Ticket; user: User | null}[]>(`support/tickets?status=${status}`, "GET", actor);
}

export function addStaffMessage(id: number, message: string, actor: number) {
  return backendShop<TicketMessage | null>(`support/tickets/${id}/reply`, "POST", actor, { message });
}

export function closeTicket(id: number, actor: number) {
  return backendShop<Ticket | null>(`support/tickets/${id}/close`, "POST", actor);
}
