import "server-only";
import { and, asc, count, desc, eq, isNull, lte, sql } from "drizzle-orm";

import { STAFF_LABEL_LIMIT, TICKET_MESSAGE_LIMIT } from "@/lib/constants";
import { db, type Conn, type Tx } from "@/lib/db/client";
import { ticketDrafts, ticketMessages, tickets, users } from "@/lib/db/schema";
import { cpLen, cpSlice, pyIso, pyIsoNow, pyStrip } from "@/lib/py";
import { UserError } from "./errors";
import { ticketAutoCloseDays } from "./settings";
import type { Ticket, TicketMessage, User } from "./types";

export type TicketStatus = "open" | "closed" | "all";

function toTicket(row: typeof tickets.$inferSelect): Ticket {
  return {
    id: row.id,
    userId: row.userId,
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    status: row.status,
    createdAt: row.createdAt,
    closedAt: row.closedAt,
    lastUserMessageAt: row.lastUserMessageAt,
    updatedAt: row.updatedAt,
    pendingNotice: row.pendingNotice,
  };
}

function toMessage(row: typeof ticketMessages.$inferSelect): TicketMessage {
  return {
    id: row.id,
    ticketId: row.ticketId,
    sender: row.sender,
    message: row.message,
    createdAt: row.createdAt,
    staffLabel: row.staffLabel,
    deliveredAt: row.deliveredAt,
  };
}

async function loadTicket(conn: Conn, ticketId: number): Promise<Ticket | null> {
  const [row] = await conn.select().from(tickets).where(eq(tickets.id, ticketId));
  return row ? toTicket(row) : null;
}

async function loadMessage(conn: Conn, messageId: number): Promise<TicketMessage | null> {
  const [row] = await conn.select().from(ticketMessages).where(eq(ticketMessages.id, messageId));
  return row ? toMessage(row) : null;
}

export async function getTicket(ticketId: number): Promise<Ticket | null> {
  return loadTicket(db(), ticketId);
}

export async function countOpenTickets(): Promise<number> {
  const [row] = await db().select({ total: count() }).from(tickets).where(eq(tickets.status, "open"));
  return Number(row?.total ?? 0);
}

export async function listTicketMessages(ticketId: number): Promise<TicketMessage[]> {
  const rows = await db().select().from(ticketMessages).where(eq(ticketMessages.ticketId, ticketId)).orderBy(ticketMessages.id);
  return rows.map(toMessage);
}

/** Tickets with their user (null when the user row is gone), newest work first. */
export async function listTickets(
  status: string | null | undefined = "open",
  limit = 100,
): Promise<{ ticket: Ticket; user: User | null }[]> {
  const chosen: TicketStatus = status === "closed" || status === "all" ? status : "open";
  const capped = Math.min(Math.max(limit, 1), 200);
  const order =
    chosen === "closed"
      ? [desc(tickets.closedAt), desc(tickets.id)]
      : chosen === "open"
        ? [asc(tickets.createdAt), asc(tickets.id)]
        : [sql`case when ${tickets.status} = 'open' then 0 else 1 end`, desc(tickets.updatedAt), desc(tickets.id)];
  const query = db().select({ ticket: tickets, user: users }).from(tickets).leftJoin(users, eq(users.telegramId, tickets.userId));
  const rows = await (chosen === "all" ? query : query.where(eq(tickets.status, chosen)))
    .orderBy(...order)
    .limit(capped);
  return rows.map((row) => ({
    ticket: toTicket(row.ticket),
    user: row.user
      ? {
          telegramId: row.user.telegramId,
          username: row.user.username,
          firstName: row.user.firstName,
          lastName: row.user.lastName,
        }
      : null,
  }));
}

function cleanTicketMessage(message: string): string {
  const text = pyStrip(message);
  if (!text) throw new UserError("Send a message.");
  if (cpLen(text) > TICKET_MESSAGE_LIMIT) throw new UserError(`Send ${TICKET_MESSAGE_LIMIT} characters or fewer.`);
  return text;
}

/**
 * Stores a staff reply for the bot to deliver. Returns null when the ticket is
 * missing or closed. A staff reply does not move last_user_message_at, so it
 * does not reset the auto-close clock.
 */
export async function addStaffMessage(ticketId: number, message: string, staffLabel: string): Promise<TicketMessage | null> {
  const text = cleanTicketMessage(message);
  const label = cpSlice(pyStrip(staffLabel), STAFF_LABEL_LIMIT) || "Staff";
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    const ticket = await loadTicket(tx, ticketId);
    if (!ticket || ticket.status !== "open") return null;
    await tx
      .update(tickets)
      .set({ updatedAt: now })
      .where(and(eq(tickets.id, ticketId), eq(tickets.status, "open")));
    const [inserted] = await tx
      .insert(ticketMessages)
      .values({ ticketId, sender: "staff", message: text, createdAt: now, staffLabel: label })
      .returning({ id: ticketMessages.id });
    return loadMessage(tx, inserted.id);
  });
}

