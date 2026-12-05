// Texts the bot sends to users, copied from bot/messages.py.
import { TELEGRAM_MESSAGE_LIMIT } from "./constants";
import { cpLen, cpSlice } from "./py";
import { plural } from "./format";

export function ticketClosedText(ticketId: number): string {
  return `Ticket #${ticketId} is closed. Send /support if you need to open a new one.`;
}

export function ticketAutoClosedText(ticketId: number, days: number): string {
  return `Ticket #${ticketId} was closed after ${plural(days, "day")} with no reply from you. Send /support to open a new one.`;
}

export function staffReplyForUser(ticketId: number, body: string): string {
  const text = `Support reply on ticket #${ticketId}:\n\n${body}`;
  if (cpLen(text) <= TELEGRAM_MESSAGE_LIMIT) return text;
  return `${cpSlice(text, TELEGRAM_MESSAGE_LIMIT - 1)}…`;
}