/**
 * Closes a ticket that is still open and leaves `notice` for the user. With
 * `inactiveBefore`, it only closes when the user has not written since then.
 */
async function closeOpenTicket(tx: Tx, ticketId: number, notice: string, inactiveBefore: string | null): Promise<Ticket | null> {
  const now = pyIsoNow();
  const guard = and(
    eq(tickets.id, ticketId),
    eq(tickets.status, "open"),
    inactiveBefore === null ? undefined : lte(tickets.lastUserMessageAt, inactiveBefore),
  );
  const closed = await tx
    .update(tickets)
    .set({ status: "closed", closedAt: now, pendingNotice: notice, updatedAt: now })
    .where(guard)
    .returning({ userId: tickets.userId });
  if (closed.length !== 1) return null;
  await tx.delete(ticketDrafts).where(eq(ticketDrafts.userId, closed[0].userId));
  return loadTicket(tx, ticketId);
}

export async function closeTicket(ticketId: number, notice: string): Promise<Ticket | null> {
  const text = pyStrip(notice);
  if (!text) throw new UserError("Enter a close notice.");
  return db().transaction((tx) => closeOpenTicket(tx, ticketId, text, null));
}

/** Closes open tickets with no user message for the configured number of days. */
export async function closeInactiveTickets(
  noticeFor: (ticketId: number, days: number) => string,
  now: Date = new Date(),
): Promise<Ticket[]> {
  const days = await ticketAutoCloseDays();
  if (days <= 0) return [];
  const cutoff = pyIso(new Date(now.getTime() - days * 24 * 60 * 60 * 1000));
  return db().transaction(async (tx) => {
    const due = await tx
      .select({ id: tickets.id })
      .from(tickets)
      .where(and(eq(tickets.status, "open"), lte(tickets.lastUserMessageAt, cutoff)))
      .orderBy(tickets.id);
    const closed: Ticket[] = [];
    for (const { id } of due) {
      const notice = pyStrip(noticeFor(id, days));
      if (!notice) continue;
      const ticket = await closeOpenTicket(tx, id, notice, cutoff);
      if (ticket) closed.push(ticket);
    }
    return closed;
  });
}

/**
 * Marks a staff reply as delivered so only one sender sends it. Returns null
 * when it was already claimed, by this panel or by the bot.
 */
export async function claimStaffDelivery(messageId: number): Promise<{ message: TicketMessage; userId: number } | null> {
  const now = pyIsoNow();
  return db().transaction(async (tx) => {
    const claimed = await tx
      .update(ticketMessages)
      .set({ deliveredAt: now })
      .where(and(eq(ticketMessages.id, messageId), eq(ticketMessages.sender, "staff"), isNull(ticketMessages.deliveredAt)))
      .returning({ id: ticketMessages.id });
    if (claimed.length !== 1) return null;
    const message = await loadMessage(tx, messageId);
    if (!message) return null;
    const ticket = await loadTicket(tx, message.ticketId);
    if (!ticket) return null;
    return { message, userId: ticket.userId };
  });
}

/** Undoes a claim after the send failed, so the bot retries it. */
export async function releaseStaffDelivery(messageId: number): Promise<void> {
  await db()
    .update(ticketMessages)
    .set({ deliveredAt: null })
    .where(and(eq(ticketMessages.id, messageId), eq(ticketMessages.sender, "staff")));
}

/** Takes the close notice waiting for the user, so only one sender sends it. */
export async function claimPendingNotice(ticketId: number): Promise<{ userId: number; text: string } | null> {
  return db().transaction(async (tx) => {
    const [row] = await tx
      .select({ userId: tickets.userId, pendingNotice: tickets.pendingNotice })
      .from(tickets)
      .where(eq(tickets.id, ticketId));
    const text = row?.pendingNotice;
    if (!row || !text) return null;
    const claimed = await tx
      .update(tickets)
      .set({ pendingNotice: null, updatedAt: pyIsoNow() })
      .where(and(eq(tickets.id, ticketId), eq(tickets.pendingNotice, text)))
      .returning({ id: tickets.id });
    if (claimed.length !== 1) return null;
    return { userId: row.userId, text };
  });
}

/** Puts a notice back after the send failed, unless a newer one is waiting. */
export async function restorePendingNotice(ticketId: number, notice: string): Promise<void> {
  await db()
    .update(tickets)
    .set({ pendingNotice: notice })
    .where(and(eq(tickets.id, ticketId), isNull(tickets.pendingNotice)));
}
